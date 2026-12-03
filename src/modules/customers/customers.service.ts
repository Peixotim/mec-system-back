import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { AccessCodeCipher } from '../../common/crypto/accessCodeCipher.js';
import { can, type Role } from '../../common/domain/permissions.js';
import { searchTerm } from '../../common/domain/search.js';
import { DomainError } from '../../common/errors/domainError.js';
import { uniqueViolation } from '../../common/errors/uniqueViolation.js';
import { simplified } from '../../database/searchSql.js';
import { SessionService } from '../auth/session.service.js';
import { Customer } from './customer.entity.js';
import type { CustomerInput, CustomerUpdate } from './customers.schemas.js';
import { customerDetail, customerSummary } from './customers.view.js';

const notFound = () => new DomainError('Cliente não encontrado.', 404);

function translate(error: unknown): never {
  if (uniqueViolation(error, 'phone')) {
    throw new DomainError('Já existe um cliente com este celular.', 409);
  }
  throw error;
}

const matching = `(${simplified('customer.name')} LIKE :like
  OR customer.phone LIKE :like
  OR EXISTS (SELECT 1 FROM vehicles owned
    WHERE owned."customerId" = customer.id AND lower(owned.plate) LIKE :like))`;

@Injectable()
export class CustomersService {
  constructor(
    @InjectRepository(Customer) private readonly customers: Repository<Customer>,
    private readonly cipher: AccessCodeCipher,
    private readonly sessions: SessionService,
  ) {}

  async list(search: string) {
    const query = this.customers
      .createQueryBuilder('customer')
      .leftJoinAndSelect('customer.vehicles', 'vehicle')
      .orderBy('vehicle.createdAt', 'ASC');
    const term = searchTerm(search);
    if (term) query.where(matching, { like: `%${term}%` });
    const found = await query.getMany();
    return found.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')).map(customerSummary);
  }

  async detail(id: string, role: Role) {
    const seesCode = can(role, 'order.open');
    const customer = await this.customers.findOne({
      where: { id },
      relations: { vehicles: { orders: true } },
      order: { vehicles: { createdAt: 'ASC' } },
    });
    if (!customer) throw notFound();
    return customerDetail(customer, seesCode ? await this.accessCodeOf(id) : undefined);
  }

  insert(manager: EntityManager, { name, phone, accessCode }: CustomerInput) {
    const accessCodeCipher = this.cipher.encrypt(accessCode);
    return manager.save(Customer, { name, phone, accessCodeCipher }).catch(translate);
  }

  async create(input: CustomerInput, role: Role) {
    const { id } = await this.insert(this.customers.manager, input);
    return this.detail(id, role);
  }

  async update(id: string, { name, phone, accessCode }: CustomerUpdate, role: Role) {
    await this.customers.manager
      .transaction(async (manager) => {
        const current = await manager.findOne(Customer, {
          where: { id },
          select: { id: true, phone: true, accessCodeCipher: true },
          lock: { mode: 'pessimistic_write' },
        });
        if (!current) throw notFound();
        const codeChanged =
          accessCode !== undefined && accessCode !== this.cipher.decrypt(current.accessCodeCipher);
        await manager.update(Customer, id, {
          name,
          phone,
          ...(codeChanged ? { accessCodeCipher: this.cipher.encrypt(accessCode) } : {}),
        });
        // The phone and the code are what the customer signs in with.
        if (codeChanged || phone !== current.phone) {
          await this.sessions.revokeAllFor({ customerId: id }, manager);
        }
      })
      .catch(translate);
    return this.detail(id, role);
  }

  private async accessCodeOf(id: string) {
    const { accessCodeCipher } = await this.customers.findOneOrFail({
      where: { id },
      select: { id: true, accessCodeCipher: true },
    });
    return this.cipher.decrypt(accessCodeCipher);
  }
}
