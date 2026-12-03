import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { DomainError } from '../../common/errors/domainError.js';
import { uniqueViolation } from '../../common/errors/uniqueViolation.js';
import { hashPassword } from '../auth/password.js';
import { SessionService } from '../auth/session.service.js';
import { Staff } from './staff.entity.js';
import type { StaffInput } from './staff.schemas.js';
import { staffView } from './staff.view.js';

const notFound = () => new DomainError('Acesso não encontrado.', 404);

function translate(error: unknown): never {
  if (uniqueViolation(error, 'username')) {
    throw new DomainError('Já existe um acesso com este usuário.', 409);
  }
  throw error;
}

// Locks every owner, so two changes at once cannot both think another owner remains.
async function lockOwners(manager: EntityManager) {
  return manager.find(Staff, {
    where: { role: 'owner' },
    order: { id: 'ASC' },
    lock: { mode: 'pessimistic_write' },
  });
}

function assertAnotherOwner(owners: Staff[], id: string) {
  if (!owners.some((owner) => owner.id !== id)) {
    throw new DomainError('A oficina precisa de pelo menos um dono.', 409);
  }
}

@Injectable()
export class StaffService {
  constructor(
    @InjectRepository(Staff) private readonly staff: Repository<Staff>,
    private readonly sessions: SessionService,
  ) {}

  async list() {
    const members = await this.staff.find({ order: { name: 'ASC' } });
    return members.map(staffView);
  }

  async create({ password, ...profile }: StaffInput) {
    if (!password) throw new DomainError('Crie uma senha de 6 caracteres ou mais.');
    const passwordHash = await hashPassword(password);
    const { id } = await this.staff.save({ ...profile, passwordHash }).catch(translate);
    return staffView(await this.staff.findOneByOrFail({ id }));
  }

  async update(id: string, { password, ...profile }: StaffInput) {
    const credentials = password ? { passwordHash: await hashPassword(password) } : {};
    await this.staff.manager
      .transaction(async (manager) => {
        const owners = await lockOwners(manager);
        const member = await manager.findOneBy(Staff, { id });
        if (!member) throw notFound();
        if (member.role === 'owner' && profile.role !== 'owner') assertAnotherOwner(owners, id);
        await manager.update(Staff, id, { ...profile, ...credentials });
        if (password) await this.sessions.revokeAllFor({ staffId: id }, manager);
      })
      .catch(translate);
    return staffView(await this.staff.findOneByOrFail({ id }));
  }

  async remove(id: string, actingId: string) {
    if (id === actingId) throw new DomainError('Você não pode remover o próprio acesso.', 409);
    await this.staff.manager.transaction(async (manager) => {
      const owners = await lockOwners(manager);
      const member = await manager.findOneBy(Staff, { id });
      if (!member) throw notFound();
      if (member.role === 'owner') assertAnotherOwner(owners, id);
      // Sessions disappear with the account.
      await manager.delete(Staff, id);
    });
  }
}
