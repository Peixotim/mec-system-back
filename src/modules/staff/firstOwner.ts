import type { DataSource } from 'typeorm';
import { parse } from '../../common/validation/parse.js';
import { hashPassword } from '../auth/password.js';
import { Staff } from './staff.entity.js';
import { staffSchema } from './staff.schemas.js';

type Input = { name: string; username: string; password: string };

// There is no open sign up: this is the only way into an empty system, on start or by command.
export async function createFirstOwner(dataSource: DataSource, input: Input) {
  const { password, ...profile } = parse(staffSchema, { ...input, role: 'owner' });
  if (!password) throw new Error('Crie uma senha de 6 caracteres ou mais.');
  const passwordHash = await hashPassword(password);
  return dataSource.transaction(async (manager) => {
    await manager.query('LOCK TABLE staff IN EXCLUSIVE MODE');
    if (await manager.count(Staff)) return 'skipped' as const;
    await manager.save(Staff, { ...profile, passwordHash });
    return 'created' as const;
  });
}
