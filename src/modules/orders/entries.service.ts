import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { DomainError } from '../../common/errors/domainError.js';
import { Storage } from '../../storage/storage.js';
import { OrdersService } from './orders.service.js';
import type { EntryInput } from './orders.schemas.js';
import { ServiceEntry } from './serviceEntry.entity.js';

@Injectable()
export class EntriesService {
  constructor(
    private readonly orders: OrdersService,
    private readonly storage: Storage,
  ) {}

  add(orderId: string, input: EntryInput) {
    return this.orders.edit(orderId, async (manager) => {
      const { id } = await manager.save(ServiceEntry, { ...input, orderId });
      return { id };
    });
  }

  // The files go only after the removal is recorded.
  async remove(orderId: string, entryId: string) {
    const fileKeys = await this.orders.edit(orderId, async (manager) => {
      const { photos } = await this.find(manager, orderId, entryId);
      await manager.delete(ServiceEntry, entryId);
      return photos.map((photo) => photo.fileKey);
    });
    await this.storage.discard(fileKeys);
  }

  async find(manager: EntityManager, orderId: string, entryId: string) {
    const entry = await manager.findOne(ServiceEntry, {
      where: { id: entryId, orderId },
      relations: { photos: true },
    });
    if (!entry) throw new DomainError('Serviço não encontrado.', 404);
    return entry;
  }
}
