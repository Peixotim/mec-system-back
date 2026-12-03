import { randomUUID } from 'node:crypto';
import { Session } from '../src/modules/auth/session.entity.js';
import { createTestApp, resetDatabase, type TestApp } from './support/app.js';
import { createCustomer, createOrder, createStaff, createVehicle } from './support/factories.js';

describe('database schema', () => {
  let test: TestApp;

  beforeAll(async () => {
    test = await createTestApp();
  });
  beforeEach(() => resetDatabase(test.dataSource));
  afterAll(() => test.close());

  it('leaves nothing for TypeORM to change after the migrations', async () => {
    const pending = await test.dataSource.driver.createSchemaBuilder().log();
    expect(pending.upQueries.map((query) => query.query)).toEqual([]);
  });

  it('refuses a repeated plate', async () => {
    const owner = await createCustomer(test.dataSource);
    await createVehicle(test.dataSource, owner, { plate: 'ABC1D23' });
    await expect(createVehicle(test.dataSource, owner, { plate: 'ABC1D23' })).rejects.toThrow(
      'duplicate key',
    );
  });

  it('numbers orders in sequence', async () => {
    const vehicle = await createVehicle(test.dataSource, await createCustomer(test.dataSource));
    const first = await createOrder(test.dataSource, vehicle);
    const second = await createOrder(test.dataSource, vehicle);
    expect(second.number).toBe(first.number + 1);
  });

  it.each(['both owners', 'no owner'])('refuses a session with %s', async (owners) => {
    const staff = await createStaff(test.dataSource);
    const customer = await createCustomer(test.dataSource);
    const both = { staffId: staff.id, customerId: customer.id };
    const save = test.dataSource.getRepository(Session).save({
      id: randomUUID(),
      tokenHash: 'hash',
      expiresAt: new Date(),
      ...(owners === 'both owners' ? both : {}),
    });
    await expect(save).rejects.toThrow('check constraint');
  });

  it('keeps secrets out of ordinary reads', async () => {
    await createStaff(test.dataSource);
    await createCustomer(test.dataSource);
    const [staff] = await test.dataSource.getRepository('staff').find();
    const [customer] = await test.dataSource.getRepository('customers').find();
    expect(JSON.stringify(staff)).not.toContain('passwordHash');
    expect(JSON.stringify(customer)).not.toContain('accessCodeCipher');
  });
});
