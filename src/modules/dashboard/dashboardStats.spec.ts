import { dashboardStats, type StatsOrder } from './dashboardStats.js';

const order = (
  status: StatsOrder['status'],
  createdAt: string,
  finishedAt: string | null = null,
  priceCents = 5000,
): StatsOrder => ({
  status,
  createdAt: new Date(createdAt),
  finishedAt: finishedAt ? new Date(finishedAt) : null,
  items: [{ quantity: 2, unitPriceCents: priceCents, unitCostCents: 1000 }],
});

const now = new Date('2026-12-20T12:00:00Z');

describe('dashboardStats', () => {
  it('counts the cars in the yard by stage', () => {
    const stats = dashboardStats(
      [
        order('open', '2026-12-19T12:00:00Z'),
        order('inProgress', '2026-12-18T12:00:00Z'),
        order('inProgress', '2026-12-17T12:00:00Z'),
        order('awaitingApproval', '2026-12-10T12:00:00Z'),
      ],
      now,
    );
    expect(stats.yard).toEqual({ open: 1, awaitingApproval: 1, inProgress: 2, total: 4 });
    expect(stats.oldestAwaitingAt).toEqual(new Date('2026-12-10T12:00:00Z'));
  });

  it('counts the month in São Paulo time, with cost, margin and ticket', () => {
    const stats = dashboardStats(
      [
        order('finished', '2026-11-30T12:00:00Z', '2026-12-02T12:00:00Z'),
        order('finished', '2026-11-30T12:00:00Z', '2026-12-01T01:00:00Z', 7000),
        order('finished', '2026-11-30T12:00:00Z', '2026-11-30T23:00:00Z', 2500),
      ],
      now,
    );
    expect(stats.month).toEqual({
      finished: 1,
      revenueCents: 10000,
      costCents: 2000,
      marginCents: 8000,
      ticketCents: 10000,
    });
    expect(stats.previousMonthRevenueCents).toBe(19000);
    expect(stats.revenueChange).toBeCloseTo(10000 / 19000 - 1);
  });

  it('compares January with the December before it', () => {
    const stats = dashboardStats(
      [order('finished', '2026-12-10T12:00:00Z', '2026-12-10T12:00:00Z')],
      new Date('2027-01-15T12:00:00Z'),
    );
    expect(stats.previousMonthRevenueCents).toBe(10000);
  });

  it('has no ticket or change to show before anything finished', () => {
    const stats = dashboardStats([order('open', '2026-12-19T12:00:00Z')], now);
    expect(stats.month.ticketCents).toBeNull();
    expect(stats.revenueChange).toBeNull();
    expect(stats.oldestAwaitingAt).toBeNull();
  });

  it('keeps the totals of the latest finished orders in the order they finished', () => {
    const stats = dashboardStats(
      [
        order('finished', '2026-12-01T12:00:00Z', '2026-12-05T12:00:00Z', 3000),
        order('finished', '2026-12-01T12:00:00Z', '2026-12-03T12:00:00Z', 1000),
        order('finished', '2026-12-01T12:00:00Z', '2026-12-04T12:00:00Z', 2000),
      ],
      now,
    );
    expect(stats.recentTotalsCents).toEqual([2000, 4000, 6000]);
  });
});
