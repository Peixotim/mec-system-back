import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Auth, AuthenticatedRequest } from '../../modules/auth/auth.types.js';
import { can } from '../domain/permissions.js';
import { DomainError } from '../errors/domainError.js';
import { AccessRule, type Access } from './access.decorators.js';

function allows(access: Access, auth: Auth) {
  if (access.kind === 'authenticated') return true;
  if (access.kind === 'permission') {
    return auth.kind === 'staff' && can(auth.staff.role, access.permission);
  }
  return access.kind === auth.kind;
}

// Closed by default: a route that declares nothing is refused.
@Injectable()
export class AccessGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext) {
    const access = this.reflector.getAllAndOverride(AccessRule, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (access?.kind === 'public') return true;
    const { auth } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!auth) throw new DomainError('Entre para continuar.', 401);
    if (access && allows(access, auth)) return true;
    throw new DomainError('Seu acesso não permite esta ação.', 403);
  }
}
