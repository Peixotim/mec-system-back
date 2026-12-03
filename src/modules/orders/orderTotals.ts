type Priced = { quantity: number; unitPriceCents: number; unitCostCents: number };

export function orderTotals(items: Priced[]) {
  const sum = (unit: (item: Priced) => number) =>
    items.reduce((total, item) => total + item.quantity * unit(item), 0);
  const priceCents = sum((item) => item.unitPriceCents);
  const costCents = sum((item) => item.unitCostCents);
  return { priceCents, costCents, marginCents: priceCents - costCents };
}
