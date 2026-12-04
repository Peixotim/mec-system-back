import { randomUUID } from 'node:crypto';
import { loadEnv } from '../src/config/env.js';
import { S3Storage } from '../src/storage/s3.storage.js';

// Runs against the Garage of docker compose.
describe('s3 storage', () => {
  const storage = new S3Storage(loadEnv(process.env).s3);

  it('stores, reads and removes a file', async () => {
    const key = `${randomUUID()}.png`;
    const bytes = Buffer.from('some bytes');
    await storage.put(key, bytes, 'image/png');
    expect(await storage.get(key)).toEqual(bytes);
    await storage.remove([key]);
    expect(await storage.get(key)).toBeNull();
  });

  it('answers null for a key never stored', async () => {
    expect(await storage.get(`${randomUUID()}.png`)).toBeNull();
  });
});
