import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, MoreThanOrEqual, Not, Repository } from 'typeorm';
import { can, type Role } from '../../common/domain/permissions.js';
import { ServiceOrder } from '../orders/serviceOrder.entity.js';
import { dashboardStats, recentTotalsLength } from './dashboardStats.js';

// Long enough to hold this month and the previous one, whatever their length.
const comparedDays = 63;

@Injectable()
export class DashboardService {
  constructor(@InjectRepository(ServiceOrder) private readonly orders: Repository<ServiceOrder>) {}

  async overview(role: Role) {
    const now = new Date();
    const stats = dashboardStats(await this.relevantOrders(now), now);
    const { yard, oldestAwaitingAt, month, ...revenue } = stats;
    if (!can(role, 'revenue.view')) return { yard, oldestAwaitingAt };
    const { costCents, marginCents, ...sales } = month;
    return {
      yard,
      oldestAwaitingAt,
      month: can(role, 'cost.view') ? { ...sales, costCents, marginCents } : sales,
      ...revenue,
    };
  }

  // Only what the numbers need, so the history can grow without slowing the screen down.
  private async relevantOrders(now: Date) {
    const since = new Date(now.getTime() - comparedDays * 24 * 60 * 60 * 1000);
    const [current, latest] = await Promise.all([
      this.orders.find({
        where: [{ finishedAt: IsNull() }, { finishedAt: MoreThanOrEqual(since) }],
        relations: { items: true },
      }),
      this.orders.find({
        where: { finishedAt: Not(IsNull()) },
        order: { finishedAt: 'DESC' },
        take: recentTotalsLength,
        relations: { items: true },
      }),
    ]);
    return [...new Map([...current, ...latest].map((order) => [order.id, order])).values()];
  }
}
