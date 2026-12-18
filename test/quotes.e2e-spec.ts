import { ServiceOrder } from '../src/modules/orders/serviceOrder.entity.js';
import { QuoteItem } from '../src/modules/quotes/quoteItem.entity.js';
import { createTestApp, resetDatabase, signInStaff, type TestApp } from './support/app.js';
import { createCustomer, createOrder, createVehicle } from './support/factories.js';

describe('quotes', () => {
  let test: TestApp;
  const items = () => test.dataSource.getRepository(QuoteItem);
  const item = {
    description: 'Pastilha',
    kind: 'part',
    quantity: '2',
    unitPrice: '120,50',
    unitCost: '80',
  };

  beforeAll(async () => {
    test = await createTestApp();
  });
  beforeEach(() => resetDatabase(test.dataSource));
  afterAll(() => test.close());

  async function openOrder() {
    const vehicle = await createVehicle(test.dataSource, await createCustomer(test.dataSource));
    return createOrder(test.dataSource, vehicle);
  }

  it.each([
    ['owner', 8000],
    ['finance', 8000],
    ['attendant', 0],
  ] as const)('stores the cost sent by %s as %i', async (role, cost) => {
    const order = await openOrder();
    const client = await signInStaff(test.app, role);
    await client.post(`/api/orders/${order.id}/items`).send(item).expect(201);
    expect(await items().find()).toMatchObject([
      { quantity: 2, unitPriceCents: 12050, unitCostCents: cost },
    ]);
  });

  it('removes an item', async () => {
    const order = await openOrder();
    const client = await signInStaff(test.app, 'owner');
    const created = await client.post(`/api/orders/${order.id}/items`).send(item).expect(201);
    const { id } = created.body as { id: string };
    await client.delete(`/api/orders/${order.id}/items/${id}`).expect(204);
    const gone = await client.delete(`/api/orders/${order.id}/items/${id}`).expect(404);
    expect(gone.body).toEqual({ error: 'Item não encontrado.' });
  });

  it('does not reach an item of another order', async () => {
    const [first, second] = [await openOrder(), await openOrder()];
    const client = await signInStaff(test.app, 'owner');
    const created = await client.post(`/api/orders/${first.id}/items`).send(item).expect(201);
    const { id } = created.body as { id: string };
    await client.delete(`/api/orders/${second.id}/items/${id}`).expect(404);
    expect(await items().count()).toBe(1);
  });

  it('drops the approval and counts a revision when the items change', async () => {
    const order = await openOrder();
    const orders = test.dataSource.getRepository(ServiceOrder);
    const client = await signInStaff(test.app, 'owner');
    const approve = () =>
      orders.update(order.id, { quoteApprovedAt: new Date(), quoteApprovedBy: 'Marina' });
    const state = () => orders.findOneByOrFail({ id: order.id });
    const dropped = { quoteApprovedAt: null, quoteApprovedBy: null };

    await approve();
    const created = await client.post(`/api/orders/${order.id}/items`).send(item).expect(201);
    expect(await state()).toMatchObject({ quoteRevision: 1, ...dropped });

    await approve();
    const { id } = created.body as { id: string };
    await client.delete(`/api/orders/${order.id}/items/${id}`).expect(204);
    expect(await state()).toMatchObject({ quoteRevision: 2, ...dropped });

    const detail = await client.get(`/api/orders/${order.id}`).expect(200);
    expect(detail.body).toMatchObject({
      quote: { revision: 2, approvedAt: null, approvedBy: null },
    });
  });

  it('keeps a finished order read only', async () => {
    const order = await openOrder();
    const client = await signInStaff(test.app, 'owner');
    const created = await client.post(`/api/orders/${order.id}/items`).send(item).expect(201);
    const { id } = created.body as { id: string };
    await client
      .patch(`/api/orders/${order.id}/status`)
      .send({ from: 'open', to: 'finished' })
      .expect(204);
    await client.post(`/api/orders/${order.id}/items`).send(item).expect(409);
    await client.delete(`/api/orders/${order.id}/items/${id}`).expect(409);
  });

  it('never keeps an item refused while the order was being finished', async () => {
    const order = await openOrder();
    const client = await signInStaff(test.app, 'owner');
    const [added, finished] = await Promise.all([
      client.post(`/api/orders/${order.id}/items`).send(item),
      client.patch(`/api/orders/${order.id}/status`).send({ from: 'open', to: 'finished' }),
    ]);
    expect(finished.status).toBe(204);
    expect([201, 409]).toContain(added.status);
    expect(await items().count()).toBe(added.status === 201 ? 1 : 0);
  });

  it('refuses an item with an absurd price', async () => {
    const order = await openOrder();
    const client = await signInStaff(test.app, 'owner');
    const response = await client
      .post(`/api/orders/${order.id}/items`)
      .send({ ...item, unitPrice: '99999999999' })
      .expect(400);
    expect(response.body).toEqual({ error: 'Valor alto demais. Confira o preço.' });
  });

  it('refuses the quote to mechanics', async () => {
    const order = await openOrder();
    const client = await signInStaff(test.app, 'mechanic');
    await client.post(`/api/orders/${order.id}/items`).send(item).expect(403);
  });
});
