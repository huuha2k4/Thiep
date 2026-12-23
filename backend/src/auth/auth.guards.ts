import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { UserStatus } from '../generated/prisma/client';
import type { Request, Response } from 'express';
import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
import type { Environment } from '../common/environment';
import { apiError } from '../common/http';
import { DatabaseService } from '../database/database.module';
import { profileSelect, type UserProfile } from '../users/user-profile';
import { TokensService } from './tokens.service';

export type UserRequest = Request & { user: UserProfile };
export const csrfHeader = 'x-thiep-request';

@Injectable()
export class BrowserRequestGuard implements CanActivate {
  constructor(private readonly config: ConfigService<Environment, true>) {}

  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Request>();
    const origin = request.get('origin');
    if (request.get(csrfHeader) !== '1' || (origin && !this.config.get('origins', { infer: true }).includes(origin))) {
      throw apiError(403, 'REQUEST_ORIGIN', 'Yêu cầu không được chấp nhận từ nguồn này.');
    }
    return true;
  }
}

const limits = { register: 10, login: 20, refresh: 120, logout: 30, profile: 10, password: 5, avatar: 10 };
const windowMs = 60_000;
export const AuthRate = Reflector.createDecorator<keyof typeof limits>();

@Injectable()
export class AuthRateGuard implements CanActivate {
  constructor(
    private readonly db: DatabaseService,
    private readonly config: ConfigService<Environment, true>,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Request>();
    const route = this.reflector.get(AuthRate, context.getHandler());
    const vercelIp = this.config.get('vercel', { infer: true }) && request.get('x-vercel-forwarded-for');
    const ip = vercelIp && isIP(vercelIp) ? vercelIp : request.ip ?? request.socket.remoteAddress ?? 'unknown';
    const scope = (request as Partial<UserRequest>).user?.id ?? ip;
    const key = route + ':' + createHash('sha256').update(scope).digest('hex');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + windowMs);
    const result = await this.db.$queryRaw<{ count: number; expires_at: Date }[]>`
      INSERT INTO rate_limits (key, request_count, expires_at)
      VALUES (${key}, 1, ${expiresAt})
      ON CONFLICT (key) DO UPDATE SET
        request_count = CASE WHEN rate_limits.expires_at <= ${now} THEN 1
                             ELSE LEAST(rate_limits.request_count + 1, ${limits[route] + 1}) END,
        expires_at = CASE WHEN rate_limits.expires_at <= ${now} THEN ${expiresAt}
                          ELSE rate_limits.expires_at END
      RETURNING request_count AS count, expires_at
    `;
    if (Math.random() < 0.01) {
      await this.db.$executeRaw`
        DELETE FROM rate_limits WHERE expires_at <= ${now} AND key IN (
          SELECT key FROM rate_limits WHERE expires_at <= ${now}
          ORDER BY expires_at LIMIT 500 FOR UPDATE SKIP LOCKED
        )
      `;
    }
    const [bucket] = result;
    if (bucket.count > limits[route]) {
      const response = context.switchToHttp().getResponse<Response>();
      response.setHeader('Retry-After', Math.max(1, Math.ceil((bucket.expires_at.getTime() - now.getTime()) / 1000)));
      throw apiError(429, 'RATE_LIMITED', 'Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau.');
    }
    return true;
  }
}

@Injectable()
export class JwtGuard implements CanActivate {
  constructor(private readonly db: DatabaseService, private readonly tokens: TokensService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<UserRequest>();
    const token = /^Bearer ([^\s]+)$/i.exec(request.get('authorization') ?? '')?.[1];
    const claims = this.tokens.verify(token, 'access');
    const session = claims && await this.db.session.findFirst({
      where: {
        id: claims.sid, userId: claims.sub, revokedAt: null,
        expiresAt: { gt: new Date() }, user: { status: UserStatus.ACTIVE },
      },
      select: { user: { select: profileSelect } },
    });
    if (!session) throw apiError(401, 'UNAUTHORIZED', 'Vui lòng đăng nhập để tiếp tục.');
    request.user = session.user;
    return true;
  }
}
