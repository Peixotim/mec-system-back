import { Controller, Get } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Public } from '../../common/access/access.decorators.js';
import { DomainError } from '../../common/errors/domainError.js';

@Controller('health')
@Public()
export class HealthController {
  constructor(private readonly dataSource: DataSource) {}

  @Get()
  async check() {
    try {
      await this.dataSource.query('SELECT 1');
    } catch (cause) {
      throw new DomainError('Banco de dados indisponível.', 503, { cause });
    }
    return { status: 'ok' };
  }
}
