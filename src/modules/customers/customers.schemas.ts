import { z } from 'zod';
import { accessCodeLength, generateAccessCode } from '../../common/domain/accessCode.js';
import { normalizePhone } from '../../common/domain/phone.js';
import { parsed, text } from '../../common/validation/fields.js';

const codeMessage = `O código de acesso tem ${accessCodeLength} números.`;
const typedCode = z.string(codeMessage).trim();

const drawWhenBlank = (code: typeof typedCode | z.ZodDefault<typeof typedCode>) =>
  code
    .transform((input) => input || generateAccessCode())
    .pipe(z.string().regex(new RegExp(`^\\d{${accessCodeLength}}$`), codeMessage));

const profile = {
  name: text(2, 80, 'Informe o nome.'),
  phone: parsed(normalizePhone, 'Informe o celular com DDD.'),
};

export const customerSchema = z.object({
  ...profile,
  accessCode: drawWhenBlank(typedCode.default('')),
});

// An absent code keeps the current one; a blank one asks for a new draw.
export const customerUpdateSchema = z.object({
  ...profile,
  accessCode: drawWhenBlank(typedCode).optional(),
});

export const customerQuerySchema = z.object({
  search: text(0, 100, 'Busca inválida.').default(''),
});

export type CustomerInput = z.infer<typeof customerSchema>;
export type CustomerUpdate = z.infer<typeof customerUpdateSchema>;
export type CustomerQuery = z.infer<typeof customerQuerySchema>;
