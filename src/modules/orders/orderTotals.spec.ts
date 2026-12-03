import { orderTotals } from './orderTotals.js';

it('adds price, cost and margin by quantity', () => {
  const items = [
    { quantity: 2, unitPriceCents: 4500, unitCostCents: 2000 },
    { quantity: 1, unitPriceCents: 12000, unitCostCents: 0 },
  ];
  expect(orderTotals(items)).toEqual({ priceCents: 21000, costCents: 4000, marginCents: 17000 });
});

it('is zero without items', () => {
  expect(orderTotals([])).toEqual({ priceCents: 0, costCents: 0, marginCents: 0 });
});
