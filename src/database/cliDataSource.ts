import { DataSource } from 'typeorm';
import { readEnv } from '../config/env.js';
import { dataSourceOptions } from './dataSource.js';

export default new DataSource(dataSourceOptions(readEnv().databaseUrl));
