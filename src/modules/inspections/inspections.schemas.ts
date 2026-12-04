import { z } from 'zod';
import { integer, text } from '../../common/validation/fields.js';
import {
  carParts,
  checklistItems,
  damageKinds,
  fuelLevels,
  itemStates,
  photoViews,
  warningLights,
  type ChecklistItems,
} from './inspection.types.js';

const itemsMessage = 'Responda todos os itens.';
const lightMessage = 'Luz do painel inválida.';
const fuel = z.enum(fuelLevels, 'Marque o combustível.');
const state = z.enum(itemStates, itemsMessage);

const items = z.object(
  Object.fromEntries(checklistItems.map((item) => [item, state])) as Record<
    keyof ChecklistItems,
    typeof state
  >,
  itemsMessage,
);

const longText = text(0, 1000, 'Texto inválido.').default('');
const personName = text(2, 80, 'Informe o nome de quem assina.');
const revision = z.coerce.number('Pedido inválido.').int('Pedido inválido.');

const mileage = integer(0, () => 3_000_000, 'Informe a quilometragem.');

export const checklistSchema = z.object({
  fuelLevel: fuel,
  mileageKm: mileage,
  items,
  warningLights: z
    .array(z.enum(warningLights, lightMessage), lightMessage)
    .max(warningLights.length, lightMessage)
    .transform((lights) => [...new Set(lights)]),
  belongings: longText,
  notes: longText,
});

export const damageSchema = z.object({
  part: z.enum(carParts, 'Escolha a parte do carro.'),
  kind: z.enum(damageKinds, 'Escolha o tipo de avaria.'),
  note: text(0, 300, 'Texto inválido.').default(''),
});

export const inspectionPhotoSchema = z
  .object({
    view: z.enum(photoViews, 'Escolha de onde é a foto.'),
    damageId: z.guid('Avaria não encontrada.').optional(),
  })
  .refine(({ view, damageId }) => (view === 'damage') === Boolean(damageId), {
    message: 'Escolha a avaria da foto.',
    path: ['damageId'],
  });

export const acceptSchema = z.object({ name: personName, revision });

export const receiverSchema = z.object({ name: personName });

export const deliverySchema = z.object({
  fuelLevel: fuel,
  items,
  mileageKm: mileage,
  notes: longText,
});

export type ChecklistInput = z.infer<typeof checklistSchema>;
export type DamageInput = z.infer<typeof damageSchema>;
export type PhotoTarget = z.infer<typeof inspectionPhotoSchema>;
export type AcceptInput = z.infer<typeof acceptSchema>;
export type DeliveryInput = z.infer<typeof deliverySchema>;
