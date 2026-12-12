import { z } from 'zod';

/**
 * Runtime environment validation.
 *
 * The schema is intentionally permissive for local development, but production
 * boot/requests fail closed with a clear (non-secret) error when required
 * configuration is missing.
 */

const booleanString = z.enum(['true', 'false']).optional();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  USE_LOCAL_DATA: booleanString,
  MONGODB_URI: z.string().trim().optional(),
  AUTH_SECRET: z.string().optional(),
  NEXTAUTH_SECRET: z.string().optional(),
  AUTH_GOOGLE_ID: z.string().optional(),
  AUTH_GOOGLE_SECRET: z.string().optional(),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_REDIRECT_URI: z.string().optional(),
  GOOGLE_REFRESH_TOKEN: z.string().optional(),
  GOOGLE_ACCESS_TOKEN: z.string().optional(),
  GOOGLE_DRIVE_ROOT_FOLDER_ID: z.string().optional(),
  GOOGLE_SHEETS_DEFAULT_ID: z.string().optional(),
  ENCRYPTION_SECRET: z.string().optional(),
  PUBLIC_API_BASE_URL: z.string().optional(),
  NEXT_PUBLIC_APP_URL: z.string().optional(),
  ALLOWED_PUBLIC_ORIGINS: z.string().optional(),
  UPLOAD_MAX_BYTES: z.string().optional(),
  INITIAL_ADMIN_EMAILS: z.string().optional(),
  SIGNUP_DEFAULT_ROLE: z.enum(['ADMIN', 'EDITOR', 'VIEWER']).optional(),
  SEED_USER_PASSWORD: z.string().optional(),
  ALLOW_DEV_ADMIN: booleanString,
});

export type AppEnv = z.infer<typeof envSchema>;

let cachedEnv: AppEnv | null = null;

/** Parses and caches the environment. Throws on malformed values. */
export function getEnv(): AppEnv {
  if (cachedEnv) {
    return cachedEnv;
  }

  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}

export function isProduction(): boolean {
  return getEnv().NODE_ENV === 'production';
}

/** Mirrors the storage-mode heuristic used by the DB layer. */
export function isLocalDataMode(): boolean {
  const env = getEnv();
  if (env.USE_LOCAL_DATA === 'true') return true;
  if (env.USE_LOCAL_DATA === 'false') return false;
  if (env.NODE_ENV === 'production') return false;

  const uri = env.MONGODB_URI;
  return !uri || uri === 'local' || uri.includes('localhost:27017');
}

function isRemoteMongoUri(uri?: string): boolean {
  if (!uri) return false;
  if (uri === 'local') return false;
  if (uri.includes('localhost:27017') || uri.includes('127.0.0.1')) return false;
  return true;
}

/**
 * Validates production-required configuration. No-op outside production so
 * local development and builds remain frictionless.
 */
export function assertRuntimeEnv(options: { requireGoogle?: boolean } = {}): AppEnv {
  const env = getEnv();
  if (env.NODE_ENV !== 'production') {
    return env;
  }

  const missing: string[] = [];

  if (!env.AUTH_SECRET && !env.NEXTAUTH_SECRET) {
    missing.push('AUTH_SECRET');
  }
  if (!isLocalDataMode() && !isRemoteMongoUri(env.MONGODB_URI)) {
    missing.push('MONGODB_URI');
  }
  if (!env.ENCRYPTION_SECRET) {
    missing.push('ENCRYPTION_SECRET');
  }
  if (options.requireGoogle) {
    if (!env.GOOGLE_CLIENT_ID && !env.AUTH_GOOGLE_ID) {
      missing.push('GOOGLE_CLIENT_ID');
    }
    if (!env.GOOGLE_CLIENT_SECRET && !env.AUTH_GOOGLE_SECRET) {
      missing.push('GOOGLE_CLIENT_SECRET');
    }
  }

  if (missing.length > 0) {
    throw new Error(
      `Missing required production environment variables: ${Array.from(new Set(missing)).join(', ')}`
    );
  }

  return env;
}
