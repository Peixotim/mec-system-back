import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/app.setup.js';

export async function createTestApp() {
  const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = module.createNestApplication<NestExpressApplication>({ logger: false });
  configureApp(app);
  await app.init();
  return { app, dataSource: app.get(DataSource), close: () => app.close() };
}

export type TestApp = Awaited<ReturnType<typeof createTestApp>>;

const tables =
  'staff, customers, vehicles, service_orders, service_entries, photos, quote_items, sessions, login_attempts';

export function resetDatabase(dataSource: DataSource) {
  return dataSource.query(`TRUNCATE ${tables} RESTART IDENTITY CASCADE`);
}
