import { StandardSchemaValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import { DomainError } from './common/errors/domainError.js';
import { ErrorsFilter } from './common/errors/errors.filter.js';
import type { Env } from './config/env.js';
import { envToken } from './config/env.module.js';

const defensiveHeaders = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
};

export function configureApp(app: NestExpressApplication) {
  app.set('trust proxy', app.get<Env>(envToken).trustProxy);
  app.disable('x-powered-by');
  app.setGlobalPrefix('api');
  app.use((_request: Request, response: Response, next: NextFunction) => {
    response.set(defensiveHeaders);
    next();
  });
  app.use(cookieParser());
  app.useGlobalPipes(
    new StandardSchemaValidationPipe({
      exceptionFactory: (issues) => new DomainError(issues[0].message),
    }),
  );
  app.useGlobalFilters(new ErrorsFilter());
}
