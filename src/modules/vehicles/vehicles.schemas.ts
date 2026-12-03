import { z } from 'zod';
import { normalizePlate } from '../../common/domain/plate.js';
import { integer, parsed, text } from '../../common/validation/fields.js';

export const plate = parsed(normalizePlate, 'Placa inválida. Use ABC1234 ou ABC1D23.');

export const vehicleSchema = z.object({
  plate,
  brand: text(1, 40, 'Informe a marca.'),
  model: text(1, 40, 'Informe o modelo.'),
  year: integer(1950, () => new Date().getFullYear() + 1, 'Informe um ano válido.'),
});

export const newVehicleSchema = vehicleSchema.extend({
  customerId: z.guid('Cliente não encontrado.'),
});

export const vehicleQuerySchema = z.object({
  plate: plate.optional(),
  customerId: z.guid('Cliente não encontrado.').optional(),
});

export type VehicleInput = z.infer<typeof vehicleSchema>;
export type NewVehicleInput = z.infer<typeof newVehicleSchema>;
export type VehicleQuery = z.infer<typeof vehicleQuerySchema>;
