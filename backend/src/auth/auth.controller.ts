import { Body, Controller, HttpCode, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiCookieAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import type { Environment } from '../common/environment';
import { ApiData, ApiErrors } from '../common/openapi';
import { UserProfile } from '../users/user-profile';
import { AccessResult, CredentialsDto, RegisterDto, SignOutResult } from './auth.dto';
import { AuthRate, AuthRateGuard, BrowserRequestGuard, csrfHeader } from './auth.guards';
import { AuthService } from './auth.service';

import { refreshCookie, refreshCookieOptions } from './session-cookie';

@ApiTags('Auth')
@ApiHeader({ name: csrfHeader, required: true, schema: { type: 'string', default: '1' } })
@ApiErrors(403, 429, 500)
@UseGuards(BrowserRequestGuard, AuthRateGuard)
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService, private readonly config: ConfigService<Environment, true>) {}

  @Post('register')
  @AuthRate('register')
  @ApiOperation({ summary: 'Đăng ký tài khoản' })
  @ApiData(UserProfile, 201)
  @ApiErrors(400, 409)
  register(@Body() body: RegisterDto) {
    return this.auth.register(body);
  }

  @Post('login')
  @AuthRate('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Đăng nhập và đặt cookie refresh' })
  @ApiData(AccessResult)
  @ApiErrors(400, 401)
  async login(@Body() body: CredentialsDto, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const result = await this.auth.login(body, request.get('user-agent'));
    response.cookie(refreshCookie, result.refreshToken, { ...refreshCookieOptions(this.config), expires: result.expiry });
    return result.data;
  }

  @Post('refresh')
  @AuthRate('refresh')
  @HttpCode(200)
  @ApiCookieAuth('refresh')
  @ApiOperation({ summary: 'Làm mới access token và xoay vòng cookie refresh' })
  @ApiData(AccessResult)
  @ApiErrors(401)
  async refresh(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const result = await this.auth.refresh(request.cookies[refreshCookie] as string | undefined);
    response.cookie(refreshCookie, result.refreshToken, { ...refreshCookieOptions(this.config), expires: result.expiry });
    return result.data;
  }

  @Post('logout')
  @AuthRate('logout')
  @HttpCode(200)
  @ApiCookieAuth('refresh')
  @ApiOperation({ summary: 'Thu hồi phiên đăng nhập và xóa cookie' })
  @ApiData(SignOutResult)
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    await this.auth.logout(request.cookies[refreshCookie] as string | undefined);
    response.clearCookie(refreshCookie, refreshCookieOptions(this.config));
    return { loggedOut: true };
  }

}
