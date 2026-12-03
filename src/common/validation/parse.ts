import type { z } from 'zod';
import { DomainError } from '../errors/domainError.js';

export const badRequestMessage = 'Pedido inválido.';

export function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const [issue] = result.error.issues;
  // An issue without a path means the body itself is not a form.
  throw new DomainError(issue.path.length ? issue.message : badRequestMessage);
}
