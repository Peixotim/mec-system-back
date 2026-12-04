import { createHash, timingSafeEqual } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AccessCodeCipher } from '../../common/crypto/accessCodeCipher.js';
import { permissionsOf } from '../../common/domain/permissions.js';
import { normalizePhone } from '../../common/domain/phone.js';
import { DomainError } from '../../common/errors/domainError.js';
import { Customer } from '../customers/customer.entity.js';
import { Staff } from '../staff/staff.entity.js';
import type { CustomerLogin, StaffLogin } from './auth.schemas.js';
import type { Identity } from './auth.types.js';
import { LoginAttemptsService } from './loginAttempts.service.js';
import { verifyPassword } from './password.js';
import { SessionService } from './session.service.js';

const triesPerAccount = 5;
// Generous, because the whole shop usually shares one connection. Only failures stay counted.
const triesPerAddress = 100;

const addressKey = (address: string) => `ip:${address}`;
const digest = (value: string) => createHash('sha256').update(value).digest();

export function describeIdentity(identity: Identity) {
  if (identity.kind === 'customer') return { kind: identity.kind, ...identity.customer };
  const permissions = permissionsOf(identity.staff.role);
  return { kind: identity.kind, ...identity.staff, permissions };
}

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(Staff) private readonly staff: Repository<Staff>,
    @InjectRepository(Customer) private readonly customers: Repository<Customer>,
    private readonly attempts: LoginAttemptsService,
    private readonly sessions: SessionService,
    private readonly cipher: AccessCodeCipher,
  ) {}

  async signInStaff({ user, password }: StaffLogin, address: string) {
    const username = user.trim().toLowerCase();
    const key = `staff:${username}`;
    await this.count(key, address);
    const member = await this.staff.findOne({
      where: { username },
      select: { id: true, name: true, username: true, role: true, passwordHash: true },
    });
    const matches = await verifyPassword(member?.passwordHash, password);
    if (!member || !matches) throw new DomainError('Usuário ou senha não conferem.', 401);
    await this.forgive(key, address);
    const { id, name, role } = member;
    return {
      identity: { kind: 'staff', staff: { id, name, username, role } } as const,
      tokens: await this.sessions.start({ staffId: id }),
    };
  }

  async signInCustomer({ phone, accessCode }: CustomerLogin, address: string) {
    const digits = normalizePhone(phone);
    const key = `customer:${digits ?? 'invalid'}`;
    await this.count(key, address);
    const customer = digits
      ? await this.customers.findOne({
          where: { phone: digits },
          select: { id: true, name: true, accessCodeCipher: true },
        })
      : null;
    const expected = customer ? this.cipher.decrypt(customer.accessCodeCipher) : '';
    const matches = timingSafeEqual(digest(expected), digest(accessCode));
    if (!customer || !matches) throw new DomainError('Celular ou código não conferem.', 401);
    await this.forgive(key, address);
    return {
      identity: { kind: 'customer', customer: { id: customer.id, name: customer.name } } as const,
      tokens: await this.sessions.start({ customerId: customer.id }),
    };
  }

  private async forgive(key: string, address: string) {
    await this.attempts.clear(key);
    await this.attempts.refund(addressKey(address));
  }

  private async count(key: string, address: string) {
    await this.attempts.register(addressKey(address), triesPerAddress);
    await this.attempts.register(key, triesPerAccount);
  }
}
