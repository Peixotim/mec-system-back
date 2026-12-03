import type { Request } from 'express';
import type { Role } from '../../common/domain/permissions.js';

export type StaffProfile = { id: string; name: string; username: string; role: Role };
export type CustomerProfile = { id: string; name: string };

export type Identity =
  { kind: 'staff'; staff: StaffProfile } | { kind: 'customer'; customer: CustomerProfile };

export type Auth = Identity & { sessionId: string };

export type AuthenticatedRequest = Request & { auth?: Auth };

export type SessionOwner = { staffId: string } | { customerId: string };

export type IssuedTokens = {
  accessToken: string;
  refreshToken: string | null;
  refreshMaxAgeMs: number;
};
