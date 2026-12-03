import { Injectable, PipeTransform } from '@nestjs/common';
import { z } from 'zod';
import { DomainError } from '../errors/domainError.js';

@Injectable()
export class IdPipe implements PipeTransform<unknown, string> {
  transform(value: unknown): string {
    const result = z.guid().safeParse(value);
    if (!result.success) throw new DomainError('Registro não encontrado.', 404);
    return result.data;
  }
}
