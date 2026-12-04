import type { Inspection } from './inspection.entity.js';

// Needs the damages and the photos loaded. Names of who signed are for the staff only.
export function inspectionView(inspection: Inspection, base: string, seesNames: boolean) {
  const { delivery, acceptedAt, acceptedBy } = inspection;
  return {
    revision: inspection.revision,
    fuelLevel: inspection.fuelLevel,
    items: inspection.items,
    warningLights: inspection.warningLights,
    belongings: inspection.belongings,
    notes: inspection.notes,
    acceptance: acceptedAt
      ? { by: acceptedBy, at: acceptedAt, ...(seesNames && { name: inspection.signerName }) }
      : null,
    damages: inspection.damages.map(({ id, stage, part, kind, note }) => ({
      id,
      stage,
      part,
      kind,
      note,
    })),
    photos: inspection.photos.map(({ id, stage, view, damageId }) => ({
      id,
      stage,
      view,
      damageId,
      url: `${base}/photos/${id}`,
    })),
    delivery: delivery
      ? {
          ...delivery,
          deliveredAt: inspection.deliveredAt,
          ...(seesNames && { receiverName: inspection.receiverName }),
        }
      : null,
  };
}
