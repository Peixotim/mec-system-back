import { z } from 'zod';
import { noNullByte } from '../../common/validation/fields.js';

const staffMessage = 'Usuário ou senha não conferem.';
const customerMessage = 'Celular ou código não conferem.';

export const staffLoginSchema = z.object({
  user: z.string(staffMessage).max(100, staffMessage).refine(noNullByte, staffMessage),
  password: z.string(staffMessage).max(100, staffMessage),
});

export const customerLoginSchema = z.object({
  phone: z.string(customerMessage).max(30, customerMessage),
  accessCode: z.string(customerMessage).max(20, customerMessage),
});

export type StaffLogin = z.infer<typeof staffLoginSchema>;
export type CustomerLogin = z.infer<typeof customerLoginSchema>;
