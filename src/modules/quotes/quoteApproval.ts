import type { ServiceOrder } from '../orders/serviceOrder.entity.js';

export const quoteApproval = (order: ServiceOrder) => ({
  revision: order.quoteRevision,
  approvedAt: order.quoteApprovedAt,
  approvedBy: order.quoteApprovedBy,
});
