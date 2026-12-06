import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { DomainError } from '../../common/errors/domainError.js';
import { sniffImage, type ImageExtension } from '../../storage/sniffImage.js';
import { Storage } from '../../storage/storage.js';
import { OrdersService } from '../orders/orders.service.js';
import { ServiceOrder } from '../orders/serviceOrder.entity.js';
import { photoNotFound, PhotosService } from '../photos/photos.service.js';
import { Inspection } from './inspection.entity.js';
import type { Stage } from './inspection.types.js';
import { InspectionDamage } from './inspectionDamage.entity.js';
import { InspectionPhoto } from './inspectionPhoto.entity.js';
import type {
  AcceptInput,
  ChecklistInput,
  DamageInput,
  DeliveryInput,
  PhotoTarget,
} from './inspections.schemas.js';

// Bounds what one order may pile up in the storage.
const mostDamages = 60;
const mostPhotos = 40;

const notRecorded = () => new DomainError('Preencha a vistoria primeiro.', 409);
const damageNotFound = () => new DomainError('Avaria não encontrada.', 404);

function refuseAccepted(inspection: Inspection) {
  if (inspection.acceptedAt) {
    throw new DomainError('O cliente já aceitou a vistoria. Ela não muda mais.', 409);
  }
}

function refuseDelivered(inspection: Inspection) {
  if (inspection.deliveredAt) {
    throw new DomainError('O carro já foi entregue. A vistoria não muda mais.', 409);
  }
}

// Before the order is finished only the arrival changes; afterwards only the departure.
function openStage(order: ServiceOrder, inspection: Inspection): Stage {
  if (order.status !== 'finished') {
    refuseAccepted(inspection);
    return 'intake';
  }
  refuseDelivered(inspection);
  return 'delivery';
}

const load = (manager: EntityManager, orderId: string) =>
  manager.findOne(Inspection, {
    where: { orderId },
    relations: { damages: true, photos: true },
    order: { damages: { createdAt: 'ASC' }, photos: { createdAt: 'ASC' } },
  });

@Injectable()
export class InspectionsService {
  constructor(
    @InjectRepository(Inspection) private readonly inspections: Repository<Inspection>,
    private readonly orders: OrdersService,
    private readonly photos: PhotosService,
    private readonly storage: Storage,
  ) {}

  async find(orderId: string) {
    await this.orders.assertExists(orderId);
    return load(this.inspections.manager, orderId);
  }

  // The mileage belongs to the order. A departure checked against the old arrival is dropped.
  save(orderId: string, { mileageKm, ...checklist }: ChecklistInput) {
    return this.orders.edit(orderId, async (manager) => {
      const current = await manager.findOneBy(Inspection, { orderId });
      if (current) refuseAccepted(current);
      const revision = (current?.revision ?? 0) + 1;
      await manager.update(ServiceOrder, orderId, { mileageKm });
      if (current) {
        await manager.update(Inspection, current.id, { ...checklist, delivery: null, revision });
      } else await manager.insert(Inspection, { ...checklist, orderId, revision });
      return { revision };
    });
  }

  addDamage(orderId: string, input: DamageInput) {
    return this.change(orderId, async (manager, inspection, stage) => {
      if (inspection.damages.length >= mostDamages) {
        throw new DomainError('Limite de avarias atingido.', 409);
      }
      const { id } = await manager.save(InspectionDamage, {
        ...input,
        stage,
        inspectionId: inspection.id,
      });
      return { id };
    });
  }

  async removeDamage(orderId: string, damageId: string) {
    const fileKeys = await this.change(orderId, async (manager, inspection, stage) => {
      const damage = inspection.damages.find((candidate) => candidate.id === damageId);
      if (!damage || damage.stage !== stage) throw damageNotFound();
      await manager.delete(InspectionDamage, damageId);
      return inspection.photos
        .filter((photo) => photo.damageId === damageId)
        .map((photo) => photo.fileKey);
    });
    await this.storage.discard(fileKeys);
  }

  async addPhoto(orderId: string, { view, damageId }: PhotoTarget, bytes: Buffer | undefined) {
    if (!bytes) throw new DomainError('Escolha uma foto.');
    const extension = sniffImage(bytes);
    if (!extension) throw new DomainError('Envie uma foto em JPG, PNG ou WebP.');
    return this.withFile(bytes, extension, (fileKey) =>
      this.change(orderId, async (manager, inspection, stage) => {
        const damaged = (damage: InspectionDamage) =>
          damage.id === damageId && damage.stage === stage;
        if (damageId && !inspection.damages.some(damaged)) throw damageNotFound();
        if (inspection.photos.length >= mostPhotos) {
          throw new DomainError('Limite de fotos atingido.', 409);
        }
        const { id } = await manager.save(InspectionPhoto, {
          inspectionId: inspection.id,
          damageId: damageId ?? null,
          stage,
          view,
          fileKey,
        });
        return { id };
      }),
    );
  }

  async removePhoto(orderId: string, photoId: string) {
    const fileKey = await this.change(orderId, async (manager, inspection, stage) => {
      const photo = inspection.photos.find((candidate) => candidate.id === photoId);
      if (!photo || photo.stage !== stage) throw photoNotFound();
      await manager.delete(InspectionPhoto, photoId);
      return photo.fileKey;
    });
    await this.storage.discard([fileKey]);
  }

  async sign(orderId: string, { name, revision }: AcceptInput, signature: Buffer | undefined) {
    const png = this.signatureOf(signature);
    await this.withFile(png, 'png', (signatureKey) =>
      this.accept(orderId, revision, { acceptedBy: 'signature', signerName: name, signatureKey }),
    );
  }

  // The customer agreeing from their own phone.
  confirm(orderId: string, { name, revision }: AcceptInput) {
    return this.accept(orderId, revision, { acceptedBy: 'link', signerName: name });
  }

  saveDelivery(orderId: string, delivery: DeliveryInput) {
    return this.checkOut(orderId, async (manager, inspection, order) => {
      if (delivery.mileageKm < order.mileageKm) {
        throw new DomainError('A quilometragem não pode ser menor que a da entrada.');
      }
      const revision = inspection.revision + 1;
      await manager.update(Inspection, inspection.id, { delivery, revision });
    });
  }

  async signDelivery(orderId: string, receiverName: string, signature: Buffer | undefined) {
    const png = this.signatureOf(signature);
    await this.withFile(png, 'png', (receiverSignatureKey) =>
      this.checkOut(orderId, async (manager, inspection) => {
        if (!inspection.delivery) {
          throw new DomainError('Salve a conferência de entrega primeiro.', 409);
        }
        await manager.update(Inspection, inspection.id, {
          receiverName,
          receiverSignatureKey,
          deliveredAt: new Date(),
        });
      }),
    );
  }

  async photo(orderId: string, photoId: string) {
    const inspection = await this.find(orderId);
    return this.photos.file(inspection?.photos.find((photo) => photo.id === photoId));
  }

  async signature(orderId: string, stage: Stage) {
    await this.orders.assertExists(orderId);
    const inspection = await this.inspections.findOneBy({ orderId });
    const fileKey =
      stage === 'intake' ? inspection?.signatureKey : inspection?.receiverSignatureKey;
    return this.photos.file(fileKey ? { fileKey } : undefined);
  }

  private signatureOf(bytes: Buffer | undefined) {
    if (!bytes || sniffImage(bytes) !== 'png') {
      throw new DomainError('Assine no quadro antes de enviar.');
    }
    return bytes;
  }

  // The file goes first, so the order is not locked during the upload.
  private async withFile<T>(
    bytes: Buffer,
    extension: ImageExtension,
    record: (fileKey: string) => Promise<T>,
  ) {
    const fileKey = await this.storage.keep(bytes, extension);
    try {
      return await record(fileKey);
    } catch (error) {
      await this.storage.discard([fileKey]);
      throw error;
    }
  }

  private accept(orderId: string, revision: number, acceptance: Partial<Inspection>) {
    return this.orders.locked(orderId, async (manager) => {
      const inspection = await manager.findOneBy(Inspection, { orderId });
      if (!inspection) throw notRecorded();
      refuseDelivered(inspection);
      refuseAccepted(inspection);
      if (inspection.revision !== revision) {
        throw new DomainError('A vistoria mudou. Confira de novo antes de aceitar.', 409);
      }
      await manager.update(Inspection, inspection.id, {
        acceptedAt: new Date(),
        acceptedBy: acceptance.acceptedBy,
        signerName: acceptance.signerName,
        signatureKey: acceptance.signatureKey ?? null,
      });
    });
  }

  // A damage or a photo coming or going, counted as a new revision.
  private change<T>(
    orderId: string,
    work: (manager: EntityManager, inspection: Inspection, stage: Stage) => Promise<T>,
  ) {
    return this.orders.locked(orderId, async (manager, order) => {
      const inspection = await load(manager, orderId);
      if (!inspection) throw notRecorded();
      const result = await work(manager, inspection, openStage(order, inspection));
      await manager.update(Inspection, inspection.id, { revision: inspection.revision + 1 });
      return result;
    });
  }

  private checkOut<T>(
    orderId: string,
    work: (manager: EntityManager, inspection: Inspection, order: ServiceOrder) => Promise<T>,
  ) {
    return this.orders.locked(orderId, async (manager, order) => {
      if (order.status !== 'finished') {
        throw new DomainError('Conclua a ordem antes de entregar o carro.', 409);
      }
      const inspection = await manager.findOneBy(Inspection, { orderId });
      if (!inspection) throw notRecorded();
      refuseDelivered(inspection);
      return work(manager, inspection, order);
    });
  }
}
