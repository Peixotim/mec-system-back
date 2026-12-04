import { DiscoveryModule } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request, { type Response } from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/app.setup.js';
import type { Role } from '../../src/common/domain/permissions.js';
import type { Customer } from '../../src/modules/customers/customer.entity.js';
import { Storage } from '../../src/storage/storage.js';
import { MemoryStorage } from '../../src/storage/memory.storage.js';
import { createStaff, testAccessCode, testPassword } from './factories.js';

export const origin = 'http://localhost:3000';

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';

// Cookies are passed by hand because supertest does not send Secure cookies over plain HTTP.
export function createClient(app: NestExpressApplication, cookies: string[] = []) {
  const send = (method: Method) => (url: string) => {
    const call = request(app.getHttpServer())[method](url).set('Origin', origin);
    return cookies.length ? call.set('Cookie', cookies.join('; ')) : call;
  };
  return {
    get: send('get'),
    post: send('post'),
    put: send('put'),
    patch: send('patch'),
    delete: send('delete'),
  };
}

export type Client = ReturnType<typeof createClient>;

export const responseCookies = (response: Response) =>
  (response.headers['set-cookie'] as unknown as string[] | undefined) ?? [];

export function cookieValue(response: Response, name: string) {
  const cookie = responseCookies(response).find((line) => line.startsWith(`${name}=`));
  return cookie?.slice(name.length + 1).split(';')[0];
}

async function signIn(app: NestExpressApplication, path: string, body: object) {
  const response = await createClient(app).post(path).send(body).expect(200);
  return createClient(
    app,
    responseCookies(response).map((line) => line.split(';')[0]),
  );
}

export async function signInStaff(app: NestExpressApplication, role: Role) {
  const member = await createStaff(app.get(DataSource), role);
  const body = { user: member.username, password: testPassword };
  return { ...(await signIn(app, '/api/auth/staff/login', body)), id: member.id };
}

export function signInCustomer(app: NestExpressApplication, customer: Customer) {
  const body = { phone: customer.phone, accessCode: testAccessCode };
  return signIn(app, '/api/auth/customer/login', body);
}

export async function createTestApp() {
  const storage = new MemoryStorage();
  const module = await Test.createTestingModule({ imports: [AppModule, DiscoveryModule] })
    .overrideProvider(Storage)
    .useValue(storage)
    .compile();
  const app = module.createNestApplication<NestExpressApplication>({ logger: false });
  configureApp(app);
  await app.init();
  return { app, storage, dataSource: app.get(DataSource), close: () => app.close() };
}

export type TestApp = Awaited<ReturnType<typeof createTestApp>>;

const tables =
  'staff, customers, vehicles, service_orders, service_entries, photos, quote_items, inspections, inspection_damages, inspection_photos, sessions, login_attempts';

export function resetDatabase(dataSource: DataSource) {
  return dataSource.query(`TRUNCATE ${tables} RESTART IDENTITY CASCADE`);
}
