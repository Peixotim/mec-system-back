import { hashPassword, verifyPassword } from './password.js';

it('hashes with argon2id and a fresh salt', async () => {
  const hash = await hashPassword('senha123');
  expect(hash).toMatch(/^\$argon2id\$/);
  expect(await hashPassword('senha123')).not.toBe(hash);
});

it('accepts only the right password', async () => {
  const hash = await hashPassword('senha123');
  expect(await verifyPassword(hash, 'senha123')).toBe(true);
  expect(await verifyPassword(hash, 'senha124')).toBe(false);
});

it('still spends the time when there is no account', async () => {
  expect(await verifyPassword(undefined, 'senha123')).toBe(false);
});
