import { Global, Module } from '@nestjs/common';
import type { Env } from '../../config/env.js';
import { envToken } from '../../config/env.module.js';
import { AccessCodeCipher } from './accessCodeCipher.js';

@Global()
@Module({
  providers: [
    {
      provide: AccessCodeCipher,
      inject: [envToken],
      useFactory: (env: Env) => new AccessCodeCipher(env.accessCodeKey),
    },
  ],
  exports: [AccessCodeCipher],
})
export class CryptoModule {}
