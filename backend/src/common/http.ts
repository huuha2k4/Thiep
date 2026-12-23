import {
  ArgumentsHost, CallHandler, Catch, ExceptionFilter, ExecutionContext,
  HttpException, Injectable, Logger, NestInterceptor,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { map } from 'rxjs';

export function apiError(status: number, code: string, message: string) {
  return new HttpException({ code, message }, status);
}

@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler) {
    return next.handle().pipe(map((data: unknown) => ({ data })));
  }
}

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();
    if (response.headersSent) return;
    const databaseUnavailable = exception && typeof exception === 'object' && 'code' in exception &&
      ['P1001', 'P1002', 'P1008', 'P1017', 'P2024'].includes(String(exception.code));
    const status = exception instanceof HttpException ? exception.getStatus() : databaseUnavailable ? 503 : 500;
    if (status >= 500) {
      const code = exception && typeof exception === 'object' && 'code' in exception &&
        typeof exception.code === 'string' && /^P\d{4}$/.test(exception.code) ? ' ' + exception.code : '';
      this.logger.error(request.method + ' returned ' + status + ' (' +
        (exception instanceof Error ? exception.constructor.name : 'UnknownError') + code + ')');
    }

    const body = exception instanceof HttpException ? exception.getResponse() : undefined;
    const payload = typeof body === 'object' ? body as { code?: string; message?: string | string[] } : {};
    const storageError = status === 503 &&
      (payload.code === 'STORAGE_UNAVAILABLE' || payload.code === 'STORAGE_CLEANUP_PENDING');
    const code = status >= 500 && !storageError ? (status === 503 ? 'SERVICE_UNAVAILABLE' : 'INTERNAL_ERROR')
      : payload.code ?? (status === 404 ? 'NOT_FOUND' : 'REQUEST_ERROR');
    const message = status >= 500 && !storageError ? 'Dịch vụ tạm thời không khả dụng.'
      : typeof payload.message === 'string' ? payload.message
        : status === 404 ? 'Không tìm thấy tài nguyên.' : 'Yêu cầu không hợp lệ.';
    response.status(status).json({ error: { code, message } });
  }
}
