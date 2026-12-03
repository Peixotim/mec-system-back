import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { Env } from '../config/env.js';
import { envToken } from '../config/env.module.js';
import { dataSourceOptions } from './dataSource.js';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [envToken],
      useFactory: (env: Env) => dataSourceOptions(env.databaseUrl),
    }),
  ],
})
export class DatabaseModule {}
