import { ApiOperation } from '@nestjs/swagger';
import { Body, Controller, Get, HttpCode, Ip, Post, Req, Res } from '@nestjs/common';
import type { Response } from 'express';
import { Authenticated, CurrentAuth, Public } from '../../common/access/access.decorators.js';
import { DomainError } from '../../common/errors/domainError.js';
import {
  customerLoginSchema,
  staffLoginSchema,
  type CustomerLogin,
  type StaffLogin,
} from './auth.schemas.js';
import { AuthService, describeIdentity } from './auth.service.js';
import type { Auth, AuthenticatedRequest, Identity, IssuedTokens } from './auth.types.js';
import { clearAuthCookies, refreshCookie, setAuthCookies } from './cookies.js';
import { expiredSession, SessionService } from './session.service.js';

const refreshTokenOf = (request: AuthenticatedRequest) =>
  (request.cookies as Record<string, string | undefined>)[refreshCookie];

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
  ) {}

  @ApiOperation({ summary: 'Entrar como equipe' })
  @Post('staff/login')
  @Public()
  @HttpCode(200)
  async staffLogin(
    @Body({ schema: staffLoginSchema }) input: StaffLogin,
    @Ip() address: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.open(response, await this.auth.signInStaff(input, address));
  }

  @ApiOperation({ summary: 'Entrar como cliente' })
  @Post('customer/login')
  @Public()
  @HttpCode(200)
  async customerLogin(
    @Body({ schema: customerLoginSchema }) input: CustomerLogin,
    @Ip() address: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.open(response, await this.auth.signInCustomer(input, address));
  }

  @ApiOperation({ summary: 'Renovar a sessão' })
  @Post('refresh')
  @Public()
  @HttpCode(200)
  async refresh(
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    try {
      const tokens = await this.sessions.rotate(refreshTokenOf(request) ?? '');
      const identity = await this.sessions.resolve(tokens.accessToken);
      if (!identity) throw expiredSession();
      return this.open(response, { identity, tokens });
    } catch (error) {
      if (error instanceof DomainError) clearAuthCookies(response);
      throw error;
    }
  }

  @ApiOperation({ summary: 'Sair' })
  @Post('logout')
  @Public()
  @HttpCode(204)
  async logout(
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    if (request.auth) await this.sessions.revoke(request.auth.sessionId);
    const refreshToken = refreshTokenOf(request);
    if (refreshToken) await this.sessions.revokeByRefresh(refreshToken);
    clearAuthCookies(response);
  }

  @ApiOperation({ summary: 'Ver quem está na sessão' })
  @Get('me')
  @Authenticated()
  me(@CurrentAuth() auth: Auth) {
    return describeIdentity(auth);
  }

  private open(response: Response, session: { identity: Identity; tokens: IssuedTokens }) {
    setAuthCookies(response, session.tokens);
    return describeIdentity(session.identity);
  }
}
