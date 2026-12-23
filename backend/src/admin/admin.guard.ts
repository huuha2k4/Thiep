import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { UserRequest } from '../auth/auth.guards';
import { apiError } from '../common/http';
import { Role } from '../generated/prisma/client';

@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    if (context.switchToHttp().getRequest<UserRequest>().user?.role !== Role.ADMIN) {
      throw apiError(403, 'ADMIN_REQUIRED', 'Cần tài khoản quản trị để thực hiện thao tác này.');
    }
    return true;
  }
}
