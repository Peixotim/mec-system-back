import { Module } from '@nestjs/common';
import { EnvModule } from './config/env.module.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthModule } from './modules/health/health.module.js';

@Module({
  imports: [EnvModule, DatabaseModule, HealthModule],
})
export class AppModule {}
