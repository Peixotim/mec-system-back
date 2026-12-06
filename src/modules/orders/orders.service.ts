import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import type { Role } from '../../common/domain/permissions.js';
import { DomainError } from '../../common/errors/domainError.js';
import { parse } from '../../common/validation/parse.js';
import { Customer } from '../customers/customer.entity.js';
import { customerSchema } from '../customers/customers.schemas.js';
import { CustomersService } from '../customers/customers.service.js';
import { Vehicle } from '../vehicles/vehicle.entity.js';
import { vehicleSchema } from '../vehicles/vehicles.schemas.js';
import { VehiclesService } from '../vehicles/vehicles.service.js';
import { Storage } from '../../storage/storage.js';
import { inspectionProgress } from './inspectionProgress.js';
import { orderFileKeys } from './orderFiles.js';
import {
  existingCustomerSchema,
  existingVehicleSchema,
  orderSchema,
  type OrderInput,
  type StatusChange,
} from './orders.schemas.js';
import { orderDetail } from './orders.view.js';
import { ServiceOrder } from './serviceOrder.entity.js';

export const orderNotFound = () => new DomainError('Ordem de serviço não encontrada.', 404);

const namesVehicle = (body: unknown) =>
  typeof body === 'object' && body !== null && 'vehicleId' in body;

const namesCustomer = (body: unknown) =>
  typeof body === 'object' && body !== null && 'customerId' in body;

async function lock(manager: EntityManager, id: string, withDeleted = false) {
  const order = await manager.findOne(ServiceOrder, {
    where: { id },
    withDeleted,
    lock: { mode: 'pessimistic_write' },
  });
  if (!order) throw orderNotFound();
  return order;
}

// Only an order already in the trash may be restored or erased for good.
async function lockTrashed(manager: EntityManager, id: string) {
  const order = await lock(manager, id, true);
  if (!order.deletedAt) throw orderNotFound();
  return order;
}

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(ServiceOrder) private readonly orders: Repository<ServiceOrder>,
    private readonly customers: CustomersService,
    private readonly vehicles: VehiclesService,
    private readonly storage: Storage,
  ) {}

  async detail(id: string, role: Role) {
    const order = await this.orders.findOne({
      where: { id },
      relations: { vehicle: { customer: true }, entries: { photos: true }, items: true },
      order: {
        entries: { createdAt: 'ASC', photos: { createdAt: 'ASC' } },
        items: { createdAt: 'ASC' },
      },
    });
    if (!order) throw orderNotFound();
    const inspections = await inspectionProgress(this.orders.manager, [id]);
    return orderDetail(order, role, inspections.get(id));
  }

  // The body names a vehicle, or a customer who gets a new one, or is the whole intake form.
  open(body: unknown) {
    const order = parse(orderSchema, body);
    if (namesVehicle(body)) {
      const { vehicleId } = parse(existingVehicleSchema, body);
      return this.orders.manager.transaction(async (manager) => {
        if (!(await manager.existsBy(Vehicle, { id: vehicleId }))) {
          throw new DomainError('Veículo não encontrado.', 404);
        }
        return this.insert(manager, vehicleId, order);
      });
    }
    if (namesCustomer(body)) {
      const { customerId } = parse(existingCustomerSchema, body);
      const car = parse(vehicleSchema, body);
      return this.orders.manager.transaction(async (manager) => {
        const { id } = await this.vehicles.insert(manager, { ...car, customerId });
        return this.insert(manager, id, order);
      });
    }
    const customer = parse(customerSchema, body);
    const vehicle = parse(vehicleSchema, body);
    return this.orders.manager.transaction(async (manager) => {
      const owner =
        (await manager.findOneBy(Customer, { phone: customer.phone })) ??
        (await this.customers.insert(manager, customer));
      const { id } = await this.vehicles.insert(manager, { ...vehicle, customerId: owner.id });
      return this.insert(manager, id, order);
    });
  }

  setStatus(id: string, { from, to }: StatusChange) {
    return this.orders.manager.transaction(async (manager) => {
      const order = await lock(manager, id);
      if (order.status === to) return;
      if (order.status !== from) {
        throw new DomainError('A ordem mudou em outra tela. Recarregue a página.', 409);
      }
      const finishedAt = to === 'finished' ? new Date() : null;
      await manager.update(ServiceOrder, id, { status: to, finishedAt });
    });
  }

  // Any stage may go to the trash; from then on every read treats it as gone.
  trash(id: string) {
    return this.locked(id, async (manager) => {
      await manager.softDelete(ServiceOrder, id);
    });
  }

  restore(id: string) {
    return this.orders.manager.transaction(async (manager) => {
      await lockTrashed(manager, id);
      await manager.restore(ServiceOrder, id);
    });
  }

  // The files go only after the removal is recorded, so a failure never leaves a record without them.
  async purge(id: string) {
    const fileKeys = await this.orders.manager.transaction(async (manager) => {
      await lockTrashed(manager, id);
      const keys = await orderFileKeys(manager, id);
      await manager.delete(ServiceOrder, id);
      return keys;
    });
    await this.storage.discard(fileKeys);
  }

  // For reads that go straight to something owned by the order, without loading it.
  async assertExists(id: string) {
    if (!(await this.orders.existsBy({ id }))) throw orderNotFound();
  }

  // Every change inside an order goes through here, so a finished one stays untouched.
  edit<T>(id: string, work: (manager: EntityManager, order: ServiceOrder) => Promise<T>) {
    return this.locked(id, (manager, order) => {
      if (order.status === 'finished') {
        throw new DomainError('Ordem concluída. Reabra para alterar.', 409);
      }
      return work(manager, order);
    });
  }

  // Holds the order still while the work runs, whatever its stage.
  locked<T>(id: string, work: (manager: EntityManager, order: ServiceOrder) => Promise<T>) {
    return this.orders.manager.transaction(async (manager) =>
      work(manager, await lock(manager, id)),
    );
  }

  private async insert(manager: EntityManager, vehicleId: string, input: OrderInput) {
    const { id } = await manager.save(ServiceOrder, {
      ...input,
      vehicleId,
      token: randomUUID(),
      status: 'open' as const,
      finishedAt: null,
    });
    return { id };
  }
}
