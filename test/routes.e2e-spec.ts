import { randomUUID } from 'node:crypto';
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants.js';
import { DiscoveryService, MetadataScanner, Reflector } from '@nestjs/core';
import { AccessRule } from '../src/common/access/access.decorators.js';
import { can, roles, type Permission } from '../src/common/domain/permissions.js';
import { SessionService } from '../src/modules/auth/session.service.js';
import { createClient, createTestApp, resetDatabase, type TestApp } from './support/app.js';
import { createCustomer, createStaff } from './support/factories.js';
import { expectedRoutes } from './support/routes.js';

const refusals = ['Entre para continuar.', 'Seu acesso não permite esta ação.'];
const actors = ['anonymous', ...roles, 'customer'] as const;
type Actor = (typeof actors)[number];

function allowed(actor: Actor, access: string) {
  if (access === 'public') return true;
  if (actor === 'anonymous') return false;
  if (access === 'authenticated') return true;
  if (access === 'customer' || actor === 'customer') return access === actor;
  return access === 'staff' || can(actor, access as Permission);
}

describe('routes', () => {
  let test: TestApp;

  beforeAll(async () => {
    test = await createTestApp();
    await resetDatabase(test.dataSource);
  });
  afterAll(() => test.close());

  function discoverRoutes() {
    const scanner = new MetadataScanner();
    const reflector = test.app.get(Reflector);
    const routes = test.app
      .get(DiscoveryService)
      .getControllers()
      .flatMap(({ metatype }) => {
        const prototype = (metatype as { prototype: Record<string, () => unknown> }).prototype;
        const base = Reflect.getMetadata(PATH_METADATA, metatype!) as string;
        return scanner.getAllMethodNames(prototype).flatMap((name) => {
          const handler = prototype[name];
          const path = Reflect.getMetadata(PATH_METADATA, handler) as string | undefined;
          if (path === undefined) return [];
          const verb = RequestMethod[Reflect.getMetadata(METHOD_METADATA, handler) as number];
          const url = `/api/${base}/${path}`.replace(/\/+/g, '/').replace(/\/$/, '');
          const rule = reflector.getAllAndOverride(AccessRule, [handler, metatype!]);
          const access = !rule
            ? 'undeclared'
            : rule.kind === 'permission'
              ? rule.permission
              : rule.kind;
          return [`${verb} ${url} ${access}`];
        });
      });
    return routes.sort();
  }

  it('declares the expected access on every route', () => {
    expect(discoverRoutes()).toEqual(expectedRoutes);
  });

  it('lets in and keeps out every role on every route, as the table says', async () => {
    const sessions = test.app.get(SessionService);
    const owners = new Map<Actor, { staffId: string } | { customerId: string }>();
    for (const role of roles) {
      owners.set(role, { staffId: (await createStaff(test.dataSource, role)).id });
    }
    owners.set('customer', { customerId: (await createCustomer(test.dataSource)).id });

    const wrong: string[] = [];
    for (const route of expectedRoutes) {
      const [verb, template, access] = route.split(' ');
      const url = template.replace(/:\w+/g, () => randomUUID());
      for (const actor of actors) {
        const owner = owners.get(actor);
        const cookies = owner ? [`accessToken=${(await sessions.start(owner)).accessToken}`] : [];
        const method = verb.toLowerCase() as 'get' | 'post' | 'put' | 'patch' | 'delete';
        const response = await createClient(test.app, cookies)[method](url);
        const refused = refusals.includes((response.body as { error?: string }).error ?? '');
        if (refused === allowed(actor, access) || response.status >= 500) {
          wrong.push(`${actor} on ${route}: ${response.status}`);
        }
      }
    }
    expect(wrong).toEqual([]);
  });
});
