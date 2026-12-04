import { StandardSchemaValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import { DomainError } from './common/errors/domainError.js';
import { ErrorsFilter } from './common/errors/errors.filter.js';
import { badRequestMessage } from './common/validation/parse.js';
import type { Env } from './config/env.js';
import { envToken } from './config/env.module.js';
import { setupSwagger } from './docs/swagger.js';

const defensiveHeaders = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
};

export function configureApp(app: NestExpressApplication) {
  const env = app.get<Env>(envToken);
  app.set('trust proxy', env.trustProxy);
  app.disable('x-powered-by');
  app.setGlobalPrefix('api');
  app.use((_request: Request, response: Response, next: NextFunction) => {
    response.set(defensiveHeaders);
    next();
  });
  app.use(cookieParser());
  app.useGlobalPipes(
    new StandardSchemaValidationPipe({
      // An issue without a path means the body itself is not a form.
      exceptionFactory: ([issue]) =>
        new DomainError(issue.path?.length ? issue.message : badRequestMessage),
    }),
  );
  app.useGlobalFilters(new ErrorsFilter());
  if (env.swaggerEnabled) setupSwagger(app);
}
