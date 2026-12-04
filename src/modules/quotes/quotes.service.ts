import { Injectable } from '@nestjs/common';
import { can, type Role } from '../../common/domain/permissions.js';
import { DomainError } from '../../common/errors/domainError.js';
import { OrdersService } from '../orders/orders.service.js';
import { QuoteItem } from './quoteItem.entity.js';
import type { ItemInput } from './quotes.schemas.js';

@Injectable()
export class QuotesService {
  constructor(private readonly orders: OrdersService) {}

  add(orderId: string, input: ItemInput, role: Role) {
    // Someone who cannot see the cost cannot set it either.
    const unitCostCents = can(role, 'cost.view') ? input.unitCostCents : 0;
    return this.orders.edit(orderId, async (manager) => {
      const { id } = await manager.save(QuoteItem, { ...input, unitCostCents, orderId });
      return { id };
    });
  }

  remove(orderId: string, itemId: string) {
    return this.orders.edit(orderId, async (manager) => {
      const { affected } = await manager.delete(QuoteItem, { id: itemId, orderId });
      if (!affected) throw new DomainError('Item não encontrado.', 404);
    });
  }
}
