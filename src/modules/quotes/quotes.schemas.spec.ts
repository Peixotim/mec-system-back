import { parse } from '../../common/validation/parse.js';
import { itemSchema } from './quotes.schemas.js';

const item = { description: 'Óleo', kind: 'part', quantity: '2', unitPrice: '45,50', unitCost: '' };

it('turns the typed money into cents', () => {
  expect(parse(itemSchema, item)).toEqual({
    description: 'Óleo',
    kind: 'part',
    quantity: 2,
    unitPriceCents: 4550,
    unitCostCents: 0,
  });
});

it.each([{ unitPrice: 'abc' }, { quantity: '0' }, { quantity: '1.5' }, { quantity: '1000' }])(
  'refuses %j instead of turning it into zero',
  (change) => {
    expect(() => parse(itemSchema, { ...item, ...change })).toThrow();
  },
);

it.each(['99999999999', '9'.repeat(400), '1000000,01'])(
  'refuses the absurd price %s',
  (unitPrice) => {
    expect(() => parse(itemSchema, { ...item, unitPrice })).toThrow(
      'Valor alto demais. Confira o preço.',
    );
  },
);

it('accepts the highest price', () => {
  expect(parse(itemSchema, { ...item, unitPrice: '1.000.000' }).unitPriceCents).toBe(100_000_000);
});
