import { z } from 'zod';
import { parseMoney } from '../domain/money.js';
import { parseWhole } from '../domain/wholeNumber.js';

const highestAmountCents = 100_000_000;

// PostgreSQL refuses the null byte inside text.
export const noNullByte = (value: string) => !value.includes('\u0000');

export function text(min: number, max: number, message: string) {
  return z
    .string(message)
    .refine(noNullByte, 'Texto inválido.')
    .trim()
    .min(min, message)
    .max(max, `Use no máximo ${max} caracteres.`);
}

export function parsed<T>(parse: (input: string) => T | null, message: string) {
  return z.string(message).transform((input, context) => {
    const value = parse(input);
    if (value !== null) return value;
    context.addIssue({ code: 'custom', message });
    return z.NEVER;
  });
}

export function integer(min: number, max: () => number, message: string) {
  return parsed((input) => {
    const value = parseWhole(input.replace(/\s/g, ''));
    return value !== null && value >= min && value <= max() ? value : null;
  }, message);
}

export const money = parsed(parseMoney, 'Informe um valor como 120,50.').transform(
  (cents, context) => {
    if (cents <= highestAmountCents) return cents;
    context.addIssue({ code: 'custom', message: 'Valor alto demais. Confira o preço.' });
    return z.NEVER;
  },
);
