import request from 'supertest';
import { Inspection } from '../src/modules/inspections/inspection.entity.js';
import { InspectionDamage } from '../src/modules/inspections/inspectionDamage.entity.js';
import { InspectionPhoto } from '../src/modules/inspections/inspectionPhoto.entity.js';
import { ServiceEntry } from '../src/modules/orders/serviceEntry.entity.js';
import { Photo } from '../src/modules/photos/photo.entity.js';
import { ServiceOrder } from '../src/modules/orders/serviceOrder.entity.js';
import { QuoteItem } from '../src/modules/quotes/quoteItem.entity.js';
import {
  createTestApp,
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
  belongings: '',
  notes: '',
};

const handover = { fuelLevel: 'quarter', items, mileageKm: '45120', notes: '' };

describe('order trash', () => {
  let test: TestApp;
  const anonymous = () => request(test.app.getHttpServer());
  const orders = () => test.dataSource.getRepository(ServiceOrder);

  beforeAll(async () => {
    test = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(test.dataSource);
    test.storage.clear();
  });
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

  const trash = (client: Client, id: string) => client.delete(`/api/orders/${id}`);

  // A service photo, a checklist with a photo, and the arrival signature, all kept in the storage.
  async function attachFiles(owner: Client, orderId: string) {
    const base = `/api/orders/${orderId}`;
    const entry = await test.dataSource
      .getRepository(ServiceEntry)
      .save({ orderId, title: 'Troca de pastilhas', description: '' });
    const photo = await owner
      .post(`${base}/entries/${entry.id}/photos`)
      .field('kind', 'before')
      .attach('photo', png, 'photo.png')
      .expect(201);
    await owner.put(`${base}/inspection`).send(checklist).expect(200);
    await owner
      .post(`${base}/inspection/photos`)
      .field('view', 'front')
      .attach('photo', jpg, 'front.jpg')
      .expect(201);
    const damage = await owner
      .post(`${base}/inspection/damages`)
      .send({ part: 'frontBumper', kind: 'scratch', note: 'Canto direito' })
      .expect(201);
    await owner
      .post(`${base}/inspection/photos`)
      .field('view', 'damage')
      .field('damageId', (damage.body as { id: string }).id)
      .attach('photo', jpg, 'damage.jpg')
      .expect(201);
    const read = await owner.get(`${base}/inspection`).expect(200);
    const inspection = (read.body as { inspection: { revision: number; photos: { id: string }[] } })
      .inspection;
    await owner
      .post(`${base}/inspection/signature`)
      .field('name', 'João Álvares')
      .field('revision', String(inspection.revision))
      .attach('signature', png, 'signature.png')
      .expect(204);
    return {
      photoUrl: `${base}/photos/${(photo.body as { id: string }).id}`,
      inspectionPhotoUrl: `${base}/inspection/photos/${inspection.photos[0].id}`,
    };
  }

  describe('sending an order to the trash', () => {
    it('hides it from every list', async () => {
      const { customer, vehicle, order } = await workshop();
      const owner = await signInStaff(test.app, 'owner');
      await trash(owner, order.id).expect(204);

      expect((await owner.get('/api/orders').expect(200)).body).toEqual([]);
      expect((await owner.get('/api/orders?search=abc1d23').expect(200)).body).toEqual([]);
      expect((await owner.get(`/api/vehicles/${vehicle.id}`).expect(200)).body).toMatchObject({
        orders: [],
      });
      expect((await owner.get(`/api/customers/${customer.id}`).expect(200)).body).toMatchObject({
        vehicles: [{ id: vehicle.id, status: 'noOrders' }],
      });
      expect((await owner.get('/api/vehicles?plate=ABC1D23').expect(200)).body).toMatchObject([
        { id: vehicle.id, status: 'noOrders' },
      ]);
      const kept = await orders().findOne({ where: { id: order.id }, withDeleted: true });
      expect(kept?.deletedAt).toBeInstanceOf(Date);
    });

    it('answers 404 to every way of reading or changing it', async () => {
      const { order } = await workshop();
      const owner = await signInStaff(test.app, 'owner');
      await trash(owner, order.id).expect(204);
      const base = `/api/orders/${order.id}`;

      await owner.get(base).expect(404);
      await owner.patch(`${base}/status`).send({ from: 'open', to: 'inProgress' }).expect(404);
      await owner.post(`${base}/entries`).send({ title: 'Troca de pastilhas' }).expect(404);
      await owner
        .post(`${base}/items`)
        .send({ description: 'Disco', kind: 'part', quantity: '1', unitPrice: '10,00' })
        .expect(404);
      await owner.put(`${base}/inspection`).send(checklist).expect(404);
      await owner.get(`${base}/inspection`).expect(404);
      await trash(owner, order.id).expect(404);
      const kept = await orders().findOne({ where: { id: order.id }, withDeleted: true });
      expect(kept?.status).toBe('open');
    });

    it('does not serve its photos, inspection or signature', async () => {
      const { order } = await workshop();
      const owner = await signInStaff(test.app, 'owner');
      const base = `/api/orders/${order.id}`;
      const { photoUrl, inspectionPhotoUrl } = await attachFiles(owner, order.id);
      for (const url of [photoUrl, inspectionPhotoUrl, `${base}/inspection/signature`]) {
        await owner.get(url).expect(200);
      }

      await trash(owner, order.id).expect(204);

      for (const url of [
        photoUrl,
        inspectionPhotoUrl,
        `${base}/inspection/signature`,
        `${base}/inspection/delivery/signature`,
      ]) {
        await owner.get(url).expect(404);
      }
    });

    it('closes the tracking page and the customer area', async () => {
      const { customer, order } = await workshop();
      const owner = await signInStaff(test.app, 'owner');
      const client = await signInCustomer(test.app, customer);
      await anonymous().get(`/api/track/${order.token}`).expect(200);
      await client.get(`/api/me/orders/${order.id}`).expect(200);

      await trash(owner, order.id).expect(204);

      await anonymous().get(`/api/track/${order.token}`).expect(404);
      await client.get(`/api/me/orders/${order.id}`).expect(404);
      const overview = await client.get('/api/me/orders').expect(200);
      expect(overview.body).toMatchObject({ vehicles: [{ orders: [], status: 'noOrders' }] });
    });

    it('takes a finished order out of the revenue', async () => {
      const { vehicle } = await workshop();
      const finished = await createOrder(test.dataSource, vehicle, {
        status: 'finished',
        finishedAt: new Date(),
      });
      await test.dataSource.getRepository(QuoteItem).save({
        orderId: finished.id,
        description: 'Revisão',
        kind: 'labor' as const,
        quantity: 1,
        unitPriceCents: 1000,
        unitCostCents: 400,
      });
      const owner = await signInStaff(test.app, 'owner');
      expect((await owner.get('/api/dashboard').expect(200)).body).toMatchObject({
        month: { finished: 1, revenueCents: 1000 },
        recentTotalsCents: [1000],
      });

      await trash(owner, finished.id).expect(204);

      expect((await owner.get('/api/dashboard').expect(200)).body).toMatchObject({
        month: { finished: 0, revenueCents: 0 },
        recentTotalsCents: [],
      });
    });

    it.each(['mechanic', 'attendant', 'finance'] as const)('is refused to the %s', async (role) => {
      const { order } = await workshop();
      const client = await signInStaff(test.app, role);
      await trash(client, order.id).expect(403);
      const owner = await signInStaff(test.app, 'owner');
      expect((await owner.get('/api/orders').expect(200)).body).toHaveLength(1);
    });
  });

  describe('restoring an order', () => {
    const restore = (client: Client, id: string) => client.post(`/api/orders/trash/${id}/restore`);

    it('brings it back exactly as it was', async () => {
      const { order } = await workshop();
      const owner = await signInStaff(test.app, 'owner');
      const base = `/api/orders/${order.id}`;
      await test.dataSource
        .getRepository(ServiceEntry)
        .save({ orderId: order.id, title: 'Troca de pastilhas', description: '' });
      await owner.put(`${base}/inspection`).send(checklist).expect(200);
      await orders().update(order.id, { status: 'finished', finishedAt: new Date() });
      const before = (await owner.get(base).expect(200)).body as object;
      await anonymous().get(`/api/track/${order.token}`).expect(200);
      await trash(owner, order.id).expect(204);

      await restore(owner, order.id).expect(204);

      expect((await owner.get(base).expect(200)).body).toEqual(before);
      expect((await owner.get('/api/orders').expect(200)).body).toHaveLength(1);
      expect((await owner.get('/api/dashboard').expect(200)).body).toMatchObject({
        month: { finished: 1, revenueCents: 18000 },
      });
      await anonymous().get(`/api/track/${order.token}`).expect(200);
      const kept = await orders().findOneByOrFail({ id: order.id });
      expect(kept.deletedAt).toBeNull();
    });

    it('refuses an order that is not in the trash', async () => {
      const { order } = await workshop();
      const owner = await signInStaff(test.app, 'owner');
      await restore(owner, order.id).expect(404);
      await restore(owner, '0b0ee4a8-8a6c-4d52-9d0e-6a5f2b1c9e11').expect(404);
    });

    it('keeps the number of the order', async () => {
      const { vehicle, order } = await workshop();
      const owner = await signInStaff(test.app, 'owner');
      await trash(owner, order.id).expect(204);
      const next = await createOrder(test.dataSource, vehicle);
      await restore(owner, order.id).expect(204);
      expect(next.number).toBeGreaterThan(order.number);
      const detail = await owner.get(`/api/orders/${order.id}`).expect(200);
      expect(detail.body).toMatchObject({ number: order.number });
    });

    it.each(['mechanic', 'attendant', 'finance'] as const)('is refused to the %s', async (role) => {
      const { order } = await workshop();
      const owner = await signInStaff(test.app, 'owner');
      await trash(owner, order.id).expect(204);
      const client = await signInStaff(test.app, role);
      await restore(client, order.id).expect(403);
      expect((await owner.get('/api/orders').expect(200)).body).toEqual([]);
    });
  });

  describe('erasing an order for good', () => {
    const erase = (client: Client, id: string) => client.delete(`/api/orders/trash/${id}`);

    // Adds the delivery to what attachFiles keeps, so the order holds every kind of file.
    async function completeOrder(owner: Client, orderId: string) {
      const base = `/api/orders/${orderId}`;
      await attachFiles(owner, orderId);
      await orders().update(orderId, { status: 'finished', finishedAt: new Date() });
      await owner.put(`${base}/inspection/delivery`).send(handover).expect(204);
      await owner
        .post(`${base}/inspection/delivery/signature`)
        .field('name', 'Marina Souza')
        .attach('signature', png, 'receiver.png')
        .expect(204);
    }

    it('erases the order with everything under it, and only its own files', async () => {
      const { vehicle, order } = await workshop();
      const owner = await signInStaff(test.app, 'owner');
      const other = await createOrder(test.dataSource, vehicle);
      await attachFiles(owner, other.id);
      const otherFiles = test.storage.keys();
      await completeOrder(owner, order.id);
      expect(test.storage.keys()).toHaveLength(otherFiles.length + 5);
      await trash(owner, order.id).expect(204);

      await erase(owner, order.id).expect(204);

      expect(test.storage.keys()).toEqual(otherFiles);
      expect(await orders().findOne({ where: { id: order.id }, withDeleted: true })).toBeNull();
      const db = test.dataSource;
      expect(await db.getRepository(ServiceEntry).count({ where: { orderId: order.id } })).toBe(0);
      expect(await db.getRepository(QuoteItem).count({ where: { orderId: order.id } })).toBe(0);
      expect(await db.getRepository(Inspection).count({ where: { orderId: order.id } })).toBe(0);
      expect(await db.getRepository(InspectionDamage).count()).toBe(1);
      expect(await db.getRepository(Photo).count()).toBe(1);
      expect(await db.getRepository(InspectionPhoto).count()).toBe(2);
      expect(await db.getRepository(Inspection).count()).toBe(1);
      expect((await owner.get('/api/orders').expect(200)).body).toHaveLength(1);
    });

    it('refuses an order that is not in the trash, and keeps everything', async () => {
      const { order } = await workshop();
      const owner = await signInStaff(test.app, 'owner');
      await attachFiles(owner, order.id);
      const files = test.storage.keys();

      await erase(owner, order.id).expect(404);
      await erase(owner, '0b0ee4a8-8a6c-4d52-9d0e-6a5f2b1c9e11').expect(404);

      expect(test.storage.keys()).toEqual(files);
      expect((await owner.get('/api/orders').expect(200)).body).toHaveLength(1);
    });

    it('keeps the order gone when the storage fails to delete the files', async () => {
      const { order } = await workshop();
      const owner = await signInStaff(test.app, 'owner');
      await attachFiles(owner, order.id);
      await trash(owner, order.id).expect(204);
      vi.spyOn(test.storage, 'remove').mockRejectedValue(new Error('storage down'));

      await erase(owner, order.id).expect(204);

      expect(await orders().findOne({ where: { id: order.id }, withDeleted: true })).toBeNull();
    });

    it.each(['mechanic', 'attendant', 'finance'] as const)('is refused to the %s', async (role) => {
      const { order } = await workshop();
      const owner = await signInStaff(test.app, 'owner');
      await trash(owner, order.id).expect(204);
      const client = await signInStaff(test.app, role);
      await erase(client, order.id).expect(403);
      expect((await owner.get('/api/orders/trash').expect(200)).body).toHaveLength(1);
    });
  });

  describe('listing the trash', () => {
    it('shows the trashed orders, newest removal first, without any cost', async () => {
      const { vehicle, order } = await workshop();
      const newer = await createOrder(test.dataSource, vehicle);
      await createOrder(test.dataSource, vehicle);
      const owner = await signInStaff(test.app, 'owner');
      await trash(owner, order.id).expect(204);
      await trash(owner, newer.id).expect(204);
      await orders().update(order.id, { deletedAt: new Date('2026-12-01T10:00:00Z') });
      await orders().update(newer.id, { deletedAt: new Date('2026-12-02T10:00:00Z') });

      const response = await owner.get('/api/orders/trash').expect(200);

      expect(response.body).toMatchObject([
        { id: newer.id, totalCents: 0, deletedAt: '2026-12-02T10:00:00.000Z' },
        {
          id: order.id,
          number: order.number,
          status: 'open',
          totalCents: 18000,
          vehicle: { plate: 'ABC1D23' },
          owner: { name: 'João Álvares' },
          deletedAt: '2026-12-01T10:00:00.000Z',
        },
      ]);
      expect(JSON.stringify(response.body)).not.toMatch(/cost/i);
    });

    it.each(['mechanic', 'attendant', 'finance'] as const)('is refused to the %s', async (role) => {
      const client = await signInStaff(test.app, role);
      await client.get('/api/orders/trash').expect(403);
    });
  });
});
