import request from 'supertest';
import {
  createClient,
  createTestApp,
  resetDatabase,
  signInCustomer,
  signInStaff,
  type TestApp,
} from './support/app.js';
import { createCustomer } from './support/factories.js';

describe('access control', () => {
  let test: TestApp;

  beforeAll(async () => {
    test = await createTestApp();
  });
  beforeEach(() => resetDatabase(test.dataSource));
  afterAll(() => test.close());

  it('answers 401 without a session and 403 to a customer on a staff route', async () => {
    const anonymous = await createClient(test.app).get('/api/staff').expect(401);
    expect(anonymous.body).toEqual({ error: 'Entre para continuar.' });
    const customer = await signInCustomer(test.app, await createCustomer(test.dataSource));
    const refused = await customer.get('/api/staff').expect(403);
    expect(refused.body).toEqual({ error: 'Seu acesso não permite esta ação.' });
  });

  it.each(['mechanic', 'attendant', 'finance'] as const)(
    'refuses team management to %s',
    async (role) => {
      const client = await signInStaff(test.app, role);
      const body = { name: 'Novo', username: 'novo', role: 'owner', password: 'senha123' };
      await client.get('/api/staff').expect(403);
      await client.post('/api/staff').send(body).expect(403);
      await client.patch(`/api/staff/${client.id}`).send(body).expect(403);
      await client.delete(`/api/staff/${client.id}`).expect(403);
    },
  );

  it.each([undefined, 'https://mal.test', 'http://localhost:3000.mal.test', 'null'])(
    'refuses a change from the origin %s',
    async (value) => {
      const call = request(test.app.getHttpServer()).post('/api/auth/logout');
      const response = await (value ? call.set('Origin', value) : call).expect(403);
      expect(response.body).toEqual({ error: 'Origem não permitida.' });
    },
  );

  it('lets reads through without an origin', async () => {
    await request(test.app.getHttpServer()).get('/api/health').expect(200);
  });

  it('applies a role change on the very next request', async () => {
    const owner = await signInStaff(test.app, 'owner');
    const attendant = await signInStaff(test.app, 'attendant');
    await attendant.get('/api/staff').expect(403);
    const change = { name: 'Bia', username: 'bia', role: 'owner' };
    await owner.patch(`/api/staff/${attendant.id}`).send(change).expect(200);
    await attendant.get('/api/staff').expect(200);
  });

  it.each(['[1]', '"text"', 'null'])('answers the body %s in Portuguese', async (body) => {
    const response = await createClient(test.app)
      .post('/api/auth/staff/login')
      .set('Content-Type', 'application/json')
      .send(body)
      .expect(400);
    expect(response.body).toEqual({ error: 'Pedido inválido.' });
  });
});
