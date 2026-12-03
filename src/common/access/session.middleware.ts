import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../../modules/auth/auth.types.js';
import { accessCookie } from '../../modules/auth/cookies.js';
import { SessionService } from '../../modules/auth/session.service.js';

// Only identifies who is asking; the guard decides what that person may do.
@Injectable()
export class SessionMiddleware implements NestMiddleware {
  constructor(private readonly sessions: SessionService) {}

  async use(request: AuthenticatedRequest, _response: Response, next: NextFunction) {
    const token = (request.cookies as Record<string, string | undefined>)[accessCookie];
    if (token) request.auth = (await this.sessions.resolve(token)) ?? undefined;
    next();
  }
}
