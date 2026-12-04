import { ServiceEntry } from '../src/modules/orders/serviceEntry.entity.js';
import { createTestApp, resetDatabase, signInStaff, type TestApp } from './support/app.js';
import { createCustomer, createOrder, createVehicle } from './support/factories.js';

describe('service entries', () => {
  let test: TestApp;
  const entries = () => test.dataSource.getRepository(ServiceEntry);
  const entry = { title: 'Troca de pastilhas', description: 'Dianteiras' };

  beforeAll(async () => {
    test = await createTestApp();
  });
  beforeEach(() => resetDatabase(test.dataSource));
  afterAll(() => test.close());

  async function openOrder() {
    const vehicle = await createVehicle(test.dataSource, await createCustomer(test.dataSource));
    return createOrder(test.dataSource, vehicle);
  }

  it('registers and removes a service', async () => {
    const order = await openOrder();
    const client = await signInStaff(test.app, 'mechanic');
    const created = await client.post(`/api/orders/${order.id}/entries`).send(entry).expect(201);
    const { id } = created.body as { id: string };
    const detail = await client.get(`/api/orders/${order.id}`).expect(200);
    expect(detail.body).toMatchObject({ entryCount: 1, entries: [{ id, ...entry, photos: [] }] });
    await client.delete(`/api/orders/${order.id}/entries/${id}`).expect(204);
    expect(await entries().count()).toBe(0);
  });

  it('refuses a service without a title', async () => {
    const order = await openOrder();
    const client = await signInStaff(test.app, 'owner');
    const response = await client
      .post(`/api/orders/${order.id}/entries`)
      .send({ title: ' ' })
      .expect(400);
    expect(response.body).toEqual({ error: 'Informe o serviço feito.' });
  });

  it('does not reach a service of another order', async () => {
    const [first, second] = [await openOrder(), await openOrder()];
    const saved = await entries().save({ orderId: first.id, ...entry });
    const client = await signInStaff(test.app, 'owner');
    const response = await client
      .delete(`/api/orders/${second.id}/entries/${saved.id}`)
      .expect(404);
    expect(response.body).toEqual({ error: 'Serviço não encontrado.' });
    expect(await entries().count()).toBe(1);
  });

  it('keeps a finished order read only, until reopened', async () => {
    const order = await openOrder();
    const saved = await entries().save({ orderId: order.id, ...entry });
    const client = await signInStaff(test.app, 'owner');
    const status = `/api/orders/${order.id}/status`;
    await client.patch(status).send({ from: 'open', to: 'finished' }).expect(204);
    const refused = await client.post(`/api/orders/${order.id}/entries`).send(entry).expect(409);
    expect(refused.body).toEqual({ error: 'Ordem concluída. Reabra para alterar.' });
    await client.delete(`/api/orders/${order.id}/entries/${saved.id}`).expect(409);
    await client.patch(status).send({ from: 'finished', to: 'inProgress' }).expect(204);
    await client.post(`/api/orders/${order.id}/entries`).send(entry).expect(201);
  });

  it('answers 404 to an unknown order', async () => {
    const client = await signInStaff(test.app, 'owner');
    const url = '/api/orders/0b8f6a4e-3c2d-4f1a-9b7e-5d6c8a9f0e1b/entries';
    const response = await client.post(url).send(entry).expect(404);
    expect(response.body).toEqual({ error: 'Ordem de serviço não encontrada.' });
  });

  it.each(['attendant', 'finance'] as const)('refuses services to %s', async (role) => {
    const order = await openOrder();
    const client = await signInStaff(test.app, role);
    await client.post(`/api/orders/${order.id}/entries`).send(entry).expect(403);
  });
});
