import { Inject, Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import type { Env } from '../../config/env.js';
import { envToken } from '../../config/env.module.js';
import { createFirstOwner } from './firstOwner.js';
import { Staff } from './staff.entity.js';

@Injectable()
export class FirstOwnerOnStart implements OnApplicationBootstrap {
  private readonly logger = new Logger(FirstOwnerOnStart.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @Inject(envToken) private readonly env: Env,
  ) {}

  async onApplicationBootstrap() {
    // Checked first, so erasing the password afterwards never stops a system already in use.
    if (await this.dataSource.manager.count(Staff)) return;
    const { owner } = this.env;
    if (!owner.username && !owner.password) {
      this.logger.warn('Ninguém cadastrado. Defina OWNER_NAME, OWNER_USERNAME e OWNER_PASSWORD.');
      return;
    }
    if ((await createFirstOwner(this.dataSource, owner)) === 'created') {
      this.logger.log('Primeiro dono criado. Apague OWNER_PASSWORD das variáveis.');
    }
  }
}
