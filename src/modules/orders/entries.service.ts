import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { DomainError } from '../../common/errors/domainError.js';
import { OrdersService } from './orders.service.js';
import type { EntryInput } from './orders.schemas.js';
import { ServiceEntry } from './serviceEntry.entity.js';

@Injectable()
export class EntriesService {
  constructor(private readonly orders: OrdersService) {}

  add(orderId: string, input: EntryInput) {
    return this.orders.edit(orderId, async (manager) => {
      const { id } = await manager.save(ServiceEntry, { ...input, orderId });
      return { id };
    });
  }

  remove(orderId: string, entryId: string) {
    return this.orders.edit(orderId, async (manager) => {
      await this.find(manager, orderId, entryId);
      await manager.delete(ServiceEntry, entryId);
    });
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
