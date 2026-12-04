import request from 'supertest';
import { createTestApp, type TestApp } from './support/app.js';
import { expectedRoutes } from './support/routes.js';

type Operation = {
  summary?: string;
  description?: string;
  requestBody?: { content: Record<string, { schema: Record<string, unknown>; example?: object }> };
};
type Document = {
  paths: Record<string, Record<string, Operation>>;
  components?: { schemas?: Record<string, unknown> };
};

describe('swagger', () => {
  let test: TestApp;
  let document: Document;
  const server = () => request(test.app.getHttpServer());
  const operation = (route: string) => {
    const [verb, path] = route.split(' ');
    return document.paths[path.replace(/:(\w+)/g, '{$1}')]?.[verb.toLowerCase()];
  };
  const body = (route: string, type = 'application/json') =>
    JSON.stringify(operation(route)?.requestBody?.content[type]?.schema);

  beforeAll(async () => {
    test = await createTestApp();
    const response = await server().get('/api/docs-json').expect(200);
    document = response.body as Document;
  });
  afterAll(() => test.close());

  it('documents every route of the table with its summary and access', () => {
    const missing = expectedRoutes.filter((route) => {
      const [, , access] = route.split(' ');
      const documented = operation(route);
      return !documented?.summary || !documented.description?.includes(`Acesso: ${access}`);
    });
    expect(missing).toEqual([]);
  });

  it.each([
    ['POST /api/auth/staff/login', ['user', 'password']],
    ['POST /api/auth/customer/login', ['phone', 'accessCode']],
    ['POST /api/staff', ['name', 'username', 'role', 'password']],
    ['PATCH /api/staff/:id', ['name', 'username', 'role', 'password']],
    ['POST /api/customers', ['name', 'phone', 'accessCode']],
    ['PATCH /api/customers/:id', ['name', 'phone', 'accessCode']],
    ['POST /api/vehicles', ['plate', 'brand', 'model', 'year', 'customerId']],
    ['PATCH /api/vehicles/:id', ['plate', 'brand', 'model', 'year']],
    ['POST /api/orders', ['complaint', 'mileageKm', 'vehicleId', 'plate', 'phone']],
    ['PATCH /api/orders/:id/status', ['from', 'to']],
    ['POST /api/orders/:id/entries', ['title', 'description']],
    ['POST /api/orders/:id/items', ['description', 'kind', 'quantity', 'unitPrice', 'unitCost']],
  ])('documents the body of %s', (route, fields) => {
    for (const field of fields) expect(body(route)).toContain(`"${field}"`);
  });

  it('offers an example for every JSON body', () => {
    const without = Object.values(document.paths)
      .flatMap((path) => Object.values(path))
      .map((documented) => documented.requestBody?.content['application/json'])
      .filter((content) => content && !content.example);
    expect(without).toEqual([]);
  });

  it('documents the photo upload as a form with a file', () => {
    const form = body('POST /api/orders/:id/entries/:entryId/photos', 'multipart/form-data');
    expect(form).toContain('"binary"');
    expect(form).toContain('"kind"');
  });

  it('serves the page', async () => {
    const response = await server().get('/api/docs').expect(200);
    expect(response.text).toContain('swagger-ui');
  });

  it('answers 404 when disabled', async () => {
    process.env.SWAGGER_ENABLED = 'false';
    const closed = await createTestApp();
    delete process.env.SWAGGER_ENABLED;
    const hidden = request(closed.app.getHttpServer());
    await hidden.get('/api/docs').expect(404);
    await hidden.get('/api/docs-json').expect(404);
    await closed.close();
  });
});
