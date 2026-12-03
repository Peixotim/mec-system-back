import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import { AccessCodeCipher } from '../../src/common/crypto/accessCodeCipher.js';
import type { Role } from '../../src/common/domain/permissions.js';
import { hashPassword } from '../../src/modules/auth/password.js';
import { Customer } from '../../src/modules/customers/customer.entity.js';
import { ServiceOrder } from '../../src/modules/orders/serviceOrder.entity.js';
import { Staff } from '../../src/modules/staff/staff.entity.js';
import { Vehicle } from '../../src/modules/vehicles/vehicle.entity.js';

export const testPassword = 'senha123';
export const testAccessCode = '246810';
export const testCipher = new AccessCodeCipher(Buffer.alloc(32, 7));

let sequence = 0;
const next = () => ++sequence;

export async function createStaff(
  dataSource: DataSource,
  role: Role = 'owner',
  overrides: Partial<Staff> = {},
) {
  return dataSource.getRepository(Staff).save({
    name: 'Pessoa da equipe',
    username: `${role}.${next()}`,
    role,
    passwordHash: await hashPassword(testPassword),
    ...overrides,
  });
}

export function createCustomer(
  dataSource: DataSource,
  { accessCode = testAccessCode, ...overrides }: Partial<Customer> & { accessCode?: string } = {},
) {
  return dataSource.getRepository(Customer).save({
    name: 'Marina Souza',
    phone: `319${String(next()).padStart(8, '0')}`,
    accessCodeCipher: testCipher.encrypt(accessCode),
    ...overrides,
  });
}

export function createVehicle(
  dataSource: DataSource,
  owner: Customer,
  overrides: Partial<Vehicle> = {},
) {
  return dataSource.getRepository(Vehicle).save({
    customerId: owner.id,
    plate: `TST${String(next()).padStart(4, '0')}`,
    brand: 'Honda',
    model: 'Civic',
    year: 2019,
    ...overrides,
  });
}

export async function createOrder(
  dataSource: DataSource,
  vehicle: Vehicle,
  overrides: Partial<ServiceOrder> = {},
) {
  const repository = dataSource.getRepository(ServiceOrder);
  const { id } = await repository.save({
    vehicleId: vehicle.id,
    token: randomUUID(),
    complaint: 'Barulho no freio',
    mileageKm: 45000,
    status: 'open' as const,
    ...overrides,
  });
  return repository.findOneByOrFail({ id });
}
