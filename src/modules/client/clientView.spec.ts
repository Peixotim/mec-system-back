import type { ServiceOrder } from '../orders/serviceOrder.entity.js';
import type { Vehicle } from '../vehicles/vehicle.entity.js';
import { toClientOrder } from './clientView.js';

const vehicle = {
  id: 'vehicle-id',
  customerId: 'customer-id',
  plate: 'ABC1D23',
  brand: 'Honda',
  model: 'Civic',
  year: 2019,
  customer: { name: '  Marina Souza ', phone: '31988887777' },
} as Vehicle;

const order = {
  id: 'order-id',
  vehicleId: 'vehicle-id',
  token: 'secret-token',
  number: 12,
  status: 'inProgress',
  complaint: 'Barulho no freio',
  mileageKm: 45000,
  createdAt: new Date('2026-12-01T12:00:00Z'),
  finishedAt: null,
  quoteRevision: 3,
  quoteApprovedAt: null,
  quoteApprovedBy: null,
  entries: [
    {
      id: 'entry-id',
      title: 'Troca de pastilhas',
      description: '',
      photos: [{ id: 'photo-id', kind: 'before', fileKey: 'orders/secret-key' }],
    },
  ],
  items: [
    {
      id: 'item-id',
      description: 'Pastilha',
      kind: 'part',
      quantity: 2,
      unitPriceCents: 12000,
      unitCostCents: 8000,
    },
  ],
} as unknown as ServiceOrder;

describe('toClientOrder', () => {
  const view = toClientOrder(order, vehicle, (photoId) => `/photos/${photoId}`);

  it('never carries cost, phone, internal ids, the token or the file key', () => {
    expect(JSON.stringify(view)).not.toMatch(
      /cost|margin|phone|customerId|token|secret|order-id|vehicle-id|entry-id|item-id/i,
    );
  });

  it('carries only the first name and the state of the quote', () => {
    expect(view.customerFirstName).toBe('Marina');
    expect(view.quote).toEqual({ revision: 3, approvedAt: null, approvedBy: null });
    expect(JSON.stringify(view)).not.toContain('Souza');
  });

  it('keeps the surname of who approved away from the link', () => {
    const approvedAt = new Date('2026-12-17T12:00:00Z');
    const approved = { ...order, quoteApprovedAt: approvedAt, quoteApprovedBy: 'Marina  Souza' };
    const seen = toClientOrder(approved, vehicle, () => '');
    expect(seen.quote).toEqual({ revision: 3, approvedAt, approvedBy: 'Marina' });
  });

  it('shows the photos by address and the totals by price', () => {
    expect(view.entries[0].photos).toEqual([
      { id: 'photo-id', kind: 'before', url: '/photos/photo-id' },
    ]);
    expect(view.items[0].totalCents).toBe(24000);
    expect(view.totalCents).toBe(24000);
  });
});
