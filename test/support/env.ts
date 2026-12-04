export const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ?? 'postgres://workshop:workshop@localhost:5433/workshopTest';

export const testProxySecret = 'test-only-proxy-secret-0123456789-abcdef';

Object.assign(process.env, {
  NODE_ENV: 'test',
  DATABASE_URL: testDatabaseUrl,
  JWT_SECRET: 'test-only-jwt-secret-0123456789-abcdef',
  ACCESS_CODE_KEY: Buffer.alloc(32, 7).toString('base64'),
  APP_ORIGINS: 'http://localhost:3000',
  PROXY_SECRET: testProxySecret,
  S3_ENDPOINT: 'http://localhost:3900',
  S3_REGION: 'garage',
  S3_BUCKET: 'workshop',
  S3_ACCESS_KEY: 'GK000000000000000000000000',
  S3_SECRET_KEY: '0'.repeat(64),
  // Keeps the owner of a local .env file out of the tests.
  OWNER_NAME: '',
  OWNER_USERNAME: '',
  OWNER_PASSWORD: '',
});
