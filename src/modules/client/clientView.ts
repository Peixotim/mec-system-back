import type { Photo } from '../photos/photo.entity.js';
import type { ServiceOrder } from '../orders/serviceOrder.entity.js';
import type { Vehicle } from '../vehicles/vehicle.entity.js';

export type PhotoUrl = (photoId: string) => string;

const photoView = ({ id, kind }: Photo, photoUrl: PhotoUrl) => ({ id, kind, url: photoUrl(id) });

// Copies allowed fields one by one so that cost never reaches the customer screens.
export function toClientOrder(order: ServiceOrder, vehicle: Vehicle, photoUrl: PhotoUrl) {
  const items = order.items.map((item) => ({
    description: item.description,
    kind: item.kind,
    quantity: item.quantity,
    unitPriceCents: item.unitPriceCents,
    totalCents: item.quantity * item.unitPriceCents,
  }));
  return {
    number: order.number,
    status: order.status,
    complaint: order.complaint,
    mileageKm: order.mileageKm,
    createdAt: order.createdAt,
    finishedAt: order.finishedAt,
    vehicle: {
      plate: vehicle.plate,
      brand: vehicle.brand,
      model: vehicle.model,
      year: vehicle.year,
    },
    entries: order.entries.map((entry) => ({
      title: entry.title,
      description: entry.description,
      photos: entry.photos.map((photo) => photoView(photo, photoUrl)),
    })),
    items,
    totalCents: items.reduce((total, item) => total + item.totalCents, 0),
  };
}
