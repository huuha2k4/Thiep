import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { isUUID } from 'class-validator';
import { createHash, randomUUID } from 'node:crypto';
import type { Environment } from '../common/environment';

type TokenKind = 'access' | 'refresh';
interface Claims { sub: string; sid: string; kind: TokenKind; exp: number; }

const issuer = 'thiep';
const audience = 'thiep-web';

@Injectable()
export class TokensService {
  constructor(private readonly jwt: JwtService, private readonly config: ConfigService<Environment, true>) {}

  access(userId: string, sessionId: string) {
    const expiresIn = this.config.get('accessTtl', { infer: true });
    const accessToken = this.jwt.sign({ sub: userId, sid: sessionId, kind: 'access' }, {
      algorithm: 'HS256', issuer, audience, expiresIn,
      secret: this.config.get('accessSecret', { infer: true }),
    });
    return { accessToken, expiresIn };
  }

  refresh(userId: string, sessionId: string, expiry: Date) {
    return this.jwt.sign({
      sub: userId, sid: sessionId, kind: 'refresh', exp: Math.floor(expiry.getTime() / 1000),
    }, {
      algorithm: 'HS256', issuer, audience, jwtid: randomUUID(),
      secret: this.config.get('refreshSecret', { infer: true }),
    });
  }

  verify(token: string | undefined, kind: TokenKind): Claims | null {
    if (!token || token.length > 2048) return null;
    try {
      const claims = this.jwt.verify<Claims>(token, {
        algorithms: ['HS256'], issuer, audience,
        secret: this.config.get(kind === 'access' ? 'accessSecret' : 'refreshSecret', { infer: true }),
      });
      return claims.kind === kind && isUUID(claims.sub, '4') && isUUID(claims.sid, '4') &&
        Number.isInteger(claims.exp) ? claims : null;
    } catch {
      return null;
    }
  }

  digest(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }
}
