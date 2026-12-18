import { z } from 'zod';
import { integer, money, text } from '../../common/validation/fields.js';

export const itemKinds = ['part', 'labor'] as const;

export type ItemKind = (typeof itemKinds)[number];

export const itemSchema = z
  .object({
    description: text(1, 120, 'Descreva o item.'),
    kind: z.enum(itemKinds, 'Escolha peça ou mão de obra.'),
    quantity: integer(1, () => 999, 'Quantidade de 1 a 999.'),
    unitPrice: money,
    unitCost: z
      .string('Informe um valor como 120,50.')
      .default('')
      .transform((input) => input.trim() || '0')
      .pipe(money),
  })
  .transform(({ unitPrice, unitCost, ...item }) => ({
    ...item,
    unitPriceCents: unitPrice,
    unitCostCents: unitCost,
  }));

export type ItemInput = z.infer<typeof itemSchema>;

export const approvalSchema = z.object({
  name: text(2, 80, 'Informe seu nome.'),
  revision: z.coerce.number('Pedido inválido.').int('Pedido inválido.'),
});

export type ApprovalInput = z.infer<typeof approvalSchema>;
