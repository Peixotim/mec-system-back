import { EntityManager, In } from 'typeorm';
import { Inspection } from '../inspections/inspection.entity.js';

// Where each inspection stands, for the screens that list orders.
export async function inspectionProgress(manager: EntityManager, orderIds: string[]) {
  const found = await manager.find(Inspection, {
    where: { orderId: In(orderIds) },
    relations: { damages: true, photos: true },
    relationLoadStrategy: 'query',
  });
  return new Map(
    found.map((inspection) => [
      inspection.orderId,
      {
        accepted: Boolean(inspection.acceptedAt),
        delivered: Boolean(inspection.deliveredAt),
        damages: inspection.damages.length,
        photos: inspection.photos.length,
      },
    ]),
  );
}

export type InspectionProgress =
  Awaited<ReturnType<typeof inspectionProgress>> extends Map<string, infer Value> ? Value : never;
