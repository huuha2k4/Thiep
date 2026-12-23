import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ProfilePresenterModule } from '../users/profile-presenter';
import { AuthController } from './auth.controller';
import { AuthRateGuard, BrowserRequestGuard, JwtGuard } from './auth.guards';
import { AuthService } from './auth.service';
import { TokensService } from './tokens.service';

@Module({
  imports: [JwtModule.register({}), ProfilePresenterModule],
  providers: [AuthService, TokensService, AuthRateGuard, BrowserRequestGuard, JwtGuard],
  controllers: [AuthController],
  exports: [JwtGuard, TokensService, AuthRateGuard],
})
export class AuthModule {}
