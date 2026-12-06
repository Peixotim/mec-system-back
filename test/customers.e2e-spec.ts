import { Customer } from '../src/modules/customers/customer.entity.js';
import {
  createClient,
  createTestApp,
  resetDatabase,
  signInCustomer,
  signInStaff,
  type TestApp,
} from './support/app.js';
import { createCustomer, createVehicle, testCipher } from './support/factories.js';

describe('customers', () => {
  let test: TestApp;
  const repository = () => test.dataSource.getRepository(Customer);
  const cipherOf = async (id: string) =>
    (await repository().findOne({ where: { id }, select: { id: true, accessCodeCipher: true } }))!
      .accessCodeCipher;
  const ana = { name: 'Ana Prado', phone: '(31) 96666-5555', accessCode: '112233' };
  const idOf = (response: { body: unknown }) => (response.body as { id: string }).id;

  beforeAll(async () => {
    test = await createTestApp();
  });
  beforeEach(() => resetDatabase(test.dataSource));
  afterAll(() => test.close());

  it('searches by name without accents, phone or plate', async () => {
    const joao = await createCustomer(test.dataSource, {
      name: 'João Álvares',
      phone: '31911112222',
    });
    await createVehicle(test.dataSource, joao, { plate: 'ABC1D23' });
    await createVehicle(test.dataSource, joao, { plate: 'XYZ9A88' });
    await createCustomer(test.dataSource, { name: 'Bruna', phone: '31933334444' });
    const client = await signInStaff(test.app, 'finance');
    for (const search of ['joao alv', '1111-2222', 'abc-1d23']) {
      const response = await client.get(`/api/customers?search=${encodeURIComponent(search)}`);
      expect(response.body).toMatchObject([
        { name: 'João Álvares', plates: ['ABC1D23', 'XYZ9A88'] },
      ]);
    }
    const none = await client.get(`/api/customers?search=${encodeURIComponent("%' OR 1=1 --")}`);
    expect(none.body).toEqual([]);
  });

  it('shows the cars of each customer with what tells them apart', async () => {
    const joao = await createCustomer(test.dataSource, { name: 'João Álvares' });
    const civic = await createVehicle(test.dataSource, joao, {
      plate: 'ABC1D23',
      brand: 'Honda',
      model: 'Civic',
      year: 2019,
    });
    await createCustomer(test.dataSource, { name: 'Bruna' });
    const client = await signInStaff(test.app, 'mechanic');
    const response = await client.get('/api/customers').expect(200);
    const [bruna, found] = response.body as { vehicles: unknown[] }[];
    expect(bruna).toMatchObject({ name: 'Bruna', vehicles: [] });
    expect(found).toMatchObject({ name: 'João Álvares', plates: ['ABC1D23'] });
    expect(found.vehicles).toEqual([
      { id: civic.id, plate: 'ABC1D23', brand: 'Honda', model: 'Civic', year: 2019 },
    ]);
  });

  it('lists by name in Portuguese order, without access codes', async () => {
    for (const name of ['Zeca', 'Álvaro', 'Bruna']) await createCustomer(test.dataSource, { name });
    const response = await (await signInStaff(test.app, 'owner')).get('/api/customers').expect(200);
    expect((response.body as { name: string }[]).map((item) => item.name)).toEqual([
      'Álvaro',
      'Bruna',
      'Zeca',
    ]);
    expect(response.text).not.toMatch(/accessCode|246810/);
  });

  it('stores the access code encrypted', async () => {
    const client = await signInStaff(test.app, 'attendant');
    const created = await client.post('/api/customers').send(ana).expect(201);
    expect(created.body).toMatchObject({
      phone: '31966665555',
      accessCode: '112233',
      vehicles: [],
    });
    const stored = await cipherOf(idOf(created));
    expect(stored).not.toContain('112233');
    expect(testCipher.decrypt(stored)).toBe('112233');
  });

  it.each([
    ['owner', true],
    ['attendant', true],
    ['mechanic', true],
    ['finance', false],
  ] as const)('shows the access code to %s: %s', async (role, shown) => {
    const customer = await createCustomer(test.dataSource);
    const client = await signInStaff(test.app, role);
    const response = await client.get(`/api/customers/${customer.id}`).expect(200);
    expect('accessCode' in (response.body as object)).toBe(shown);
    expect(response.text).not.toContain('accessCodeCipher');
  });

  it('draws a code when blank and keeps it when absent on update', async () => {
    const client = await signInStaff(test.app, 'owner');
    const created = await client
      .post('/api/customers')
      .send({ ...ana, accessCode: '' })
      .expect(201);
    expect(created.body).toHaveProperty('accessCode', expect.stringMatching(/^\d{6}$/));
    const url = `/api/customers/${idOf(created)}`;
    const before = (created.body as { accessCode: string }).accessCode;
    const kept = await client.patch(url).send({ name: 'Ana', phone: ana.phone }).expect(200);
    expect(kept.body).toMatchObject({ name: 'Ana', accessCode: before });
    await client
      .patch(url)
      .send({ ...ana, accessCode: '999000' })
      .expect(200);
    expect(testCipher.decrypt(await cipherOf(idOf(created)))).toBe('999000');
  });

  it.each([
    ['the code', { accessCode: '999000' }, 401],
    ['the phone', { phone: '31900001111' }, 401],
    ['only the name', { name: 'Outro nome' }, 200],
  ])('keeps or revokes the customer sessions when %s changes', async (_, change, expected) => {
    const customer = await createCustomer(test.dataSource);
    const visitor = await signInCustomer(test.app, customer);
    const owner = await signInStaff(test.app, 'owner');
    const body = { name: customer.name, phone: customer.phone, accessCode: '246810', ...change };
    await owner.patch(`/api/customers/${customer.id}`).send(body).expect(200);
    await visitor.get('/api/auth/me').expect(expected);
  });

  it('answers 409 to a repeated phone, also in parallel', async () => {
    const client = await signInStaff(test.app, 'owner');
    const answers = await Promise.all([
      client.post('/api/customers').send(ana),
      client.post('/api/customers').send(ana),
    ]);
    expect(answers.map((answer) => answer.status).sort()).toEqual([201, 409]);
    expect(answers.find((answer) => answer.status === 409)!.body).toEqual({
      error: 'Já existe um cliente com este celular.',
    });
    const other = await createCustomer(test.dataSource);
    await client.patch(`/api/customers/${other.id}`).send(ana).expect(409);
  });

  it.each(['abc', '0b8f6a4e-3c2d-4f1a-9b7e-5d6c8a9f0e1b'])('answers 404 to %s', async (id) => {
    const client = await signInStaff(test.app, 'owner');
    await client.get(`/api/customers/${id}`).expect(404);
    await client.patch(`/api/customers/${id}`).send(ana).expect(404);
  });

  it.each([
    [{ ...ana, name: 5 }, 'Informe o nome.'],
    [{ ...ana, name: 'a\u0000b' }, 'Texto inválido.'],
    [{ name: 'Ana' }, 'Informe o celular com DDD.'],
  ])('answers 400 to %j', async (body, message) => {
    const client = await signInStaff(test.app, 'owner');
    const response = await client.post('/api/customers').send(body).expect(400);
    expect(response.body).toEqual({ error: message });
  });

  it.each(['search=a&search=b', 'search[x]=1&search=2', `search=${'a'.repeat(101)}`])(
    'never fails on the query %s',
    async (query) => {
      const client = await signInStaff(test.app, 'owner');
      expect((await client.get(`/api/customers?${query}`)).status).toBeLessThan(500);
    },
  );

  it.each(['mechanic', 'finance'] as const)('refuses writes to %s', async (role) => {
    const client = await signInStaff(test.app, role);
    await client.post('/api/customers').send(ana).expect(403);
    expect(await repository().count()).toBe(0);
    await createClient(test.app).post('/api/customers').send(ana).expect(401);
  });
});
