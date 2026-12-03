import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedRequest } from '../../modules/auth/auth.types.js';
import type { Permission } from '../domain/permissions.js';

export type Access =
  | { kind: 'public' | 'authenticated' | 'staff' | 'customer' }
  | { kind: 'permission'; permission: Permission };

export const AccessRule = Reflector.createDecorator<Access>();

export const Public = () => AccessRule({ kind: 'public' });
export const Authenticated = () => AccessRule({ kind: 'authenticated' });
export const StaffOnly = () => AccessRule({ kind: 'staff' });
export const CustomerOnly = () => AccessRule({ kind: 'customer' });
export const RequirePermission = (permission: Permission) =>
  AccessRule({ kind: 'permission', permission });

const authOf = (context: ExecutionContext) =>
  context.switchToHttp().getRequest<AuthenticatedRequest>().auth;

// The guard has already refused the requests these decorators could not answer.
export const CurrentAuth = createParamDecorator((_: unknown, context: ExecutionContext) =>
  authOf(context),
);

export const CurrentStaff = createParamDecorator((_: unknown, context: ExecutionContext) => {
  const auth = authOf(context);
  return auth?.kind === 'staff' ? auth.staff : undefined;
});

export const CurrentCustomer = createParamDecorator((_: unknown, context: ExecutionContext) => {
  const auth = authOf(context);
  return auth?.kind === 'customer' ? auth.customer : undefined;
});
