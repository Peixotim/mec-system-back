import { Injectable } from '@nestjs/common';
import { can, type Role } from '../../common/domain/permissions.js';
import type { EntityManager } from 'typeorm';
import { DomainError } from '../../common/errors/domainError.js';
import { OrdersService } from '../orders/orders.service.js';
import { ServiceOrder } from '../orders/serviceOrder.entity.js';
import { QuoteItem } from './quoteItem.entity.js';
import type { ApprovalInput, ItemInput } from './quotes.schemas.js';

// What the customer approved is no longer the quote, so the approval goes with the change.
const revise = (manager: EntityManager, { id, quoteRevision }: ServiceOrder) =>
  manager.update(ServiceOrder, id, {
    quoteRevision: quoteRevision + 1,
    quoteApprovedAt: null,
    quoteApprovedBy: null,
  });

const refused = (message: string) => new DomainError(message, 409);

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

  // The customer agreeing to exactly the quote they read.
  approve(orderId: string, { name, revision }: ApprovalInput) {
    return this.orders.locked(orderId, async (manager, order) => {
      if (order.status !== 'awaitingApproval') {
        throw refused('O orçamento não está aguardando aprovação.');
      }
      if (!(await manager.existsBy(QuoteItem, { orderId }))) {
        throw refused('O orçamento está vazio.');
      }
      if (order.quoteApprovedAt) throw refused('O orçamento já foi aprovado.');
      if (order.quoteRevision !== revision) {
        throw refused('O orçamento mudou. Confira de novo antes de aprovar.');
      }
      await manager.update(ServiceOrder, orderId, {
        quoteApprovedAt: new Date(),
        quoteApprovedBy: name,
      });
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
