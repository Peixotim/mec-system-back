import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { searchTerm } from '../../common/domain/search.js';
import { simplified } from '../../database/searchSql.js';
import type { OrderQuery } from './orders.schemas.js';
import { inspectionProgress } from './inspectionProgress.js';
import { orderSummary, trashedOrder } from './orders.view.js';
import { ServiceOrder } from './serviceOrder.entity.js';

const paddedNumber = `lpad(CAST(serviceOrder.number AS text),
  greatest(4, length(CAST(serviceOrder.number AS text))), '0')`;

const matching = `(${simplified('vehicle.plate')} LIKE :like
  OR ${simplified('vehicle.model')} LIKE :like
  OR ${simplified('customer.name')} LIKE :like
  OR ${paddedNumber} LIKE :like)`;

// The read side of the orders, shared by every screen that lists them.
@Injectable()
export class OrderSummariesService {
  constructor(@InjectRepository(ServiceOrder) private readonly orders: Repository<ServiceOrder>) {}

  // ponytail: no pagination, as the design asks; add it when a shop passes a few thousand orders.
  async list({ status, search, vehicleId }: Partial<OrderQuery>) {
    const query = this.withDetails().orderBy('serviceOrder.number', 'DESC');
    if (status) query.andWhere('serviceOrder.status = :status', { status });
    if (vehicleId) query.andWhere('serviceOrder.vehicleId = :vehicleId', { vehicleId });
    const term = searchTerm(search ?? '');
    if (term) query.andWhere(matching, { like: `%${term}%` });
    const found = await query.getMany();
    const inspections = await this.progressOf(found);
    return found.map((order) => orderSummary(order, inspections.get(order.id)));
  }

  // The orders sent to the trash, the latest removal first.
  async trashed() {
    const found = await this.withDetails()
      .withDeleted()
      .andWhere('serviceOrder.deletedAt IS NOT NULL')
      .orderBy('serviceOrder.deletedAt', 'DESC')
      .getMany();
    const inspections = await this.progressOf(found);
    return found.map((order) => trashedOrder(order, inspections.get(order.id)));
  }

  private withDetails() {
    return this.orders
      .createQueryBuilder('serviceOrder')
      .innerJoinAndSelect('serviceOrder.vehicle', 'vehicle')
      .innerJoinAndSelect('vehicle.customer', 'customer')
      .leftJoinAndSelect('serviceOrder.entries', 'entry')
      .leftJoinAndSelect('serviceOrder.items', 'item');
  }

  private progressOf(found: ServiceOrder[]) {
    return inspectionProgress(
      this.orders.manager,
      found.map((order) => order.id),
    );
  }
}
