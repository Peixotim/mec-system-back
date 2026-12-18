import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { QuoteItem } from '../src/modules/quotes/quoteItem.entity.js';
import {
  createTestApp,
  resetDatabase,
  signInCustomer,
  signInStaff,
  type TestApp,
} from './support/app.js';
import { createCustomer, createOrder, createVehicle } from './support/factories.js';

describe('customer area and tracking', () => {
  let test: TestApp;
  const anonymous = () => request(test.app.getHttpServer());

  beforeAll(async () => {
    test = await createTestApp();
  });
  beforeEach(() => resetDatabase(test.dataSource));
  afterAll(() => test.close());

  async function customerWithOrder(name = 'Marina Souza', phone = '31988887777') {
    const customer = await createCustomer(test.dataSource, { name, phone });
    const vehicle = await createVehicle(test.dataSource, customer);
    const order = await createOrder(test.dataSource, vehicle);
    await test.dataSource.getRepository(QuoteItem).save({
      orderId: order.id,
      description: 'Pastilha',
      kind: 'part',
      quantity: 2,
      unitPriceCents: 12000,
      unitCostCents: 8000,
    });
    return { customer, vehicle, order };
  }

  it('shows a customer only their own cars and orders', async () => {
    const mine = await customerWithOrder();
    await customerWithOrder('Outra Pessoa', '31977776666');
    const client = await signInCustomer(test.app, mine.customer);
    const response = await client.get('/api/me/orders').expect(200);
    expect(response.body).toEqual({
      customer: { name: 'Marina Souza' },
      vehicles: [
        {
          plate: mine.vehicle.plate,
          brand: 'Honda',
          model: 'Civic',
          year: 2019,
          status: 'inService',
          orders: [
            {
              id: mine.order.id,
              number: mine.order.number,
              status: 'open',
              complaint: 'Barulho no freio',
              entryCount: 0,
              createdAt: mine.order.createdAt.toISOString(),
              totalCents: 24000,
            },
          ],
        },
      ],
    });
  });

  it('opens an own order without cost', async () => {
    const mine = await customerWithOrder();
    const client = await signInCustomer(test.app, mine.customer);
    const response = await client.get(`/api/me/orders/${mine.order.id}`).expect(200);
    expect(response.body).toMatchObject({ number: mine.order.number, totalCents: 24000 });
    expect(response.text).not.toMatch(/unitCostCents|costCents|marginCents|accessCode|token/);
  });

  it('answers 404 to another customer order', async () => {
    const mine = await customerWithOrder();
    const other = await customerWithOrder('Outra Pessoa', '31977776666');
    const client = await signInCustomer(test.app, mine.customer);
    const response = await client.get(`/api/me/orders/${other.order.id}`).expect(404);
    expect(response.body).toEqual({ error: 'Ordem de serviço não encontrada.' });
  });

  it('tracks by token without cost, surname, phone or access code', async () => {
    const { order } = await customerWithOrder();
    const response = await anonymous().get(`/api/track/${order.token}`).expect(200);
    expect(response.body).toMatchObject({
      number: order.number,
      totalCents: 24000,
      customerFirstName: 'Marina',
    });
    expect(response.text).not.toMatch(
      /unitCostCents|costCents|marginCents|accessCode|phone|Souza|31988887777/,
    );
  });

  it.each(['abc', randomUUID()])('answers 404 to token %s', async (token) => {
    const response = await anonymous().get(`/api/track/${token}`).expect(404);
    expect(response.body).toEqual({ error: 'Ordem de serviço não encontrada.' });
  });

  it('does not open an order by its id', async () => {
    const { order } = await customerWithOrder();
    await anonymous().get(`/api/track/${order.id}`).expect(404);
  });

  it('refuses staff on the customer routes and customers on the dashboard', async () => {
    const { customer } = await customerWithOrder();
    const owner = await signInStaff(test.app, 'owner');
    await owner.get('/api/me/orders').expect(403);
    const client = await signInCustomer(test.app, customer);
    await client.get('/api/dashboard').expect(403);
  });
});
