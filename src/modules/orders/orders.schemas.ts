import { z } from 'zod';
import { integer, text } from '../../common/validation/fields.js';
import { orderStatuses } from './orderStatus.js';

export const orderSchema = z.object({
  complaint: text(3, 1000, 'Descreva o problema relatado.'),
  mileageKm: integer(0, () => 3_000_000, 'Informe a quilometragem.'),
});

export const existingVehicleSchema = z.object({
  vehicleId: z.guid('Veículo não encontrado.'),
});

export const existingCustomerSchema = z.object({
  customerId: z.guid('Cliente não encontrado.'),
});

export const entrySchema = z.object({
  title: text(2, 80, 'Informe o serviço feito.'),
  description: text(0, 1000, 'Texto inválido.').default(''),
});

const status = z.enum(orderStatuses, 'Situação inválida.');

export const statusChangeSchema = z.object({ from: status, to: status });

export const orderQuerySchema = z.object({
  status: status.optional(),
  search: text(0, 100, 'Busca inválida.').default(''),
  vehicleId: z.guid('Veículo não encontrado.').optional(),
});

export type OrderInput = z.infer<typeof orderSchema>;
export type EntryInput = z.infer<typeof entrySchema>;
export type StatusChange = z.infer<typeof statusChangeSchema>;
export type OrderQuery = z.infer<typeof orderQuerySchema>;
