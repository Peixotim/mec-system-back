import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import type { Env } from '../../config/env.js';
import { envToken } from '../../config/env.module.js';
import { DomainError } from '../errors/domainError.js';

const readingMethods = new Set(['GET', 'HEAD', 'OPTIONS']);

// Cookies travel on their own, so every change must come from a page we know.
@Injectable()
export class OriginGuard implements CanActivate {
  constructor(@Inject(envToken) private readonly env: Env) {}

  canActivate(context: ExecutionContext) {
    const { method, headers } = context.switchToHttp().getRequest<Request>();
    if (readingMethods.has(method)) return true;
    if (headers.origin && this.env.appOrigins.includes(headers.origin)) return true;
    throw new DomainError('Origem não permitida.', 403);
  }
}
