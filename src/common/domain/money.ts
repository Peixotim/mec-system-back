import { parseWhole } from './wholeNumber.js';

export function parseMoney(input: string): number | null {
  const raw = input.replace(/R\$|\s/g, '');
  if (/^\d+\.\d{1,2}$/.test(raw)) return Math.round(Number(raw) * 100);
  const [whole, cents = '', ...rest] = raw.split(',');
  const units = parseWhole(whole);
  if (units === null || rest.length > 0 || !/^(\d{1,2})?$/.test(cents) || raw.endsWith(','))
    return null;
  return units * 100 + Number(cents.padEnd(2, '0'));
}
