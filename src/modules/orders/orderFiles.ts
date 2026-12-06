import type { EntityManager } from 'typeorm';
import { Inspection } from '../inspections/inspection.entity.js';
import { InspectionPhoto } from '../inspections/inspectionPhoto.entity.js';
import { Photo } from '../photos/photo.entity.js';

// Every file in the storage that belongs to the order: service photos, inspection photos and signatures.
export async function orderFileKeys(manager: EntityManager, orderId: string) {
  const photos = await manager.find(Photo, { where: { entry: { orderId } } });
  const inspectionPhotos = await manager.find(InspectionPhoto, {
    where: { inspection: { orderId } },
  });
  const inspection = await manager.findOneBy(Inspection, { orderId });
  return [
    ...photos.map((photo) => photo.fileKey),
    ...inspectionPhotos.map((photo) => photo.fileKey),
    inspection?.signatureKey,
    inspection?.receiverSignatureKey,
  ].filter((key): key is string => Boolean(key));
}
