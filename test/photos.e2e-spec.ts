import { Logger } from '@nestjs/common';
import request, { type Response } from 'supertest';
import { Photo } from '../src/modules/photos/photo.entity.js';
import { ServiceEntry } from '../src/modules/orders/serviceEntry.entity.js';
import { ServiceOrder } from '../src/modules/orders/serviceOrder.entity.js';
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

// Reads the body as bytes, whatever content type comes back.
const binary = (response: Response, done: (error: Error | null, body: Buffer) => void) => {
  const chunks: Buffer[] = [];
  response.on('data', (chunk: Buffer) => chunks.push(chunk));
  response.on('end', () => done(null, Buffer.concat(chunks)));
};

describe('photos', () => {
  let test: TestApp;
  const photos = () => test.dataSource.getRepository(Photo);
  const anonymous = () => request(test.app.getHttpServer());

  beforeAll(async () => {
    test = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(test.dataSource);
    test.storage.clear();
  });
  afterEach(() => vi.restoreAllMocks());
  afterAll(() => test.close());

  async function openEntry() {
    const customer = await createCustomer(test.dataSource);
    const order = await createOrder(
      test.dataSource,
      await createVehicle(test.dataSource, customer),
    );
    const entry = await test.dataSource
      .getRepository(ServiceEntry)
      .save({ orderId: order.id, title: 'Troca de pastilhas', description: '' });
    return { customer, order, entry, url: `/api/orders/${order.id}/entries/${entry.id}` };
  }

  const upload = (client: Client, entryUrl: string, content = png) =>
    client.post(`${entryUrl}/photos`).field('kind', 'before').attach('photo', content, 'photo.png');

  async function uploaded(client: Client, entryUrl: string) {
    const response = await upload(client, entryUrl).expect(201);
    return (response.body as { id: string }).id;
  }

  it('keeps the photo under a random name and lists it on the order', async () => {
    const { order, url } = await openEntry();
    const client = await signInStaff(test.app, 'mechanic');
    const id = await uploaded(client, url);
    expect(test.storage.keys()).toHaveLength(1);
    expect(test.storage.keys()[0]).toMatch(/^[0-9a-f-]{36}\.png$/);
    const detail = await client.get(`/api/orders/${order.id}`).expect(200);
    expect(detail.body).toMatchObject({
      entries: [{ photos: [{ id, kind: 'before', url: `/api/orders/${order.id}/photos/${id}` }] }],
    });
  });

  it('refuses a text file named .png, a missing file and a bad kind', async () => {
    const { url } = await openEntry();
    const client = await signInStaff(test.app, 'owner');
    const text = await upload(client, url, Buffer.from('not an image')).expect(400);
    expect(text.body).toEqual({ error: 'Envie uma foto em JPG, PNG ou WebP.' });
    const missing = await client.post(`${url}/photos`).field('kind', 'before').expect(400);
    expect(missing.body).toEqual({ error: 'Escolha uma foto.' });
    const kind = await client
      .post(`${url}/photos`)
      .field('kind', 'during')
      .attach('photo', png, 'photo.png')
      .expect(400);
    expect(kind.body).toEqual({ error: 'Escolha antes ou depois.' });
    expect(test.storage.keys()).toEqual([]);
  });

  it('refuses more than 5 MB with 413', async () => {
    const { url } = await openEntry();
    const client = await signInStaff(test.app, 'owner');
    const large = Buffer.concat([png, Buffer.alloc(5 * 1024 * 1024)]);
    const response = await upload(client, url, large).expect(413);
    expect(response.body).toEqual({ error: 'A foto passa de 5 MB.' });
    expect(test.storage.keys()).toEqual([]);
  });

  it('refuses a second file and a broken form', async () => {
    const { url } = await openEntry();
    const client = await signInStaff(test.app, 'owner');
    await upload(client, url).attach('photo', png, 'other.png').expect(400);
    const broken = await client
      .post(`${url}/photos`)
      .set('Content-Type', 'multipart/form-data; boundary=x')
      .send('--x\r\nContent-Disposition: form-data; name="kind"\r\n\r\nbef')
      .expect(400);
    expect(broken.body).toEqual({ error: 'Pedido inválido.' });
    expect(test.storage.keys()).toEqual([]);
  });

  it('serves the photo to staff, to the owner customer and by token, and to nobody else', async () => {
    const mine = await openEntry();
    const other = await openEntry();
    const staff = await signInStaff(test.app, 'finance');
    const id = await uploaded(await signInStaff(test.app, 'owner'), mine.url);
    const owner = await signInCustomer(test.app, mine.customer);
    const stranger = await signInCustomer(test.app, other.customer);

    const addresses = [
      staff.get(`/api/orders/${mine.order.id}/photos/${id}`),
      owner.get(`/api/me/orders/${mine.order.id}/photos/${id}`),
      anonymous().get(`/api/track/${mine.order.token}/photos/${id}`),
    ];
    for (const address of addresses) {
      const response = await address.buffer().parse(binary).expect(200);
      expect(response.body).toEqual(png);
      expect(response.headers).toMatchObject({
        'content-type': 'image/png',
        'cache-control': 'private, max-age=3600',
        'x-content-type-options': 'nosniff',
        'content-security-policy': "default-src 'none'; sandbox",
      });
    }
    await anonymous().get(`/api/orders/${mine.order.id}/photos/${id}`).expect(401);
    await stranger.get(`/api/me/orders/${mine.order.id}/photos/${id}`).expect(404);
    await stranger.get(`/api/me/orders/${other.order.id}/photos/${id}`).expect(404);
    await anonymous().get(`/api/track/${other.order.token}/photos/${id}`).expect(404);
    await staff.get(`/api/orders/${other.order.id}/photos/${id}`).expect(404);

    const tracked = await anonymous().get(`/api/track/${mine.order.token}`).expect(200);
    expect(tracked.body).toMatchObject({
      entries: [{ photos: [{ url: `/api/track/${mine.order.token}/photos/${id}` }] }],
    });
  });

  it('answers 404 when the file is gone from the storage', async () => {
    const { order, url } = await openEntry();
    const client = await signInStaff(test.app, 'owner');
    const id = await uploaded(client, url);
    test.storage.clear();
    const response = await client.get(`/api/orders/${order.id}/photos/${id}`).expect(404);
    expect(response.body).toEqual({ error: 'Foto não encontrada.' });
  });

  it('removes the files when a photo or its entry is removed', async () => {
    const { url } = await openEntry();
    const client = await signInStaff(test.app, 'owner');
    const first = await uploaded(client, url);
    await uploaded(client, url);
    await client.delete(`${url}/photos/${first}`).expect(204);
    expect(test.storage.keys()).toHaveLength(1);
    await client.delete(url).expect(204);
    expect(test.storage.keys()).toEqual([]);
    expect(await photos().count()).toBe(0);
  });

  it('does not reach a photo through another entry', async () => {
    const [first, second] = [await openEntry(), await openEntry()];
    const client = await signInStaff(test.app, 'owner');
    const id = await uploaded(client, first.url);
    const response = await client.delete(`${second.url}/photos/${id}`).expect(404);
    expect(response.body).toEqual({ error: 'Foto não encontrada.' });
    expect(await photos().count()).toBe(1);
  });

  it('records nothing when the storage is down', async () => {
    const { url } = await openEntry();
    const client = await signInStaff(test.app, 'owner');
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    vi.spyOn(test.storage, 'put').mockRejectedValue(new Error('storage down'));
    const response = await upload(client, url).expect(502);
    expect(response.body).toEqual({ error: 'Não foi possível guardar a foto. Tente de novo.' });
    expect(await photos().count()).toBe(0);
  });

  it('leaves no file behind when the order is finished meanwhile', async () => {
    const { order, url } = await openEntry();
    const client = await signInStaff(test.app, 'owner');
    const put = test.storage.put.bind(test.storage);
    vi.spyOn(test.storage, 'put').mockImplementation(async (...args) => {
      await put(...args);
      await test.dataSource
        .getRepository(ServiceOrder)
        .update(order.id, { status: 'finished', finishedAt: new Date() });
    });
    await upload(client, url).expect(409);
    expect(test.storage.keys()).toEqual([]);
    expect(await photos().count()).toBe(0);
  });

  it('keeps the removal when deleting the file fails', async () => {
    const { url } = await openEntry();
    const client = await signInStaff(test.app, 'owner');
    const id = await uploaded(client, url);
    const log = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    vi.spyOn(test.storage, 'remove').mockRejectedValue(new Error('storage down'));
    await client.delete(`${url}/photos/${id}`).expect(204);
    expect(await photos().count()).toBe(0);
    expect(log).toHaveBeenCalled();
  });

  it('refuses an upload without a session before reading it', async () => {
    const { url } = await openEntry();
    const put = vi.spyOn(test.storage, 'put');
    await anonymous()
      .post(`${url}/photos`)
      .set('Origin', 'http://localhost:3000')
      .field('kind', 'before')
      .attach('photo', png, 'photo.png')
      .expect(401);
    expect(put).not.toHaveBeenCalled();
  });

  it.each(['attendant', 'finance'] as const)('refuses uploads to %s', async (role) => {
    const { url } = await openEntry();
    await upload(await signInStaff(test.app, role), url).expect(403);
  });
});
