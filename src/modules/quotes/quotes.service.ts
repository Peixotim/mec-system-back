import { Injectable } from '@nestjs/common';
import { can, type Role } from '../../common/domain/permissions.js';
import type { EntityManager } from 'typeorm';
import { DomainError } from '../../common/errors/domainError.js';
import { OrdersService } from '../orders/orders.service.js';
import { ServiceOrder } from '../orders/serviceOrder.entity.js';
import { QuoteItem } from './quoteItem.entity.js';
import type { ItemInput } from './quotes.schemas.js';

// What the customer approved is no longer the quote, so the approval goes with the change.
const revise = (manager: EntityManager, { id, quoteRevision }: ServiceOrder) =>
  manager.update(ServiceOrder, id, {
    quoteRevision: quoteRevision + 1,
    quoteApprovedAt: null,
    quoteApprovedBy: null,
  });

@Injectable()
export class QuotesService {
  constructor(private readonly orders: OrdersService) {}

  add(orderId: string, input: ItemInput, role: Role) {
    // Someone who cannot see the cost cannot set it either.
    const unitCostCents = can(role, 'cost.view') ? input.unitCostCents : 0;
    return this.orders.edit(orderId, async (manager, order) => {
      const { id } = await manager.save(QuoteItem, { ...input, unitCostCents, orderId });
      await revise(manager, order);
      return { id };
    });
  }

  remove(orderId: string, itemId: string) {
    return this.orders.edit(orderId, async (manager, order) => {
      const { affected } = await manager.delete(QuoteItem, { id: itemId, orderId });
      if (!affected) throw new DomainError('Item não encontrado.', 404);
      await revise(manager, order);
    });
  }
}
