import { parse } from '../../common/validation/parse.js';
import { vehicleSchema } from './vehicles.schemas.js';

const vehicle = { plate: 'abc-1d23', brand: 'VW', model: 'Gol', year: '2015' };

afterEach(() => vi.useRealTimers());

it('normalizes the plate', () => {
  expect(parse(vehicleSchema, vehicle).plate).toBe('ABC1D23');
});

it('moves the year limit with the clock', () => {
  vi.useFakeTimers({ now: new Date('2026-06-01T12:00:00Z') });
  expect(() => parse(vehicleSchema, { ...vehicle, year: '2028' })).toThrow(
    'Informe um ano válido.',
  );
  vi.setSystemTime(new Date('2027-01-02T12:00:00Z'));
  expect(parse(vehicleSchema, { ...vehicle, year: '2028' }).year).toBe(2028);
});
