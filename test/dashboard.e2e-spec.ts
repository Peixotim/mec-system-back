import { QuoteItem } from '../src/modules/quotes/quoteItem.entity.js';
import { createTestApp, resetDatabase, signInStaff, type TestApp } from './support/app.js';
import { createCustomer, createOrder, createVehicle } from './support/factories.js';

describe('dashboard', () => {
  let test: TestApp;

  beforeAll(async () => {
    test = await createTestApp();
  });
  beforeEach(() => resetDatabase(test.dataSource));
  afterAll(() => test.close());

  async function seed() {
    const vehicle = await createVehicle(test.dataSource, await createCustomer(test.dataSource));
    await createOrder(test.dataSource, vehicle, { status: 'awaitingApproval' });
    const finished = [new Date(), new Date('2020-01-10T12:00:00Z')];
    for (const [index, finishedAt] of finished.entries()) {
      const order = await createOrder(test.dataSource, vehicle, { status: 'finished', finishedAt });
      await test.dataSource.getRepository(QuoteItem).save({
        orderId: order.id,
        description: 'Pastilha',
        kind: 'part',
        quantity: 1,
        unitPriceCents: 1000 * (index + 1),
        unitCostCents: 400,
      });
    }
  }

  it.each(['owner', 'finance'] as const)('sends the money totals to %s', async (role) => {
    await seed();
    const client = await signInStaff(test.app, role);
    const response = await client.get('/api/dashboard').expect(200);
    expect(response.body).toMatchObject({
      yard: { open: 0, awaitingApproval: 1, inProgress: 0, total: 1 },
      month: { finished: 1, revenueCents: 1000, costCents: 400, marginCents: 600 },
      // An order finished years ago still counts among the latest ones.
      recentTotalsCents: [2000, 1000],
    });
  });

  it.each(['mechanic', 'attendant'] as const)('sends no money totals to %s', async (role) => {
    await seed();
    const client = await signInStaff(test.app, role);
    const response = await client.get('/api/dashboard').expect(200);
    expect(Object.keys(response.body as object).sort()).toEqual(['oldestAwaitingAt', 'yard']);
  });
});
