import { Vehicle } from '../src/modules/vehicles/vehicle.entity.js';
import { createTestApp, resetDatabase, signInStaff, type TestApp } from './support/app.js';
import { createCustomer, createOrder, createVehicle } from './support/factories.js';

describe('vehicles', () => {
  let test: TestApp;
  const civic = { plate: 'abc-1d23', brand: 'Honda', model: 'Civic', year: '2019' };

  beforeAll(async () => {
    test = await createTestApp();
  });
  beforeEach(() => resetDatabase(test.dataSource));
  afterAll(() => test.close());

  const owner = () => createCustomer(test.dataSource, { name: 'Marina' });

  it('creates a vehicle with a normalized plate', async () => {
    const customer = await owner();
    const client = await signInStaff(test.app, 'attendant');
    const response = await client
      .post('/api/vehicles')
      .send({ ...civic, customerId: customer.id })
      .expect(201);
    expect(response.body).toMatchObject({
      plate: 'ABC1D23',
      year: 2019,
      status: 'noOrders',
      owner: { id: customer.id, name: 'Marina', phone: customer.phone },
    });
  });

  it('refuses an unknown owner', async () => {
    const client = await signInStaff(test.app, 'owner');
    const response = await client
      .post('/api/vehicles')
      .send({ ...civic, customerId: '0b8f6a4e-3c2d-4f1a-9b7e-5d6c8a9f0e1b' })
      .expect(404);
    expect(response.body).toEqual({ error: 'Cliente não encontrado.' });
  });

  it('answers 409 to a repeated plate, also in parallel', async () => {
    const body = { ...civic, customerId: (await owner()).id };
    const client = await signInStaff(test.app, 'owner');
    const answers = await Promise.all([
      client.post('/api/vehicles').send(body),
      client.post('/api/vehicles').send(body),
    ]);
    expect(answers.map((answer) => answer.status).sort()).toEqual([201, 409]);
    expect(answers.find((answer) => answer.status === 409)!.body).toEqual({
      error: 'A placa ABC1D23 já está cadastrada.',
    });
  });

  it('keeps the owner and refuses a taken plate on update', async () => {
    const customer = await owner();
    const vehicle = await createVehicle(test.dataSource, customer);
    await createVehicle(test.dataSource, customer, { plate: 'ABC1D23' });
    const client = await signInStaff(test.app, 'owner');
    const url = `/api/vehicles/${vehicle.id}`;
    await client.patch(url).send(civic).expect(409);
    const other = await owner();
    await client
      .patch(url)
      .send({ ...civic, plate: 'DEF5678', customerId: other.id })
      .expect(200);
    const stored = await test.dataSource.getRepository(Vehicle).findOneByOrFail({ id: vehicle.id });
    expect(stored).toMatchObject({ plate: 'DEF5678', customerId: customer.id });
  });

  it('finds by plate or owner and computes the status', async () => {
    const customer = await owner();
    const busy = await createVehicle(test.dataSource, customer, { plate: 'ABC1D23' });
    const ready = await createVehicle(test.dataSource, customer, { plate: 'QRT4F08' });
    await createOrder(test.dataSource, busy);
    await createOrder(test.dataSource, ready, { status: 'finished', finishedAt: new Date() });
    await createVehicle(test.dataSource, await owner());
    const client = await signInStaff(test.app, 'mechanic');
    const found = await client.get('/api/vehicles?plate=abc-1d23').expect(200);
    expect(found.body).toMatchObject([{ id: busy.id, status: 'inService' }]);
    expect(found.text).not.toContain(customer.phone);
    const owned = await client.get(`/api/vehicles?customerId=${customer.id}`).expect(200);
    expect(owned.body).toMatchObject([{ status: 'inService' }, { status: 'ready' }]);
    const bad = await client.get('/api/vehicles?plate=xx').expect(400);
    expect(bad.body).toEqual({ error: 'Placa inválida. Use ABC1234 ou ABC1D23.' });
  });

  it.each(['abc', '0b8f6a4e-3c2d-4f1a-9b7e-5d6c8a9f0e1b'])('answers 404 to %s', async (id) => {
    const client = await signInStaff(test.app, 'owner');
    const response = await client.get(`/api/vehicles/${id}`).expect(404);
    expect(response.body).toHaveProperty('error');
    await client.patch(`/api/vehicles/${id}`).send(civic).expect(404);
  });

  it.each(['mechanic', 'finance'] as const)('refuses writes to %s', async (role) => {
    const client = await signInStaff(test.app, role);
    await client
      .post('/api/vehicles')
      .send({ ...civic, customerId: (await owner()).id })
      .expect(403);
  });
});
