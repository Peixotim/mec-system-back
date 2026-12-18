import { ServiceOrder } from '../src/modules/orders/serviceOrder.entity.js';
import { QuoteItem } from '../src/modules/quotes/quoteItem.entity.js';
import {
  createClient,
  createTestApp,
  resetDatabase,
  signInCustomer,
  signInStaff,
  type TestApp,
} from './support/app.js';
import { createCustomer, createOrder, createVehicle } from './support/factories.js';

const notWaiting = 'O orçamento não está aguardando aprovação.';
const stale = 'O orçamento mudou. Confira de novo antes de aprovar.';
const approval = { name: 'Marina', revision: 0 };

describe('quote approval', () => {
  let test: TestApp;
  const anonymous = () => createClient(test.app);
  const orders = () => test.dataSource.getRepository(ServiceOrder);
  const stored = (id: string) => orders().findOneByOrFail({ id });
  const byLink = (token: string, body: object = approval) =>
    anonymous().post(`/api/track/${token}/quote/approve`).send(body);

  beforeAll(async () => {
    test = await createTestApp();
  });
  beforeEach(() => resetDatabase(test.dataSource));
  afterAll(() => test.close());

  async function waiting(overrides: Partial<ServiceOrder> = {}, priced = true) {
    const customer = await createCustomer(test.dataSource);
    const vehicle = await createVehicle(test.dataSource, customer);
    const order = await createOrder(test.dataSource, vehicle, {
      status: 'awaitingApproval',
      ...overrides,
    });
    if (priced) {
      await test.dataSource.getRepository(QuoteItem).save({
        orderId: order.id,
        description: 'Pastilha',
        kind: 'part',
        quantity: 2,
        unitPriceCents: 12000,
        unitCostCents: 8000,
      });
    }
    return { customer, order };
  }

  it('approves by the link with a name and leaves the status alone', async () => {
    const { order } = await waiting();
    await byLink(order.token, { name: ' Marina ', revision: 0 }).expect(204);
    expect(await stored(order.id)).toMatchObject({
      quoteApprovedBy: 'Marina',
      quoteApprovedAt: expect.any(Date) as Date,
      status: 'awaitingApproval',
    });
  });

  it('approves from the customer area', async () => {
    const { customer, order } = await waiting();
    const client = await signInCustomer(test.app, customer);
    await client.post(`/api/me/orders/${order.id}/quote/approve`).send(approval).expect(204);
    expect(await stored(order.id)).toMatchObject({ quoteApprovedBy: 'Marina' });
  });

  it('refuses another customer order', async () => {
    const mine = await waiting();
    const other = await waiting();
    const client = await signInCustomer(test.app, mine.customer);
    await client.post(`/api/me/orders/${other.order.id}/quote/approve`).send(approval).expect(404);
    expect(await stored(other.order.id)).toMatchObject({ quoteApprovedAt: null });
  });

  it.each(['open', 'inProgress', 'finished'] as const)('refuses an order %s', async (status) => {
    const { order } = await waiting({ status });
    const response = await byLink(order.token).expect(409);
    expect(response.body).toEqual({ error: notWaiting });
  });

  it('refuses an empty quote', async () => {
    const { order } = await waiting({}, false);
    const response = await byLink(order.token).expect(409);
    expect(response.body).toEqual({ error: 'O orçamento está vazio.' });
  });

  it('refuses a second approval', async () => {
    const { order } = await waiting();
    await byLink(order.token).expect(204);
    const response = await byLink(order.token, { name: 'Outra', revision: 0 }).expect(409);
    expect(response.body).toEqual({ error: 'O orçamento já foi aprovado.' });
    expect(await stored(order.id)).toMatchObject({ quoteApprovedBy: 'Marina' });
  });

  it('refuses an old revision', async () => {
    const { order } = await waiting({ quoteRevision: 2 });
    const response = await byLink(order.token).expect(409);
    expect(response.body).toEqual({ error: stale });
  });

  it.each([{ name: ' ' }, { name: 'M' }, { name: 'x'.repeat(81) }, { revision: 'abc' }])(
    'refuses %j',
    async (change) => {
      const { order } = await waiting();
      await byLink(order.token, { ...approval, ...change }).expect(400);
      expect(await stored(order.id)).toMatchObject({ quoteApprovedAt: null });
    },
  );

  it('refuses a trashed order', async () => {
    const { order } = await waiting();
    await orders().softDelete(order.id);
    await byLink(order.token).expect(404);
  });

  it('keeps one approval out of two sent together', async () => {
    const { order } = await waiting();
    const responses = await Promise.all([byLink(order.token), byLink(order.token)]);
    expect(responses.map((response) => response.status).sort()).toEqual([204, 409]);
  });

  it('never approves a quote that gained an item meanwhile', async () => {
    const { order } = await waiting();
    const owner = await signInStaff(test.app, 'owner');
    const item = { description: 'Disco', kind: 'part', quantity: '1', unitPrice: '180' };
    const [approved, added] = await Promise.all([
      byLink(order.token),
      owner.post(`/api/orders/${order.id}/items`).send(item),
    ]);
    expect(added.status).toBe(201);
    expect([204, 409]).toContain(approved.status);
    expect(await stored(order.id)).toMatchObject({ quoteRevision: 1, quoteApprovedAt: null });
  });
});
