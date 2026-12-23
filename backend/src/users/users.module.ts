import { Body, Controller, Get, Module, Patch, Post, Req, Res, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { AuthRate, AuthRateGuard, JwtGuard, type UserRequest } from '../auth/auth.guards';
import { AuthModule } from '../auth/auth.module';
import { refreshCookie, refreshCookieOptions } from '../auth/session-cookie';
import { StorageModule } from '../cards/storage.module';
import type { Environment } from '../common/environment';
import { ApiData, ApiErrors } from '../common/openapi';
import { ProfilePresenter, ProfilePresenterModule } from './profile-presenter';
import { UserProfile } from './user-profile';
import { ChangePasswordDto, PasswordChanged, UpdateProfileDto } from './users.dto';
import { UsersService, avatarMaxBytes } from './users.service';

@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('users')
class UsersController {
  constructor(
    private readonly users: UsersService,
    private readonly profiles: ProfilePresenter,
    private readonly config: ConfigService<Environment, true>,
  ) {}

  @Get('me')
  @ApiData(UserProfile)
  @ApiErrors(401, 500)
  me(@Req() request: UserRequest) {
    return this.profiles.present(request.user);
  }

  @Patch('me')
  @AuthRate('profile')
  @UseGuards(AuthRateGuard)
  @ApiOperation({ summary: 'Cập nhật họ tên hoặc email tài khoản hiện tại' })
  @ApiData(UserProfile)
  @ApiErrors(400, 401, 409, 429)
  update(@Req() request: UserRequest, @Body() body: UpdateProfileDto) {
    return this.users.updateProfile(request.user.id, body);
  }

  @Post('me/avatar')
  @AuthRate('avatar')
  @UseGuards(AuthRateGuard)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: avatarMaxBytes + 1, files: 1, fields: 0, parts: 2 } }))
  @ApiOperation({ summary: 'Tải ảnh đại diện lên Tigris' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', required: ['file'], properties: { file: { type: 'string', format: 'binary' } } } })
  @ApiData(UserProfile, 201)
  @ApiErrors(400, 401, 413, 422, 429, 503)
  uploadAvatar(@Req() request: UserRequest, @UploadedFile() file?: { mimetype: string; buffer: Buffer }) {
    return this.users.uploadAvatar(request.user.id, file);
  }

  @Patch('me/password')
  @AuthRate('password')
  @UseGuards(AuthRateGuard)
  @ApiOperation({ summary: 'Đổi mật khẩu và thu hồi các phiên đăng nhập' })
  @ApiData(PasswordChanged)
  @ApiErrors(400, 401, 409, 429)
  async changePassword(
    @Req() request: UserRequest, @Body() body: ChangePasswordDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.users.changePassword(request.user.id, body);
    response.clearCookie(refreshCookie, refreshCookieOptions(this.config));
    return result;
  }
}

@Module({
  imports: [AuthModule, StorageModule, ProfilePresenterModule],
  controllers: [UsersController],
  providers: [UsersService],
})
export class UsersModule {}
