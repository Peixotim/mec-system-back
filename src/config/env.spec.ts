import { loadEnv } from './env.js';

const valid = {
  DATABASE_URL: 'postgres://user:pass@localhost:5432/db',
  JWT_SECRET: 'x'.repeat(32),
  ACCESS_CODE_KEY: Buffer.alloc(32, 1).toString('base64'),
  APP_ORIGINS: 'http://a.test',
  S3_ENDPOINT: 'http://localhost:3900',
  S3_BUCKET: 'workshop',
  S3_ACCESS_KEY: 'key',
  S3_SECRET_KEY: 'secret',
};

describe('loadEnv', () => {
  it('rejects a short JWT secret', () => {
    expect(() => loadEnv({ ...valid, JWT_SECRET: 'short' })).toThrow('JWT_SECRET');
  });

  it('rejects an access code key that is not 32 bytes', () => {
    expect(() => loadEnv({ ...valid, ACCESS_CODE_KEY: 'YWJj' })).toThrow('ACCESS_CODE_KEY');
  });

  it('splits origins and defaults the port', () => {
    const env = loadEnv({ ...valid, APP_ORIGINS: 'http://a.test, https://b.test' });
    expect(env.appOrigins).toEqual(['http://a.test', 'https://b.test']);
    expect(env.port).toBe(3333);
    expect(env.accessCodeKey).toHaveLength(32);
  });

  it('never prints a rejected value', () => {
    expect(() => loadEnv({ ...valid, JWT_SECRET: 'leaked-value' })).not.toThrow(/leaked-value/);
  });

  it('documents the API outside production only, unless told otherwise', () => {
    expect(loadEnv(valid).swaggerEnabled).toBe(true);
    expect(loadEnv({ ...valid, NODE_ENV: 'production' }).swaggerEnabled).toBe(false);
    expect(
      loadEnv({ ...valid, NODE_ENV: 'production', SWAGGER_ENABLED: 'true' }).swaggerEnabled,
    ).toBe(true);
    expect(loadEnv({ ...valid, SWAGGER_ENABLED: 'false' }).swaggerEnabled).toBe(false);
  });

  it.each(['JWT_SECRET', 'ACCESS_CODE_KEY'])('refuses the development %s in production', (name) => {
    const development = {
      JWT_SECRET: 'development-only-jwt-secret-0123456789',
      ACCESS_CODE_KEY: Buffer.from('development-only-key-32-bytes!!!').toString('base64'),
    };
    const source = {
      ...valid,
      NODE_ENV: 'production',
      [name]: development[name as keyof typeof development],
    };
    expect(() => loadEnv(source)).toThrow(name);
  });
});
