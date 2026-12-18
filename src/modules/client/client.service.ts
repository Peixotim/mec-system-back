import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Repository } from 'typeorm';
import { z } from 'zod';
import { Customer } from '../customers/customer.entity.js';
import { orderNotFound } from '../orders/orders.service.js';
import { orderTotals } from '../orders/orderTotals.js';
import { ServiceOrder } from '../orders/serviceOrder.entity.js';
import { vehicleStatus } from '../vehicles/vehicleStatus.js';

const trackingToken = z.guid();

const ownOrder = (order: ServiceOrder) => ({
  id: order.id,
  number: order.number,
  status: order.status,
  complaint: order.complaint,
  entryCount: order.entries.length,
  createdAt: order.createdAt,
  totalCents: orderTotals(order.items).priceCents,
});

// What a customer, or whoever holds a tracking link, is allowed to reach.
@Injectable()
export class ClientService {
  constructor(
    @InjectRepository(Customer) private readonly customers: Repository<Customer>,
    @InjectRepository(ServiceOrder) private readonly orders: Repository<ServiceOrder>,
  ) {}

  async overview(customerId: string) {
    const customer = await this.customers.findOneOrFail({
      where: { id: customerId },
      relations: { vehicles: { orders: { entries: true, items: true } } },
      order: { vehicles: { createdAt: 'ASC', orders: { number: 'DESC' } } },
    });
    return {
      customer: { name: customer.name },
      vehicles: customer.vehicles.map(({ plate, brand, model, year, orders }) => ({
        plate,
        brand,
        model,
        year,
        status: vehicleStatus(orders.map((order) => order.status)),
        orders: orders.map(ownOrder),
      })),
    };
  }

  ownedOrder(customerId: string, orderId: string) {
    return this.find({ id: orderId, vehicle: { customerId } });
  }

  trackedOrder(token: string) {
    if (!trackingToken.safeParse(token).success) throw orderNotFound();
    return this.find({ token });
  }

  private async find(where: FindOptionsWhere<ServiceOrder>) {
    const order = await this.orders.findOne({
      where,
      relations: { vehicle: { customer: true }, entries: { photos: true }, items: true },
      order: {
        entries: { createdAt: 'ASC', photos: { createdAt: 'ASC' } },
        items: { createdAt: 'ASC' },
      },
    });
    if (!order) throw orderNotFound();
    return order;
  }
}
