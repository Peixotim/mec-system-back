import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import type { Response } from 'express';
import { DomainError } from './domainError.js';

const unknownRoute = 'Endereço não encontrado.';
const badRequest = 'Pedido inválido.';
const failure = 'Algo deu errado. Tente de novo.';

function statusOf(error: unknown): number {
  if (error instanceof HttpException) return error.getStatus();
  const status = (error as { status?: unknown } | null)?.status;
  return typeof status === 'number' && status >= 400 && status < 500 ? status : 500;
}

function describe(error: unknown) {
  if (error instanceof DomainError) return { status: error.status, message: error.message };
  const status = statusOf(error);
  if (status >= 500) return { status, message: failure };
  return { status, message: status === 404 ? unknownRoute : badRequest };
}

@Catch()
export class ErrorsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Errors');

  catch(error: unknown, host: ArgumentsHost) {
    const { status, message } = describe(error);
    if (status >= 500) this.log(error);
    host.switchToHttp().getResponse<Response>().status(status).json({ error: message });
  }

  // Only the stack: request data and query parameters stay out of the logs.
  private log(error: unknown) {
    if (!(error instanceof Error)) return this.logger.error(String(error));
    const cause = error.cause instanceof Error ? `\nCaused by: ${error.cause.stack}` : '';
    this.logger.error(`${error.stack}${cause}`);
  }
}
