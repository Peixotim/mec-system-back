import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { DomainError } from '../../common/errors/domainError.js';

const windowSql = `now() - interval '15 minutes'`;

// One statement, so parallel tries cannot all read the same count.
const register = `
  INSERT INTO login_attempts ("key", "count", "windowStartedAt") VALUES ($1, 1, now())
  ON CONFLICT ("key") DO UPDATE SET
    "count" = CASE WHEN login_attempts."windowStartedAt" < ${windowSql}
      THEN 1 ELSE login_attempts."count" + 1 END,
    "windowStartedAt" = CASE WHEN login_attempts."windowStartedAt" < ${windowSql}
      THEN now() ELSE login_attempts."windowStartedAt" END
  RETURNING "count"`;

@Injectable()
export class LoginAttemptsService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  // Counts before the password is checked.
  async register(key: string, limit: number) {
    const [row] = await this.dataSource.query<{ count: number }[]>(register, [key]);
    if (row.count > limit) throw new DomainError('Muitas tentativas. Aguarde 15 minutos.', 429);
  }

  // Gives back the try of someone who turned out to be right.
  async refund(key: string) {
    await this.dataSource.query(
      `UPDATE login_attempts SET "count" = greatest("count" - 1, 0) WHERE "key" = $1`,
      [key],
    );
  }

  async clear(key: string) {
    await this.dataSource.query(
      `DELETE FROM login_attempts WHERE "key" = $1 OR "windowStartedAt" < ${windowSql}`,
      [key],
    );
  }
}
