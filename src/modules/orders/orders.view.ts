import { can, type Role } from '../../common/domain/permissions.js';
import { quoteApproval } from '../quotes/quoteApproval.js';
import type { QuoteItem } from '../quotes/quoteItem.entity.js';
import { vehicleIdentity } from '../vehicles/vehicles.view.js';
import type { InspectionProgress } from './inspectionProgress.js';
import { orderTotals } from './orderTotals.js';
import type { ServiceOrder } from './serviceOrder.entity.js';

// Needs the entries, the items, the vehicle and its owner loaded.
export const orderSummary = (order: ServiceOrder, inspection?: InspectionProgress) => ({
  inspection: inspection ?? null,
  id: order.id,
  number: order.number,
  status: order.status,
  complaint: order.complaint,
  createdAt: order.createdAt,
  finishedAt: order.finishedAt,
  entryCount: order.entries.length,
  totalCents: orderTotals(order.items).priceCents,
  vehicle: vehicleIdentity(order.vehicle),
  owner: { id: order.vehicle.customer.id, name: order.vehicle.customer.name },
});

export type OrderSummary = ReturnType<typeof orderSummary>;

// The summary plus when the order went to the trash.
export const trashedOrder = (order: ServiceOrder, inspection?: InspectionProgress) => ({
  ...orderSummary(order, inspection),
  deletedAt: order.deletedAt,
});

export type TrashedOrder = ReturnType<typeof trashedOrder>;

// Cost keys are only added for who may see them, never sent empty.
function itemView(item: QuoteItem, seesCost: boolean) {
  const { id, description, kind, quantity, unitPriceCents, unitCostCents } = item;
  const priced = { id, description, kind, quantity, unitPriceCents };
  return seesCost ? { ...priced, unitCostCents } : priced;
}

// Needs the photos of the entries loaded too.
export function orderDetail(order: ServiceOrder, role: Role, inspection?: InspectionProgress) {
  const seesCost = can(role, 'cost.view');
  const totals = orderTotals(order.items);
  return {
    ...orderSummary(order, inspection),
    mileageKm: order.mileageKm,
    token: order.token,
    quote: quoteApproval(order),
    entries: order.entries.map((entry) => ({
      id: entry.id,
      title: entry.title,
      description: entry.description,
      createdAt: entry.createdAt,
      photos: entry.photos.map(({ id, kind }) => ({
        id,
        kind,
        url: `/api/orders/${order.id}/photos/${id}`,
      })),
    })),
    items: order.items.map((item) => itemView(item, seesCost)),
    totals: seesCost ? totals : { priceCents: totals.priceCents },
  };
}
