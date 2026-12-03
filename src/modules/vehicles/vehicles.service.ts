import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, FindOptionsWhere, Repository } from 'typeorm';
import { DomainError } from '../../common/errors/domainError.js';
import { uniqueViolation } from '../../common/errors/uniqueViolation.js';
import { Customer } from '../customers/customer.entity.js';
import { OrderSummariesService } from '../orders/orderSummaries.service.js';
import { Vehicle } from './vehicle.entity.js';
import type { NewVehicleInput, VehicleInput, VehicleQuery } from './vehicles.schemas.js';
import { ownedVehicleView, vehicleDetail } from './vehicles.view.js';

const notFound = () => new DomainError('Veículo não encontrado.', 404);

const translate =
  (plate: string) =>
  (error: unknown): never => {
    if (uniqueViolation(error, 'plate')) {
      throw new DomainError(`A placa ${plate} já está cadastrada.`, 409);
    }
    throw error;
  };

@Injectable()
export class VehiclesService {
  constructor(
    @InjectRepository(Vehicle) private readonly vehicles: Repository<Vehicle>,
    private readonly orders: OrderSummariesService,
  ) {}

  async list({ plate, customerId }: VehicleQuery) {
    const where: FindOptionsWhere<Vehicle> = {};
    if (plate) where.plate = plate;
    if (customerId) where.customerId = customerId;
    const found = await this.vehicles.find({
      where,
      relations: { customer: true, orders: true },
      order: { createdAt: 'ASC' },
    });
    return found.map(ownedVehicleView);
  }

  async detail(id: string) {
    const vehicle = await this.vehicles.findOne({
      where: { id },
      relations: { customer: true, orders: true },
    });
    if (!vehicle) throw notFound();
    return { ...vehicleDetail(vehicle), orders: await this.orders.list({ vehicleId: id }) };
  }

  async insert(manager: EntityManager, input: NewVehicleInput) {
    if (!(await manager.existsBy(Customer, { id: input.customerId }))) {
      throw new DomainError('Cliente não encontrado.', 404);
    }
    const { customerId, plate, brand, model, year } = input;
    return manager.save(Vehicle, { customerId, plate, brand, model, year }).catch(translate(plate));
  }

  async create(input: NewVehicleInput) {
    const { id } = await this.insert(this.vehicles.manager, input);
    return this.detail(id);
  }

  async update(id: string, { plate, brand, model, year }: VehicleInput) {
    const { affected } = await this.vehicles
      .update(id, { plate, brand, model, year })
      .catch(translate(plate));
    if (!affected) throw notFound();
    return this.detail(id);
  }
}
