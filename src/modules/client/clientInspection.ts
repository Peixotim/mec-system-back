import type { Inspection } from '../inspections/inspection.entity.js';
import { inspectionView } from '../inspections/inspections.view.js';

export const clientInspection = (inspection: Inspection | null, base: string) => ({
  inspection: inspection && inspectionView(inspection, base, false),
});
