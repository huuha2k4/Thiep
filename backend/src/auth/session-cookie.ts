import type { ConfigService } from '@nestjs/config';
import type { CookieOptions } from 'express';
import type { Environment } from '../common/environment';

export const refreshCookie = 'thiep_refresh';

export function refreshCookieOptions(config: ConfigService<Environment, true>): CookieOptions {
  return {
    httpOnly: true, secure: config.get('production', { infer: true }),
    sameSite: config.get('sameSite', { infer: true }), path: '/api/v1/auth',
  };
}
