import { createHash, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import type { Request } from 'express';

const digest = (value: string) => createHash('sha256').update(value).digest();

// Behind the site every request comes from the site host, so it names the visitor in a header.
// Anyone can send headers: the name only counts together with the shared secret.
export function visitorAddress(request: Request, proxySecret: string | undefined) {
  const secret = request.get('x-proxy-secret');
  const visitor = request.get('x-visitor-ip') ?? '';
  const trusted = proxySecret && secret && timingSafeEqual(digest(secret), digest(proxySecret));
  return trusted && isIP(visitor) ? visitor : (request.ip ?? '');
}
