import { parseMusicCatalog } from './music-catalog';

function option(env: Record<string, unknown>, key: string, values: string[], fallback: string) {
  const value = String(env[key] ?? fallback);
  if (!values.includes(value)) throw new Error(key + ' has an invalid value');
  return value;
}

function integer(env: Record<string, unknown>, key: string, fallback: number, min: number, max: number) {
  const raw = String(env[key] ?? fallback);
  const value = Number(raw);
  if (!/^\d+$/.test(raw) || value < min || value > max) throw new Error(key + ' has an invalid value');
  return value;
}

function postgresUrl(value: unknown) {
  try {
    const url = new URL(String(value));
    if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname || url.pathname.length < 2) throw new Error();
    return url.toString();
  } catch {
    throw new Error('DATABASE_URL must be a PostgreSQL connection string');
  }
}

export function validateEnvironment(env: Record<string, unknown>) {
  const mode = option(env, 'NODE_ENV', ['development', 'test', 'production'], 'development');
  const production = mode === 'production';
  const accessSecret = String(env.JWT_ACCESS_SECRET ?? '');
  const refreshSecret = String(env.JWT_REFRESH_SECRET ?? '');
  if (Buffer.byteLength(accessSecret) < 32 || Buffer.byteLength(refreshSecret) < 32 || accessSecret === refreshSecret) {
    throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be distinct and at least 32 bytes long');
  }

  const origins = String(env.CORS_ORIGINS ?? (production ? '' : 'http://localhost:5173,http://localhost:3000'))
    .split(',').map((item) => item.trim()).filter(Boolean);
  for (const origin of origins) {
    try {
      const url = new URL(origin);
      if (url.origin !== origin || !['http:', 'https:'].includes(url.protocol) ||
          (production && url.protocol !== 'https:')) throw new Error();
    } catch {
      throw new Error('CORS_ORIGINS must contain exact HTTP(S) origins, with HTTPS in production');
    }
  }
  if (origins.length === 0) throw new Error('CORS_ORIGINS must contain at least one origin');

  const sameSite = option(env, 'COOKIE_SAME_SITE', ['lax', 'strict', 'none'], 'lax') as 'lax' | 'strict' | 'none';
  if (sameSite === 'none' && !production) throw new Error('COOKIE_SAME_SITE=none requires production HTTPS');

  const accessTtl = integer(env, 'JWT_ACCESS_TTL_SECONDS', 900, 1, 86_400);
  const refreshTtl = integer(env, 'JWT_REFRESH_TTL_SECONDS', 604_800, 2, 7_776_000);
  if (accessTtl >= refreshTtl) throw new Error('JWT_REFRESH_TTL_SECONDS must exceed JWT_ACCESS_TTL_SECONDS');

  const storageEndpoint = String(env.AWS_ENDPOINT_URL ?? '').trim();
  const musicUrl = String(env.CHRISTMAS_MUSIC_URL ?? '').trim();
  for (const [key, value] of [['AWS_ENDPOINT_URL', storageEndpoint], ['CHRISTMAS_MUSIC_URL', musicUrl]]) {
    if (!value) continue;
    const url = URL.parse(value);
    if (!url || url.username || url.password || (url.protocol !== 'https:' &&
        !(key === 'AWS_ENDPOINT_URL' && mode === 'test' && url.protocol === 'http:' && url.hostname === '127.0.0.1'))) {
      throw new Error(key + ' must be an HTTPS URL');
    }
  }

  return {
    mode, production, origins, sameSite, accessTtl, refreshTtl, accessSecret, refreshSecret,
    databaseUrl: postgresUrl(env.DATABASE_URL),
    poolMax: integer(env, 'DB_POOL_MAX', 2, 1, 20),
    port: integer(env, 'PORT', 3000, 1, 65535),
    host: String(env.HOST ?? (env.VERCEL === '1' ? '0.0.0.0' : '127.0.0.1')),
    trustProxy: option(env, 'TRUST_PROXY', ['false', 'loopback'], 'false'),
    vercel: env.VERCEL === '1',
    swagger: option(env, 'SWAGGER_ENABLED', ['true', 'false'], String(!production)) === 'true',
    storage: {
      endpoint: storageEndpoint,
      accessKeyId: String(env.AWS_ACCESS_KEY_ID ?? '').trim(),
      secretAccessKey: String(env.AWS_SECRET_ACCESS_KEY ?? '').trim(),
      region: String(env.AWS_REGION || 'auto'),
      bucket: String(env.TIGRIS_BUCKET_NAME || 'thiep-storage'),
    },
    musicCatalog: parseMusicCatalog(String(env.MUSIC_CATALOG_JSON ?? '').trim(), musicUrl),
  };
}

export type Environment = ReturnType<typeof validateEnvironment>;
