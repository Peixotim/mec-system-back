import { AccessCodeCipher } from './accessCodeCipher.js';

const cipher = new AccessCodeCipher(Buffer.alloc(32, 3));

it('encrypts the access code so it can be read back', () => {
  const value = cipher.encrypt('246810');
  expect(value).not.toContain('246810');
  expect(cipher.encrypt('246810')).not.toBe(value);
  expect(cipher.decrypt(value)).toBe('246810');
});

it('rejects a tampered value', () => {
  const [iv, tag, data] = cipher.encrypt('246810').split('.');
  const flipped = Buffer.from(data, 'base64url');
  flipped[0] ^= 1;
  expect(() => cipher.decrypt([iv, tag, flipped.toString('base64url')].join('.'))).toThrow();
});

it('rejects a shortened authentication tag', () => {
  const [iv, tag, data] = cipher.encrypt('246810').split('.');
  const short = Buffer.from(tag, 'base64url').subarray(0, 4).toString('base64url');
  expect(() => cipher.decrypt([iv, short, data].join('.'))).toThrow();
});

it('cannot be read with another key', () => {
  const other = new AccessCodeCipher(Buffer.alloc(32, 4));
  expect(() => other.decrypt(cipher.encrypt('246810'))).toThrow();
});
