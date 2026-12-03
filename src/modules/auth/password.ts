import { randomUUID } from 'node:crypto';
import { argon2id, hash, verify } from 'argon2';

export const hashPassword = (password: string) => hash(password, { type: argon2id });

let decoy: Promise<string> | undefined;

// Checking a decoy keeps the answer time the same whether or not the account exists.
export async function verifyPassword(passwordHash: string | undefined, password: string) {
  if (passwordHash) return verify(passwordHash, password);
  decoy ??= hashPassword(randomUUID());
  await verify(await decoy, password);
  return false;
}
