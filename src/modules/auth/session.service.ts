import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, IsNull, LessThan, MoreThan, Not, Repository } from 'typeorm';
import { z } from 'zod';
import { DomainError } from '../../common/errors/domainError.js';
import type { Auth, IssuedTokens, SessionOwner } from './auth.types.js';
import { Session } from './session.entity.js';

const dayMs = 86_400_000;
const staffLifetimeMs = 7 * dayMs;
const customerLifetimeMs = 30 * dayMs;
// Two tabs may renew at the same moment; the loser still holds the previous token.
const rotationGraceMs = 30_000;

const claims = z.object({ sid: z.guid() });
const hashSecret = (secret: string) => createHash('sha256').update(secret).digest('hex');
const newSecret = () => randomBytes(32).toString('base64url');
const lifetimeOf = (isStaff: boolean) => (isStaff ? staffLifetimeMs : customerLifetimeMs);

export const expiredSession = () => new DomainError('Sua sessão expirou. Entre de novo.', 401);

function splitRefreshToken(token: string) {
  const [id, secret, ...rest] = token.split('.');
  if (!z.guid().safeParse(id).success || !secret || rest.length) return null;
  return { id, hash: hashSecret(secret) };
}

@Injectable()
export class SessionService {
  constructor(
    @InjectRepository(Session) private readonly sessions: Repository<Session>,
    private readonly jwt: JwtService,
  ) {}

  async start(owner: SessionOwner): Promise<IssuedTokens> {
    const id = randomUUID();
    const secret = newSecret();
    const lifetime = lifetimeOf('staffId' in owner);
    await this.sessions.delete({ ...owner, expiresAt: LessThan(new Date()) });
    await this.sessions.delete({ ...owner, revokedAt: Not(IsNull()) });
    await this.sessions.insert({
      id,
      ...owner,
      tokenHash: hashSecret(secret),
      expiresAt: new Date(Date.now() + lifetime),
    });
    return this.issue(id, `${id}.${secret}`, lifetime);
  }

  async rotate(refreshToken: string): Promise<IssuedTokens> {
    const presented = splitRefreshToken(refreshToken);
    if (!presented) throw expiredSession();
    // The refusal is returned, not thrown, so that a revocation is committed.
    const tokens = await this.sessions.manager.transaction(async (manager) => {
      const repository = manager.getRepository(Session);
      const session = await repository.findOne({
        where: { id: presented.id, revokedAt: IsNull(), expiresAt: MoreThan(new Date()) },
        lock: { mode: 'pessimistic_write' },
      });
      if (!session) return null;
      const lifetime = lifetimeOf(session.staffId !== null);
      if (presented.hash === session.tokenHash) {
        const secret = newSecret();
        await repository.update(session.id, {
          previousTokenHash: session.tokenHash,
          tokenHash: hashSecret(secret),
          rotatedAt: new Date(),
          expiresAt: new Date(Date.now() + lifetime),
        });
        return this.issue(session.id, `${session.id}.${secret}`, lifetime);
      }
      const justRotated =
        presented.hash === session.previousTokenHash &&
        Date.now() - session.rotatedAt!.getTime() <= rotationGraceMs;
      if (justRotated) return this.issue(session.id, null, lifetime);
      // An old token coming back means it was copied.
      await repository.update(session.id, { revokedAt: new Date() });
      return null;
    });
    if (!tokens) throw expiredSession();
    return tokens;
  }

  async revoke(sessionId: string) {
    await this.sessions.update({ id: sessionId, revokedAt: IsNull() }, { revokedAt: new Date() });
  }

  async revokeByRefresh(refreshToken: string) {
    const presented = splitRefreshToken(refreshToken);
    if (!presented) return;
    const session = await this.sessions.findOneBy({ id: presented.id });
    const owns =
      presented.hash === session?.tokenHash || presented.hash === session?.previousTokenHash;
    if (owns) await this.revoke(presented.id);
  }

  async revokeAllFor(owner: SessionOwner, manager: EntityManager = this.sessions.manager) {
    await manager.update(Session, { ...owner, revokedAt: IsNull() }, { revokedAt: new Date() });
  }

  // Reads the session and its owner on every request, so revocation and role changes are immediate.
  async resolve(accessToken: string): Promise<Auth | null> {
    const sessionId = await this.sessionIdOf(accessToken);
    if (!sessionId) return null;
    const session = await this.sessions.findOne({
      where: { id: sessionId, revokedAt: IsNull(), expiresAt: MoreThan(new Date()) },
      relations: { staff: true, customer: true },
    });
    if (session?.staff) {
      const { id, name, username, role } = session.staff;
      return { sessionId, kind: 'staff', staff: { id, name, username, role } };
    }
    if (session?.customer) {
      const { id, name } = session.customer;
      return { sessionId, kind: 'customer', customer: { id, name } };
    }
    return null;
  }

  private async sessionIdOf(accessToken: string) {
    try {
      return claims.parse(await this.jwt.verifyAsync(accessToken)).sid;
    } catch {
      return null;
    }
  }

  private async issue(
    sessionId: string,
    refreshToken: string | null,
    refreshMaxAgeMs: number,
  ): Promise<IssuedTokens> {
    const accessToken = await this.jwt.signAsync({ sid: sessionId });
    return { accessToken, refreshToken, refreshMaxAgeMs };
  }
}
