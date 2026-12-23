import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { verify } from '@node-rs/argon2';
import { Prisma, UserStatus } from '../generated/prisma/client';
import { randomUUID } from 'node:crypto';
import type { Environment } from '../common/environment';
import { apiError } from '../common/http';
import { DatabaseService } from '../database/database.module';
import { ProfilePresenter } from '../users/profile-presenter';
import { profileSelect } from '../users/user-profile';
import type { CredentialsDto, RegisterDto } from './auth.dto';
import { hashPassword } from './password';
import { TokensService } from './tokens.service';

const invalidCredentials = () => apiError(401, 'INVALID_CREDENTIALS', 'Email hoặc mật khẩu không đúng.');
const invalidSession = () => apiError(401, 'INVALID_SESSION', 'Phiên đăng nhập đã hết hiệu lực.');

@Injectable()
export class AuthService {
  constructor(
    private readonly db: DatabaseService,
    private readonly tokens: TokensService,
    private readonly config: ConfigService<Environment, true>,
    private readonly profiles: ProfilePresenter,
  ) {}

  async register({ email, fullName, password }: RegisterDto) {
    const passwordHash = await hashPassword(password);
    try {
      return await this.db.user.create({ data: { email, fullName, passwordHash }, select: profileSelect });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw apiError(409, 'EMAIL_IN_USE', 'Email này đã được đăng ký.');
      }
      throw error;
    }
  }

  async login({ email, password }: CredentialsDto, userAgent?: string) {
    const account = await this.db.user.findUnique({
      where: { email }, select: { ...profileSelect, passwordHash: true },
    });
    if (!account) {
      await hashPassword(password);
      throw invalidCredentials();
    }
    const { passwordHash, ...user } = account;
    if (!await verify(passwordHash, password) || user.status !== UserStatus.ACTIVE) {
      throw invalidCredentials();
    }

    const id = randomUUID();
    const expiry = new Date((Math.floor(Date.now() / 1000) + this.config.get('refreshTtl', { infer: true })) * 1000);
    const refreshToken = this.tokens.refresh(user.id, id, expiry);
    await this.db.$transaction(async (tx) => {
      // Serialize session creation with credential changes and recheck the verified snapshot.
      const [active] = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM users WHERE id = ${user.id}::uuid
          AND email = ${email} AND password_hash = ${passwordHash} AND status = 'ACTIVE'
        FOR UPDATE
      `;
      if (!active) throw invalidCredentials();
      await tx.session.create({
        data: {
          id, userId: user.id, refreshTokenHash: this.tokens.digest(refreshToken),
          expiresAt: expiry, userAgent: userAgent?.slice(0, 512),
        },
      });
    });
    return { refreshToken, expiry, data: { ...this.tokens.access(user.id, id), user: await this.profiles.present(user) } };
  }

  async refresh(token?: string) {
    const claims = this.tokens.verify(token, 'refresh');
    if (!claims || !token) throw invalidSession();

    const currentHash = this.tokens.digest(token);
    const session = await this.db.session.findUnique({
      where: { id: claims.sid },
      select: { expiresAt: true, user: { select: profileSelect } },
    });
    if (!session || session.expiresAt.getTime() <= Date.now() ||
        session.user.id !== claims.sub || session.user.status !== UserStatus.ACTIVE) {
      throw invalidSession();
    }

    const refreshToken = this.tokens.refresh(claims.sub, claims.sid, session.expiresAt);
    const result = await this.db.session.updateMany({
      where: {
        id: claims.sid, userId: claims.sub, revokedAt: null, expiresAt: { gt: new Date() },
        refreshTokenHash: currentHash, user: { status: UserStatus.ACTIVE },
      },
      data: { refreshTokenHash: this.tokens.digest(refreshToken) },
    });
    if (result.count !== 1) throw invalidSession();
    return {
      refreshToken, expiry: session.expiresAt,
      data: { ...this.tokens.access(claims.sub, claims.sid), user: await this.profiles.present(session.user) },
    };
  }

  async logout(token?: string) {
    const claims = this.tokens.verify(token, 'refresh');
    if (claims) {
      // A valid rotated cookie can still identify the session during a concurrent logout.
      await this.db.session.updateMany({
        where: { id: claims.sid, userId: claims.sub, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
  }
}
