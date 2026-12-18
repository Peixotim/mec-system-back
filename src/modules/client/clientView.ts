import type { Photo } from '../photos/photo.entity.js';
import type { ServiceOrder } from '../orders/serviceOrder.entity.js';
import { quoteApproval } from '../quotes/quoteApproval.js';
import type { Vehicle } from '../vehicles/vehicle.entity.js';

export type PhotoUrl = (photoId: string) => string;

const photoView = ({ id, kind }: Photo, photoUrl: PhotoUrl) => ({ id, kind, url: photoUrl(id) });

// Looking inside the order keeps a photo of any other order out of reach.
export const findPhoto = (order: ServiceOrder, photoId: string) =>
  order.entries.flatMap((entry) => entry.photos).find((photo) => photo.id === photoId);

// Whoever holds the link reads the names on it, so only first names go out.
const firstName = (name: string) => name.trim().split(/\s+/)[0];

// Copies allowed fields one by one so that cost never reaches the customer screens.
export function toClientOrder(order: ServiceOrder, vehicle: Vehicle, photoUrl: PhotoUrl) {
  const items = order.items.map((item) => ({
    description: item.description,
    kind: item.kind,
    quantity: item.quantity,
    unitPriceCents: item.unitPriceCents,
    totalCents: item.quantity * item.unitPriceCents,
  }));
  const approval = quoteApproval(order);
  return {
    number: order.number,
    status: order.status,
    complaint: order.complaint,
    mileageKm: order.mileageKm,
    createdAt: order.createdAt,
    finishedAt: order.finishedAt,
    customerFirstName: firstName(vehicle.customer.name),
    quote: { ...approval, approvedBy: approval.approvedBy && firstName(approval.approvedBy) },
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
