import { DataSource } from 'typeorm';
import { readEnv } from '../config/env.js';
import { dataSourceOptions } from '../database/dataSource.js';
import { createFirstOwner } from '../modules/staff/firstOwner.js';

const { databaseUrl } = readEnv();
const { OWNER_NAME = '', OWNER_USERNAME = '', OWNER_PASSWORD = '' } = process.env;
const dataSource = await new DataSource(dataSourceOptions(databaseUrl)).initialize();

try {
  const result = await createFirstOwner(dataSource, {
    name: OWNER_NAME,
    username: OWNER_USERNAME,
    password: OWNER_PASSWORD,
  });
  console.log(
    result === 'created'
      ? `Dono criado: ${OWNER_USERNAME}. Apague OWNER_PASSWORD das variáveis.`
      : 'Já existe equipe. Nada foi alterado.',
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await dataSource.destroy();
}
