import { shopTimeZone } from '../../common/domain/date.js';
import type { OrderStatus } from '../orders/orderStatus.js';
import { orderTotals } from '../orders/orderTotals.js';
import type { ServiceOrder } from '../orders/serviceOrder.entity.js';

export type StatsOrder = Pick<ServiceOrder, 'status' | 'createdAt' | 'finishedAt'> & {
  items: Parameters<typeof orderTotals>[0];
};

type Finished = StatsOrder & { finishedAt: Date };

const monthFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: shopTimeZone,
  year: 'numeric',
  month: '2-digit',
});

export const recentTotalsLength = 8;

function previousMonthKey(now: Date) {
  const [year, month] = monthFormat.format(now).split('-').map(Number);
  return month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, '0')}`;
}

export function dashboardStats(orders: StatsOrder[], now: Date) {
  const count = (status: OrderStatus) => orders.filter((order) => order.status === status).length;
  const finished = orders
    .filter((order): order is Finished => order.finishedAt !== null)
    .sort((a, b) => a.finishedAt.getTime() - b.finishedAt.getTime());
  const finishedIn = (key: string) =>
    finished.filter((order) => monthFormat.format(order.finishedAt) === key);
  const sum = (list: Finished[], part: 'priceCents' | 'costCents') =>
    list.reduce((total, order) => total + orderTotals(order.items)[part], 0);

  const thisMonth = finishedIn(monthFormat.format(now));
  const revenueCents = sum(thisMonth, 'priceCents');
  const costCents = sum(thisMonth, 'costCents');
  const previousMonthRevenueCents = sum(finishedIn(previousMonthKey(now)), 'priceCents');
  const [oldestAwaiting] = orders
    .filter((order) => order.status === 'awaitingApproval')
    .map((order) => order.createdAt)
    .sort((a, b) => a.getTime() - b.getTime());
  const yard = {
    open: count('open'),
    awaitingApproval: count('awaitingApproval'),
    inProgress: count('inProgress'),
  };

  return {
    yard: { ...yard, total: yard.open + yard.awaitingApproval + yard.inProgress },
    oldestAwaitingAt: oldestAwaiting ?? null,
    month: {
      finished: thisMonth.length,
      revenueCents,
      costCents,
      marginCents: revenueCents - costCents,
      ticketCents: thisMonth.length ? Math.round(revenueCents / thisMonth.length) : null,
    },
    previousMonthRevenueCents,
    revenueChange: previousMonthRevenueCents ? revenueCents / previousMonthRevenueCents - 1 : null,
    recentTotalsCents: finished
      .slice(-recentTotalsLength)
      .map((order) => orderTotals(order.items).priceCents),
  };
}
