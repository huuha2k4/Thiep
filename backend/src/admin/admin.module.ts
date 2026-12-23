import {
  Body, Controller, Get, Module, Param, ParseUUIDPipe, Patch, Post, Query,
  UploadedFile, UseGuards, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { JwtGuard } from '../auth/auth.guards';
import { AuthModule } from '../auth/auth.module';
import { cardsTransaction } from '../cards/cards-transaction';
import { apiError } from '../common/http';
import { ApiErrors } from '../common/openapi';
import { DatabaseService } from '../database/database.module';
import { Prisma, Role, UserStatus } from '../generated/prisma/client';
import { MusicLibraryModule } from '../music/music-library.module';
import { MusicLibraryService, musicMaxBytes } from '../music/music-library.service';
import { AdminGuard } from './admin.guard';
import { AdminUserQuery, MusicUpdateDto, MusicUploadDto, UserStatusDto } from './admin.dto';

const adminUserSelect = {
  id: true, email: true, fullName: true, role: true, status: true, createdAt: true,
} satisfies Prisma.UserSelect;

@ApiTags('Admin')
@ApiBearerAuth()
@ApiErrors(400, 401, 403, 404, 413, 422, 503)
@UseGuards(JwtGuard, AdminGuard)
@Controller('admin')
class AdminController {
  constructor(private readonly db: DatabaseService, private readonly music: MusicLibraryService) {}

  @Get('users')
  async users(@Query() { search, status, limit, offset }: AdminUserQuery) {
    const where: Prisma.UserWhereInput = { status, ...(search ? { OR: [
      { email: { contains: search, mode: 'insensitive' } },
      { fullName: { contains: search, mode: 'insensitive' } },
    ] } : {}) };
    const [items, total] = await cardsTransaction(this.db, (tx) => Promise.all([
      tx.user.findMany({
        where, select: adminUserSelect, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: limit, skip: offset,
      }),
      tx.user.count({ where }),
    ]), Prisma.TransactionIsolationLevel.RepeatableRead);
    return { items, total, limit, offset };
  }

  @Patch('users/:id/status')
  status(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() { status }: UserStatusDto) {
    return cardsTransaction(this.db, async (tx) => {
      const changed = await tx.user.updateMany({ where: { id, role: Role.USER }, data: { status } });
      if (!changed.count) {
        if (await tx.user.count({ where: { id } })) {
          throw apiError(403, 'ADMIN_PROTECTED', 'Tài khoản quản trị được bảo vệ.');
        }
        throw apiError(404, 'NOT_FOUND', 'Không tìm thấy tài khoản.');
      }
      if (status === UserStatus.DISABLED) {
        await tx.$executeRaw`
          UPDATE sessions SET revoked_at = NOW(), updated_at = NOW()
          WHERE user_id = ${id}::uuid AND revoked_at IS NULL
        `;
      }
      return tx.user.findUniqueOrThrow({ where: { id }, select: adminUserSelect });
    });
  }

  @Get('music')
  tracks() {
    return this.music.adminList();
  }

  @Post('music')
  @UseInterceptors(FileInterceptor('file', {
    limits: { fileSize: musicMaxBytes + 1, files: 1, fields: 1, fieldSize: 1024, parts: 3 },
  }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: {
    type: 'object', required: ['file', 'label'],
    properties: { file: { type: 'string', format: 'binary' }, label: { type: 'string' } },
  } })
  uploadMusic(@Body() { label }: MusicUploadDto, @UploadedFile() file?: { buffer: Buffer }) {
    return this.music.upload(label, file);
  }

  @Patch('music/:key')
  updateMusic(@Param('key') key: string, @Body() body: MusicUpdateDto) {
    return this.music.update(key, body);
  }
}

@Module({
  imports: [AuthModule, MusicLibraryModule],
  controllers: [AdminController],
  providers: [AdminGuard],
})
export class AdminModule {}
