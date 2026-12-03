import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { Env } from '../../config/env.js';
import { envToken } from '../../config/env.module.js';
import { Customer } from '../customers/customer.entity.js';
import { Staff } from '../staff/staff.entity.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { accessLifetimeSeconds } from './cookies.js';
import { LoginAttemptsService } from './loginAttempts.service.js';
import { Session } from './session.entity.js';
import { SessionService } from './session.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Staff, Customer, Session]),
    JwtModule.registerAsync({
      inject: [envToken],
      useFactory: (env: Env) => ({
        secret: env.jwtSecret,
        signOptions: { algorithm: 'HS256', expiresIn: accessLifetimeSeconds },
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, SessionService, LoginAttemptsService],
  exports: [SessionService],
})
export class AuthModule {}
