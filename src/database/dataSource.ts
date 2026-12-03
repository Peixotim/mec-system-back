import type { DataSourceOptions } from 'typeorm';

export function dataSourceOptions(url: string): DataSourceOptions {
  return {
    type: 'postgres',
    url,
    synchronize: false,
    migrationsRun: true,
    entities: [],
    migrations: [],
  };
}
