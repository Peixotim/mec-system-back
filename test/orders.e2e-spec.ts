import { Customer } from '../src/modules/customers/customer.entity.js';
import { ServiceOrder } from '../src/modules/orders/serviceOrder.entity.js';
import { QuoteItem } from '../src/modules/quotes/quoteItem.entity.js';
import { Vehicle } from '../src/modules/vehicles/vehicle.entity.js';
import { createTestApp, resetDatabase, signInStaff, type TestApp } from './support/app.js';
import { createCustomer, createOrder, createVehicle } from './support/factories.js';

describe('service orders', () => {
  let test: TestApp;
  const orders = () => test.dataSource.getRepository(ServiceOrder);
  const intake = {
    name: 'Ana Prado',
    phone: '31966665555',
    accessCode: '112233',
    plate: 'DEF5G67',
    brand: 'Fiat',
    model: 'Argo',
    year: '2021',
    complaint: 'Barulho no freio',
    mileageKm: '45.000',
  };

  beforeAll(async () => {
    test = await createTestApp();
  });
  beforeEach(() => resetDatabase(test.dataSource));
  afterAll(() => test.close());

  async function workshop() {
    const customer = await createCustomer(test.dataSource, { name: 'João Álvares' });
    const vehicle = await createVehicle(test.dataSource, customer, { plate: 'ABC1D23' });
    const order = await createOrder(test.dataSource, vehicle);
    await test.dataSource.getRepository(QuoteItem).save({
      orderId: order.id,
      description: 'Pastilha',
      kind: 'part' as const,
      quantity: 2,
      unitPriceCents: 9000,
      unitCostCents: 5111,
    });
    return { customer, vehicle, order };
  }

  it('searches by plate, model, owner and padded number', async () => {
    const { order } = await workshop();
    const other = await createVehicle(test.dataSource, await createCustomer(test.dataSource), {
      model: 'Gol',
    });
    await createOrder(test.dataSource, other);
    const client = await signInStaff(test.app, 'mechanic');
    for (const search of ['abc-1d', 'civic', 'joao', '0001']) {
      const response = await client.get(`/api/orders?search=${search}`).expect(200);
      expect(response.body).toMatchObject([{ id: order.id }]);
    }
  });

  it('lists the newest first with totals and without cost', async () => {
    const { vehicle, order, customer } = await workshop();
    const newer = await createOrder(test.dataSource, vehicle);
    const client = await signInStaff(test.app, 'owner');
    const response = await client.get('/api/orders').expect(200);
    expect(response.body).toMatchObject([
      { id: newer.id, totalCents: 0 },
      {
        id: order.id,
        totalCents: 18000,
        entryCount: 0,
        vehicle: { plate: 'ABC1D23' },
        owner: { id: customer.id, name: 'João Álvares' },
      },
    ]);
    expect(response.text).not.toMatch(/Cost|token|phone/);
  });

  it('filters by status and vehicle and refuses an unknown status', async () => {
    const { vehicle } = await workshop();
    await createOrder(test.dataSource, vehicle, { status: 'finished', finishedAt: new Date() });
    const client = await signInStaff(test.app, 'owner');
    const finished = await client.get(`/api/orders?status=finished&vehicleId=${vehicle.id}`);
    expect(finished.body).toMatchObject([{ status: 'finished' }]);
    const refused = await client.get('/api/orders?status=x').expect(400);
    expect(refused.body).toEqual({ error: 'Situação inválida.' });
  });

  it('opens an order for an existing vehicle with a random token', async () => {
    const { vehicle } = await workshop();
    const client = await signInStaff(test.app, 'attendant');
    const body = { vehicleId: vehicle.id, complaint: 'Revisão', mileageKm: '50000' };
    const created = await client.post('/api/orders').send(body).expect(201);
    const { id } = created.body as { id: string };
    const stored = await orders().findOneByOrFail({ id });
    expect(stored).toMatchObject({ status: 'open', number: 2, mileageKm: 50000, finishedAt: null });
    expect(stored.token).toMatch(/^[0-9a-f-]{36}$/);
    expect(stored.token).not.toBe(id);
  });

  it('refuses an unknown vehicle and a malformed one', async () => {
    const client = await signInStaff(test.app, 'owner');
    const body = { complaint: 'Revisão', mileageKm: '50000' };
    const unknown = await client
      .post('/api/orders')
      .send({ ...body, vehicleId: '0b8f6a4e-3c2d-4f1a-9b7e-5d6c8a9f0e1b' })
      .expect(404);
    expect(unknown.body).toEqual({ error: 'Veículo não encontrado.' });
    for (const vehicleId of ['abc', 5, null]) {
      await client
        .post('/api/orders')
        .send({ ...body, vehicleId })
        .expect(400);
    }
    await client.post('/api/orders').send([]).expect(400);
  });

  it('lets a mechanic open an order with a new customer and car', async () => {
    const client = await signInStaff(test.app, 'mechanic');
    await client.post('/api/orders').send(intake).expect(201);
    const [order] = await orders().find({ relations: { vehicle: { customer: true } } });
    expect(order.vehicle).toMatchObject({ plate: 'DEF5G67', year: 2021 });
    expect(order.vehicle.customer.phone).toBe('31966665555');
  });

  it('reuses the customer by phone without changing them', async () => {
    const existing = await createCustomer(test.dataSource, { phone: '31966665555', name: 'Ana' });
    const client = await signInStaff(test.app, 'owner');
    await client.post('/api/orders').send(intake).expect(201);
    const customers = await test.dataSource.getRepository(Customer).find();
    expect(customers).toMatchObject([{ id: existing.id, name: 'Ana' }]);
  });

  it('leaves nothing behind when the plate is taken', async () => {
    await workshop();
    const client = await signInStaff(test.app, 'owner');
    const response = await client
      .post('/api/orders')
      .send({ ...intake, plate: 'ABC1D23' })
      .expect(409);
    expect(response.body).toEqual({ error: 'A placa ABC1D23 já está cadastrada.' });
    expect(await test.dataSource.getRepository(Customer).count()).toBe(1);
    expect(await orders().count()).toBe(1);
  });

  describe('with a customer already registered', () => {
    const newCar = {
      plate: 'DEF5G67',
      brand: 'Fiat',
      model: 'Argo',
      year: '2021',
      complaint: 'Barulho no freio',
      mileageKm: '45.000',
    };
    const vehicles = () => test.dataSource.getRepository(Vehicle);

    it('opens an order with a new car for the customer', async () => {
      const customer = await createCustomer(test.dataSource, { name: 'Ana' });
      const client = await signInStaff(test.app, 'attendant');
      await client
        .post('/api/orders')
        .send({ ...newCar, customerId: customer.id })
        .expect(201);
      const [order] = await orders().find({ relations: { vehicle: true } });
      expect(order.vehicle).toMatchObject({
        customerId: customer.id,
        plate: 'DEF5G67',
        year: 2021,
      });
      expect(await test.dataSource.getRepository(Customer).count()).toBe(1);
    });

    it('refuses an unknown and a malformed customer', async () => {
      const client = await signInStaff(test.app, 'owner');
      const unknown = await client
        .post('/api/orders')
        .send({ ...newCar, customerId: '0b8f6a4e-3c2d-4f1a-9b7e-5d6c8a9f0e1b' })
        .expect(404);
      expect(unknown.body).toEqual({ error: 'Cliente não encontrado.' });
      for (const customerId of ['abc', 5, null]) {
        await client
          .post('/api/orders')
          .send({ ...newCar, customerId })
          .expect(400);
      }
      expect(await vehicles().count()).toBe(0);
      expect(await orders().count()).toBe(0);
    });

    it('leaves nothing behind when the plate is taken', async () => {
      await workshop();
      const customer = await createCustomer(test.dataSource, { name: 'Ana' });
      const client = await signInStaff(test.app, 'owner');
      const response = await client
        .post('/api/orders')
        .send({ ...newCar, plate: 'ABC1D23', customerId: customer.id })
        .expect(409);
      expect(response.body).toEqual({ error: 'A placa ABC1D23 já está cadastrada.' });
      expect(await vehicles().count()).toBe(1);
      expect(await orders().count()).toBe(1);
    });

    it('refuses a car with missing data', async () => {
      const customer = await createCustomer(test.dataSource, { name: 'Ana' });
      const client = await signInStaff(test.app, 'owner');
      const response = await client
        .post('/api/orders')
        .send({ ...newCar, brand: '', customerId: customer.id })
        .expect(400);
      expect(response.body).toEqual({ error: 'Informe a marca.' });
      expect(await vehicles().count()).toBe(0);
    });

    it('prefers the vehicle when the body names both', async () => {
      const { vehicle } = await workshop();
      const other = await createCustomer(test.dataSource, { name: 'Ana' });
      const client = await signInStaff(test.app, 'owner');
      await client
        .post('/api/orders')
        .send({
          vehicleId: vehicle.id,
          customerId: other.id,
          complaint: 'Revisão',
          mileageKm: '50000',
        })
        .expect(201);
      expect(await vehicles().count()).toBe(1);
      expect(await orders().count({ where: { vehicleId: vehicle.id } })).toBe(2);
    });

    it('keeps one of two orders opened at once with the same new plate', async () => {
      const first = await createCustomer(test.dataSource, { name: 'Ana' });
      const second = await createCustomer(test.dataSource, { name: 'Bia' });
      const client = await signInStaff(test.app, 'owner');
      const answers = await Promise.all(
        [first, second].map((customer) =>
          client.post('/api/orders').send({ ...newCar, customerId: customer.id }),
        ),
      );
      expect(answers.map((answer) => answer.status).sort()).toEqual([201, 409]);
      expect(await vehicles().count()).toBe(1);
      expect(await orders().count()).toBe(1);
    });
  });

  it('refuses an incomplete intake', async () => {
    const client = await signInStaff(test.app, 'owner');
    const response = await client
      .post('/api/orders')
      .send({ ...intake, name: '' })
      .expect(400);
    expect(response.body).toEqual({ error: 'Informe o nome.' });
    expect(await test.dataSource.getRepository(Vehicle).count()).toBe(0);
  });

  it('stamps and clears finishedAt', async () => {
    const { order } = await workshop();
    const client = await signInStaff(test.app, 'attendant');
    const url = `/api/orders/${order.id}/status`;
    await client.patch(url).send({ from: 'open', to: 'finished' }).expect(204);
    expect((await orders().findOneByOrFail({ id: order.id })).finishedAt).toBeInstanceOf(Date);
    await client.patch(url).send({ from: 'finished', to: 'inProgress' }).expect(204);
    expect((await orders().findOneByOrFail({ id: order.id })).finishedAt).toBeNull();
  });

  it('ignores a repeated change and refuses a stale one', async () => {
    const { order } = await workshop();
    const client = await signInStaff(test.app, 'owner');
    const url = `/api/orders/${order.id}/status`;
    await client.patch(url).send({ from: 'open', to: 'inProgress' }).expect(204);
    await client.patch(url).send({ from: 'open', to: 'inProgress' }).expect(204);
    const stale = await client.patch(url).send({ from: 'open', to: 'finished' }).expect(409);
    expect(stale.body).toEqual({ error: 'A ordem mudou em outra tela. Recarregue a página.' });
  });

  it('accepts only one of two opposite changes made at once', async () => {
    const { order } = await workshop();
    const client = await signInStaff(test.app, 'owner');
    const url = `/api/orders/${order.id}/status`;
    const answers = await Promise.all([
      client.patch(url).send({ from: 'open', to: 'inProgress' }),
      client.patch(url).send({ from: 'open', to: 'finished' }),
    ]);
    expect(answers.map((answer) => answer.status).sort()).toEqual([204, 409]);
  });

  it.each(['mechanic', 'attendant'] as const)('sends no cost to %s', async (role) => {
    const { order } = await workshop();
    const client = await signInStaff(test.app, role);
    const response = await client.get(`/api/orders/${order.id}`).expect(200);
    expect(response.body).toMatchObject({
      token: order.token,
      mileageKm: 45000,
      items: [{ description: 'Pastilha', quantity: 2, unitPriceCents: 9000 }],
      totals: { priceCents: 18000 },
    });
    expect(response.text).not.toMatch(/unitCostCents|costCents|marginCents|5111|accessCode/);
  });

  it.each(['owner', 'finance'] as const)('sends cost and margin to %s', async (role) => {
    const { order } = await workshop();
    const client = await signInStaff(test.app, role);
    const response = await client.get(`/api/orders/${order.id}`).expect(200);
    expect(response.body).toMatchObject({
      items: [{ unitCostCents: 5111 }],
      totals: { priceCents: 18000, costCents: 10222, marginCents: 7778 },
    });
  });

  it('shows the orders of a vehicle on its detail', async () => {
    const { vehicle, order } = await workshop();
    const client = await signInStaff(test.app, 'mechanic');
    const response = await client.get(`/api/vehicles/${vehicle.id}`).expect(200);
    expect(response.body).toMatchObject({ orders: [{ id: order.id, totalCents: 18000 }] });
    expect(response.text).not.toContain('Cost');
  });

  it('refuses opening and status changes to finance', async () => {
    const { order } = await workshop();
    const client = await signInStaff(test.app, 'finance');
    await client.post('/api/orders').send(intake).expect(403);
    await client
      .patch(`/api/orders/${order.id}/status`)
      .send({ from: 'open', to: 'finished' })
      .expect(403);
  });
});
