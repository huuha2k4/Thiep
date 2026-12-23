import { Injectable, Logger } from '@nestjs/common';
import { verify } from '@node-rs/argon2';
import { randomUUID } from 'node:crypto';
import { hashPassword } from '../auth/password';
import { imageMimeTypes } from '../cards/christmas';
import { StorageService } from '../cards/storage.service';
import { apiError } from '../common/http';
import { DatabaseService } from '../database/database.module';
import { Prisma, UserStatus } from '../generated/prisma/client';
import { avatarKey, avatarReference, ProfilePresenter } from './profile-presenter';
import { profileSelect } from './user-profile';
import type { ChangePasswordDto, UpdateProfileDto } from './users.dto';

export const avatarMaxBytes = 2 * 1024 * 1024;
type AvatarFile = { buffer: Buffer; mimetype: string };
const unauthorized = () => apiError(401, 'UNAUTHORIZED', 'Vui lòng đăng nhập để tiếp tục.');
const changed = () => apiError(409, 'PROFILE_CHANGED', 'Thông tin tài khoản vừa thay đổi. Vui lòng thử lại.');

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly storage: StorageService,
    private readonly presenter: ProfilePresenter,
  ) {}

  async updateProfile(id: string, { fullName, email, currentPassword }: UpdateProfileDto) {
    if (fullName === undefined && email === undefined) {
      throw apiError(400, 'VALIDATION_ERROR', 'Nhập họ tên hoặc email cần cập nhật.');
    }
    const account = email === undefined ? undefined : await this.account(id);
    const emailChanged = account && email !== account.email;
    if (emailChanged) await this.requirePassword(account.passwordHash, currentPassword);
    try {
      const result = await this.db.user.update({
        where: {
          id, status: UserStatus.ACTIVE,
          ...(emailChanged ? { email: account.email, passwordHash: account.passwordHash } : {}),
        },
        data: { fullName, email: emailChanged ? email : undefined },
        select: profileSelect,
      });
      return this.presenter.present(result);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') throw apiError(409, 'EMAIL_IN_USE', 'Email này đã được đăng ký.');
        if (error.code === 'P2025') throw changed();
      }
      throw error;
    }
  }

  async changePassword(id: string, { currentPassword, newPassword }: ChangePasswordDto) {
    const account = await this.account(id);
    await this.requirePassword(account.passwordHash, currentPassword);
    if (newPassword === currentPassword) {
      throw apiError(400, 'PASSWORD_UNCHANGED', 'Mật khẩu mới phải khác mật khẩu hiện tại.');
    }
    const passwordHash = await hashPassword(newPassword);
    await this.db.$transaction(async (tx) => {
      const result = await tx.user.updateMany({
        where: { id, passwordHash: account.passwordHash, status: UserStatus.ACTIVE },
        data: { passwordHash },
      });
      if (!result.count) throw changed();
      await tx.$executeRaw`
        UPDATE sessions SET revoked_at = NOW(), updated_at = NOW()
        WHERE user_id = ${id}::uuid AND revoked_at IS NULL
      `;
    });
    return { reauthenticate: true };
  }

  async uploadAvatar(id: string, file?: AvatarFile) {
    if (!file?.buffer.length) throw apiError(400, 'VALIDATION_ERROR', 'Vui lòng chọn ảnh đại diện.');
    if (file.buffer.length > avatarMaxBytes) {
      throw apiError(413, 'IMAGE_TOO_LARGE', 'Ảnh đại diện tối đa 2 MB.');
    }
    if (!imageMimeTypes.some((type) => type === file.mimetype)) {
      throw apiError(422, 'INVALID_IMAGE', 'Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP.');
    }
    const bytes = await this.storage.normalizeAvatar(file.buffer, file.mimetype);
    const objectKey = 'avatars/' + id + '/' + randomUUID() + '.webp';
    const media = { objectKey, mimeType: 'image/webp' };
    let previous: string | undefined;
    let profile;
    try {
      await this.storage.put(media, bytes);
      profile = await this.db.$transaction(async (tx) => {
        const [current] = await tx.$queryRaw<{ avatarUrl: string | null }[]>`
          SELECT avatar_url AS "avatarUrl" FROM users
          WHERE id = ${id}::uuid AND status = 'ACTIVE' FOR UPDATE
        `;
        if (!current) throw unauthorized();
        previous = avatarKey({ id, avatarUrl: current.avatarUrl });
        return tx.user.update({
          where: { id }, data: { avatarUrl: avatarReference(objectKey) }, select: profileSelect,
        });
      });
    } catch (error) {
      // A loss of the database response can leave the transaction committed.
      const current = await this.db.user.findUnique({ where: { id }, select: { avatarUrl: true } }).catch(() => undefined);
      if (current !== undefined && current?.avatarUrl !== avatarReference(objectKey)) await this.remove(objectKey);
      throw error;
    }
    if (previous) await this.remove(previous);
    return this.presenter.present(profile);
  }

  private async account(id: string) {
    const account = await this.db.user.findUnique({
      where: { id, status: UserStatus.ACTIVE }, select: { email: true, passwordHash: true },
    });
    if (!account) throw unauthorized();
    return account;
  }

  private async requirePassword(passwordHash: string, password?: string) {
    if (!password || !await verify(passwordHash, password)) {
      throw apiError(400, 'INVALID_CURRENT_PASSWORD', 'Mật khẩu hiện tại không đúng.');
    }
  }

  private async remove(key: string) {
    try {
      if ((await this.storage.deleteObjects([key])).size === 0) return;
    } catch {
      // An unsuccessful deletion must not invalidate the selected avatar.
    }
    this.logger.warn('Avatar cleanup could not finish immediately.');
  }
}
