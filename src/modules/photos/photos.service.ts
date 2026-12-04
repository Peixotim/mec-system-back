import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DomainError } from '../../common/errors/domainError.js';
import { EntriesService } from '../orders/entries.service.js';
import { OrdersService } from '../orders/orders.service.js';
import { imageTypes, sniffImage, type ImageExtension } from '../../storage/sniffImage.js';
import { Storage } from '../../storage/storage.js';
import { Photo, type PhotoKind } from './photo.entity.js';

export const photoNotFound = () => new DomainError('Foto não encontrada.', 404);

@Injectable()
export class PhotosService {
  constructor(
    @InjectRepository(Photo) private readonly photos: Repository<Photo>,
    private readonly orders: OrdersService,
    private readonly entries: EntriesService,
    private readonly storage: Storage,
  ) {}

  // The file is sent first, so the order is not kept locked during the upload.
  async add(orderId: string, entryId: string, kind: PhotoKind, bytes: Buffer | undefined) {
    if (!bytes) throw new DomainError('Escolha uma foto.');
    const extension = sniffImage(bytes);
    if (!extension) throw new DomainError('Envie uma foto em JPG, PNG ou WebP.');
    const fileKey = `${randomUUID()}.${extension}`;
    await this.upload(fileKey, bytes, imageTypes[extension]);
    try {
      return await this.orders.edit(orderId, async (manager) => {
        await this.entries.find(manager, orderId, entryId);
        const { id } = await manager.save(Photo, { entryId, kind, fileKey });
        return { id };
      });
    } catch (error) {
      await this.storage.discard([fileKey]);
      throw error;
    }
  }

  async remove(orderId: string, entryId: string, photoId: string) {
    const fileKey = await this.orders.edit(orderId, async (manager) => {
      const { photos } = await this.entries.find(manager, orderId, entryId);
      const photo = photos.find((candidate) => candidate.id === photoId);
      if (!photo) throw photoNotFound();
      await manager.delete(Photo, photoId);
      return photo.fileKey;
    });
    await this.storage.discard([fileKey]);
  }

  async ofOrder(orderId: string, photoId: string) {
    const photo = await this.photos.findOne({ where: { id: photoId, entry: { orderId } } });
    return this.file(photo ?? undefined);
  }

  // The caller has already checked who may see the photo.
  async file(photo: Photo | undefined) {
    if (!photo) throw photoNotFound();
    const bytes = await this.storage.get(photo.fileKey);
    if (!bytes) throw photoNotFound();
    const extension = photo.fileKey.slice(photo.fileKey.lastIndexOf('.') + 1) as ImageExtension;
    return { bytes, contentType: imageTypes[extension] };
  }

  private async upload(key: string, bytes: Buffer, contentType: string) {
    try {
      await this.storage.put(key, bytes, contentType);
    } catch (error) {
      throw new DomainError('Não foi possível guardar a foto. Tente de novo.', 502, {
        cause: error,
      });
    }
  }
}
