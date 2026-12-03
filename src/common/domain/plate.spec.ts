import { normalizePlate } from './plate.js';

it('normalizes the plate formats', () => {
  expect(normalizePlate(' abc-1d23 ')).toBe('ABC1D23');
  expect(normalizePlate('ABC1234')).toBe('ABC1234');
  expect(normalizePlate('AB12345')).toBeNull();
});
