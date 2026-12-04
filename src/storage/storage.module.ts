import { Global, Module } from '@nestjs/common';
import type { Env } from '../config/env.js';
import { envToken } from '../config/env.module.js';
import { S3Storage } from './s3.storage.js';
import { Storage } from './storage.js';

@Global()
@Module({
  providers: [
    { provide: Storage, inject: [envToken], useFactory: (env: Env) => new S3Storage(env.s3) },
  ],
  exports: [Storage],
})
export class StorageModule {}
