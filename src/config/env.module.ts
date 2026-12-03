import { Global, Module } from '@nestjs/common';
import { readEnv } from './env.js';

export const envToken = Symbol('env');

@Global()
@Module({
  providers: [{ provide: envToken, useFactory: readEnv }],
  exports: [envToken],
})
export class EnvModule {}
