import type { OrderStatus } from '../orders/orderStatus.js';

export type VehicleStatus = 'inService' | 'ready' | 'noOrders';

export function vehicleStatus(statuses: OrderStatus[]): VehicleStatus {
  if (!statuses.length) return 'noOrders';
  return statuses.every((status) => status === 'finished') ? 'ready' : 'inService';
}
