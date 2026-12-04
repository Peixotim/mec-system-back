import { existsSync } from 'node:fs';
import { z } from 'zod';

const developmentMarker = 'development-only';

const origins = z
  .string()
  .transform((value) => value.split(',').map((origin) => origin.trim()))
  .pipe(
    z.array(
      z
        .url({ protocol: /^https?$/ })
        .refine((origin) => new URL(origin).origin === origin, 'use only scheme, host and port'),
    ),
  );

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(3333),
    TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    JWT_SECRET: z.string().min(32),
    ACCESS_CODE_KEY: z
      .string()
      .transform((value) => Buffer.from(value, 'base64'))
      .refine((key) => key.length === 32, 'must be 32 bytes in base64'),
    APP_ORIGINS: origins,
    PROXY_SECRET: z.string().min(32).optional(),
    SWAGGER_ENABLED: z.enum(['true', 'false']).optional(),
    S3_ENDPOINT: z.url({ protocol: /^https?$/ }),
    S3_REGION: z.string().min(1).default('garage'),
    S3_BUCKET: z.string().min(1),
    S3_ACCESS_KEY: z.string().min(1),
    S3_SECRET_KEY: z.string().min(1),
    // Read only while nobody is registered, and validated then.
    OWNER_NAME: z.string().default(''),
    OWNER_USERNAME: z.string().default(''),
    OWNER_PASSWORD: z.string().default(''),
  })
  .superRefine((value, context) => {
    if (value.NODE_ENV !== 'production') return;
    const secrets = { JWT_SECRET: value.JWT_SECRET, ACCESS_CODE_KEY: value.ACCESS_CODE_KEY };
    for (const [name, secret] of Object.entries(secrets)) {
      if (secret.toString().startsWith(developmentMarker)) {
        context.addIssue({ code: 'custom', path: [name], message: 'generate a production secret' });
      }
    }
  });

export function loadEnv(source: NodeJS.ProcessEnv) {
  const result = schema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues.map(
      (issue) => `${issue.path.join('.')}: ${issue.message}`,
    );
    throw new Error(`Invalid environment. ${problems.join('; ')}`);
  }
  const value = result.data;
  return {
    nodeEnv: value.NODE_ENV,
    port: value.PORT,
    trustProxy: value.TRUST_PROXY,
    databaseUrl: value.DATABASE_URL,
    jwtSecret: value.JWT_SECRET,
    accessCodeKey: value.ACCESS_CODE_KEY,
    appOrigins: value.APP_ORIGINS,
    proxySecret: value.PROXY_SECRET,
    swaggerEnabled: value.SWAGGER_ENABLED
      ? value.SWAGGER_ENABLED === 'true'
      : value.NODE_ENV !== 'production',
    s3: {
      endpoint: value.S3_ENDPOINT,
      region: value.S3_REGION,
      bucket: value.S3_BUCKET,
      accessKey: value.S3_ACCESS_KEY,
      secretKey: value.S3_SECRET_KEY,
    },
    owner: {
      name: value.OWNER_NAME,
      username: value.OWNER_USERNAME,
      password: value.OWNER_PASSWORD,
    },
  };
}

export type Env = ReturnType<typeof loadEnv>;

// Variables already set in the process win over the ones in the file.
export function readEnv(): Env {
  if (existsSync('.env')) process.loadEnvFile('.env');
  return loadEnv(process.env);
}
