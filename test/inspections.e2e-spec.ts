import request, { type Response } from 'supertest';
import { ServiceOrder } from '../src/modules/orders/serviceOrder.entity.js';
import {
  createTestApp,
  origin,
  resetDatabase,
  signInCustomer,
  signInStaff,
  type Client,
  type TestApp,
} from './support/app.js';
import { createCustomer, createOrder, createVehicle } from './support/factories.js';

const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const jpg = Buffer.from([0xff, 0xd8, 0xff, 1, 2, 3]);

const items = {
  spareTire: 'present',
  jack: 'present',
  wheelWrench: 'present',
  warningTriangle: 'present',
  floorMats: 'missing',
  radio: 'present',
  antenna: 'present',
  hubcaps: 'present',
  documents: 'present',
  spareKey: 'missing',
};
const checklist = {
  fuelLevel: 'half',
  mileageKm: '45050',
  items,
  warningLights: ['engine'],
  belongings: 'Cadeirinha no banco de trás',
  notes: '',
};
const damage = { part: 'frontBumper', kind: 'scratch', note: 'Canto direito' };
const handover = { fuelLevel: 'quarter', items, mileageKm: '45120', notes: '' };

type Inspection = {
  revision: number;
  acceptance: null | { by: string };
  damages: { id: string; stage: string }[];
  photos: { id: string; url: string }[];
  delivery: null | { deliveredAt: string | null };
};

describe('vehicle inspection', () => {
  let test: TestApp;
  const anonymous = () => request(test.app.getHttpServer());

  beforeAll(async () => {
    test = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(test.dataSource);
    test.storage.clear();
  });
  afterAll(() => test.close());

  async function openOrder() {
    const customer = await createCustomer(test.dataSource);
    const order = await createOrder(
      test.dataSource,
      await createVehicle(test.dataSource, customer),
    );
    return { customer, order, url: `/api/orders/${order.id}/inspection` };
  }

  const finish = (id: string) =>
    test.dataSource
      .getRepository(ServiceOrder)
      .update(id, { status: 'finished', finishedAt: new Date() });

  const mileageOf = async (id: string) =>
    (await test.dataSource.getRepository(ServiceOrder).findOneByOrFail({ id })).mileageKm;

  it('records the arrival mileage on the order and asks to check out again', async () => {
    const { order, url } = await openOrder();
    const client = await signInStaff(test.app, 'owner');
    await client.put(url).send(checklist).expect(200);
    expect(await mileageOf(order.id)).toBe(45050);
    await finish(order.id);
    await client.put(`${url}/delivery`).send(handover).expect(204);
    await test.dataSource.getRepository(ServiceOrder).update(order.id, { status: 'open' });
    await client
      .put(url)
      .send({ ...checklist, mileageKm: '45200' })
      .expect(200);
    expect(await mileageOf(order.id)).toBe(45200);
    expect((await read(client, url)).delivery).toBeNull();
  });

  it('tells where each inspection stands in the order list and detail', async () => {
    const { order, url } = await openOrder();
    const client = await signInStaff(test.app, 'finance');
    const writer = await signInStaff(test.app, 'owner');
    const progress = async () => {
      const list = await client.get('/api/orders').expect(200);
      const detail = await client.get(`/api/orders/${order.id}`).expect(200);
      const [summary] = list.body as { inspection: unknown }[];
      expect((detail.body as { inspection: unknown }).inspection).toEqual(summary.inspection);
      return summary.inspection;
    };
    expect(await progress()).toBeNull();
    await writer.put(url).send(checklist).expect(200);
    await writer.post(`${url}/damages`).send(damage).expect(201);
    expect(await progress()).toEqual({ accepted: false, delivered: false, damages: 1, photos: 0 });
  });

  it('refuses a checklist without the mileage', async () => {
    const { url } = await openOrder();
    const client = await signInStaff(test.app, 'owner');
    const response = await client
      .put(url)
      .send({ ...checklist, mileageKm: '' })
      .expect(400);
    expect(response.body).toEqual({ error: 'Informe a quilometragem.' });
  });

  async function read(client: Client, url: string) {
    const response = await client.get(url).expect(200);
    return (response.body as { inspection: Inspection }).inspection;
  }

  const sign = (client: Client, url: string, revision: number, file = png) =>
    client
      .post(`${url}/signature`)
      .field('name', 'Marina Souza')
      .field('revision', String(revision))
      .attach('signature', file, 'signature.png');

  async function inspected() {
    const context = await openOrder();
    const staff = await signInStaff(test.app, 'attendant');
    await staff.put(context.url).send(checklist).expect(200);
    return { ...context, staff };
  }

  it('answers null before anything was recorded', async () => {
    const { url } = await openOrder();
    const staff = await signInStaff(test.app, 'finance');
    const response = await staff.get(url).expect(200);
    expect(response.body).toEqual({ inspection: null });
  });

  it('records the checklist and counts each change', async () => {
    const { url, staff } = await inspected();
    const again = await staff
      .put(url)
      .send({ ...checklist, fuelLevel: 'full' })
      .expect(200);
    expect(again.body).toEqual({ revision: 2 });
    expect(await read(staff, url)).toMatchObject({
      revision: 2,
      fuelLevel: 'full',
      items,
      warningLights: ['engine'],
      acceptance: null,
      damages: [],
      delivery: null,
    });
  });

  it.each([
    [{ ...checklist, items: { spareTire: 'present' } }, 'Responda todos os itens.'],
    [{ ...checklist, fuelLevel: 'almost' }, 'Marque o combustível.'],
    [{ ...checklist, warningLights: ['disco'] }, 'Luz do painel inválida.'],
  ])('refuses an incomplete checklist', async (body, error) => {
    const { url } = await openOrder();
    const staff = await signInStaff(test.app, 'owner');
    const response = await staff.put(url).send(body).expect(400);
    expect(response.body).toEqual({ error });
  });

  it('refuses writing to finance', async () => {
    const { url } = await openOrder();
    const staff = await signInStaff(test.app, 'finance');
    await staff.put(url).send(checklist).expect(403);
  });

  it('needs the checklist before damages and photos', async () => {
    const { url } = await openOrder();
    const staff = await signInStaff(test.app, 'owner');
    const response = await staff.post(`${url}/damages`).send(damage).expect(409);
    expect(response.body).toEqual({ error: 'Preencha a vistoria primeiro.' });
  });

  it('keeps damages and their photos, and deletes the files with the damage', async () => {
    const { url, staff } = await inspected();
    const created = await staff.post(`${url}/damages`).send(damage).expect(201);
    const { id } = created.body as { id: string };
    await staff
      .post(`${url}/photos`)
      .field('view', 'damage')
      .field('damageId', id)
      .attach('photo', jpg, 'a.jpg')
      .expect(201);
    await staff
      .post(`${url}/photos`)
      .field('view', 'front')
      .attach('photo', jpg, 'b.jpg')
      .expect(201);
    expect(await read(staff, url)).toMatchObject({
      revision: 4,
      damages: [{ id, ...damage, stage: 'intake' }],
    });
    await staff.delete(`${url}/damages/${id}`).expect(204);
    expect(test.storage.keys()).toHaveLength(1);
    const inspection = await read(staff, url);
    expect(inspection.photos).toHaveLength(1);
    await staff.delete(`${url}/photos/${inspection.photos[0].id}`).expect(204);
    expect(test.storage.keys()).toEqual([]);
  });

  it('does not attach a photo to a damage of another order', async () => {
    const first = await inspected();
    const second = await inspected();
    const created = await first.staff.post(`${first.url}/damages`).send(damage).expect(201);
    const { id } = created.body as { id: string };
    await second.staff
      .post(`${second.url}/photos`)
      .field('view', 'damage')
      .field('damageId', id)
      .attach('photo', jpg, 'a.jpg')
      .expect(404);
    await second.staff.delete(`${second.url}/damages/${id}`).expect(404);
    expect(test.storage.keys()).toEqual([]);
  });

  it('locks the intake once signed', async () => {
    const { url, staff } = await inspected();
    await sign(staff, url, 1).expect(204);
    expect(await read(staff, url)).toMatchObject({
      acceptance: { by: 'signature', name: 'Marina Souza' },
    });
    const refused = await staff.put(url).send(checklist).expect(409);
    expect(refused.body).toEqual({ error: 'O cliente já aceitou a vistoria. Ela não muda mais.' });
    await staff.post(`${url}/damages`).send(damage).expect(409);
    await sign(staff, url, 1).expect(409);
    expect(test.storage.keys()).toHaveLength(1);
    const image = await staff.get(`${url}/signature`).expect(200);
    expect(image.headers['content-type']).toBe('image/png');
  });

  it('refuses a signature over an older revision or that is not a PNG', async () => {
    const { url, staff } = await inspected();
    await staff.put(url).send(checklist).expect(200);
    const stale = await sign(staff, url, 1).expect(409);
    expect(stale.body).toEqual({ error: 'A vistoria mudou. Confira de novo antes de aceitar.' });
    const wrong = await sign(staff, url, 2, jpg).expect(400);
    expect(wrong.body).toEqual({ error: 'Assine no quadro antes de enviar.' });
    expect(test.storage.keys()).toEqual([]);
  });

  it('lets the owner customer confirm, and nobody else', async () => {
    const mine = await inspected();
    const other = await openOrder();
    const path = `/api/me/orders/${mine.order.id}/inspection`;
    const stranger = await signInCustomer(test.app, other.customer);
    await stranger.get(path).expect(404);
    await stranger.post(`${path}/confirm`).send({ name: 'Outro', revision: 1 }).expect(404);
    const owner = await signInCustomer(test.app, mine.customer);
    await owner.post(`${path}/confirm`).send({ name: 'Marina', revision: 1 }).expect(204);
    expect(await read(owner, path)).toMatchObject({ acceptance: { by: 'link' } });
  });

  it('shows and confirms by the tracking link without names', async () => {
    const { order, staff, url } = await inspected();
    await staff
      .post(`${url}/photos`)
      .field('view', 'front')
      .attach('photo', jpg, 'a.jpg')
      .expect(201);
    const path = `/api/track/${order.token}/inspection`;
    const shown = await anonymous().get(path).expect(200);
    const { photos } = (shown.body as { inspection: Inspection }).inspection;
    expect(photos[0].url).toBe(`${path}/photos/${photos[0].id}`);
    await anonymous().get(photos[0].url).expect(200);
    const confirm = (response: object) =>
      anonymous().post(`${path}/confirm`).set('Origin', origin).send(response);
    await confirm({ name: 'Marina Souza', revision: 1 }).expect(409);
    await confirm({ name: '', revision: 2 }).expect(400);
    await confirm({ name: 'Marina Souza', revision: 2 }).expect(204);
    const after: Response = await anonymous().get(path).expect(200);
    expect(after.text).not.toMatch(/Marina|signerName|receiverName/);
    await anonymous().post(`${path}/confirm`).send({ name: 'x y', revision: 2 }).expect(403);
  });

  it('checks the car out only after the order is finished, then locks it', async () => {
    const { order, url, staff } = await inspected();
    const early = await staff.put(`${url}/delivery`).send(handover).expect(409);
    expect(early.body).toEqual({ error: 'Conclua a ordem antes de entregar o carro.' });
    await finish(order.id);
    await staff.put(url).send(checklist).expect(409);
    const unsaved = await staff
      .post(`${url}/delivery/signature`)
      .field('name', 'Marina Souza')
      .attach('signature', png, 's.png')
      .expect(409);
    expect(unsaved.body).toEqual({ error: 'Salve a conferência de entrega primeiro.' });
    await staff.put(`${url}/delivery`).send(handover).expect(204);
    await staff.post(`${url}/damages`).send(damage).expect(201);
    await staff
      .post(`${url}/delivery/signature`)
      .field('name', 'Marina Souza')
      .attach('signature', png, 's.png')
      .expect(204);
    expect(await read(staff, url)).toMatchObject({
      damages: [{ stage: 'delivery' }],
      delivery: { fuelLevel: 'quarter', mileageKm: 45120, receiverName: 'Marina Souza' },
    });
    await staff.put(`${url}/delivery`).send(handover).expect(409);
    await staff.post(`${url}/damages`).send(damage).expect(409);
    expect(test.storage.keys()).toHaveLength(1);
  });

  it('refuses a delivery mileage lower than the arrival', async () => {
    const { order, url, staff } = await inspected();
    await finish(order.id);
    const response = await staff
      .put(`${url}/delivery`)
      .send({ ...handover, mileageKm: '10' })
      .expect(400);
    expect(response.body).toEqual({
      error: 'A quilometragem não pode ser menor que a da entrada.',
    });
  });
});
