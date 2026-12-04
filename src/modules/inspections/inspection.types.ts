export const fuelLevels = ['empty', 'quarter', 'half', 'threeQuarters', 'full'] as const;

export const checklistItems = [
  'spareTire',
  'jack',
  'wheelWrench',
  'warningTriangle',
  'floorMats',
  'radio',
  'antenna',
  'hubcaps',
  'documents',
  'spareKey',
] as const;

export const itemStates = ['present', 'missing'] as const;

export const warningLights = [
  'engine',
  'oil',
  'battery',
  'temperature',
  'abs',
  'airbag',
  'brake',
  'fuel',
] as const;

export const carParts = [
  'frontBumper',
  'hood',
  'windshield',
  'roof',
  'rearWindow',
  'trunk',
  'rearBumper',
  'headlights',
  'taillights',
  'leftMirror',
  'rightMirror',
  'frontLeftFender',
  'frontLeftDoor',
  'rearLeftDoor',
  'rearLeftFender',
  'frontRightFender',
  'frontRightDoor',
  'rearRightDoor',
  'rearRightFender',
  'frontLeftWheel',
  'frontRightWheel',
  'rearLeftWheel',
  'rearRightWheel',
  'interior',
] as const;

export const damageKinds = ['scratch', 'dent', 'crack', 'broken', 'missing', 'paint'] as const;

export const photoViews = ['front', 'rear', 'left', 'right', 'dashboard', 'damage'] as const;

export const stages = ['intake', 'delivery'] as const;

export type FuelLevel = (typeof fuelLevels)[number];
export type ChecklistItems = Record<(typeof checklistItems)[number], (typeof itemStates)[number]>;
export type WarningLight = (typeof warningLights)[number];
export type CarPart = (typeof carParts)[number];
export type DamageKind = (typeof damageKinds)[number];
export type PhotoView = (typeof photoViews)[number];
export type Stage = (typeof stages)[number];

export type Delivery = {
  fuelLevel: FuelLevel;
  items: ChecklistItems;
  mileageKm: number;
  notes: string;
};
