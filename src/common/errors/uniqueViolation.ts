import { QueryFailedError } from 'typeorm';

type DriverError = { code?: string; detail?: string };

const uniqueViolationCode = '23505';

export function uniqueViolation(error: unknown, column: string) {
  if (!(error instanceof QueryFailedError)) return false;
  const { code, detail } = error.driverError as DriverError;
  // PostgreSQL names the column as "Key (plate)=(...)".
  return code === uniqueViolationCode && !!detail?.includes(`(${column})`);
}
