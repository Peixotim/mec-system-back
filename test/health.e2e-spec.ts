import request from 'supertest';
import { createTestApp, type TestApp } from './support/app.js';

describe('health and errors', () => {
  let test: TestApp;
  const server = () => request(test.app.getHttpServer());

  beforeAll(async () => {
    test = await createTestApp();
  });
  afterAll(() => test.close());

  it('answers health with the database up', async () => {
    await server().get('/api/health').expect(200, { status: 'ok' });
  });

  it('answers unknown routes in the error shape', async () => {
    const response = await server().get('/api/nothing').expect(404);
    expect(response.body).toEqual({ error: 'Endereço não encontrado.' });
  });

  it('answers broken JSON with 400', async () => {
    const response = await server()
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{')
      .expect(400);
    expect(response.body).toEqual({ error: 'Pedido inválido.' });
  });

  it('answers an oversized body with 413 and no stack', async () => {
    const response = await server()
      .post('/api/health')
      .send({ text: 'x'.repeat(200_000) })
      .expect(413);
    expect(response.body).toEqual({ error: 'Pedido inválido.' });
  });

  it('sends defensive headers and hides the framework', async () => {
    const { headers } = await server().get('/api/health');
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['cache-control']).toBe('no-store');
    expect(headers['referrer-policy']).toBe('no-referrer');
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['x-powered-by']).toBeUndefined();
  });
});
