import 'reflect-metadata';
import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import type { Request, Response, NextFunction } from 'express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { refreshCookie } from './auth/session-cookie';
import { csrfHeader } from './auth/auth.guards';
import type { Environment } from './common/environment';
import { ApiExceptionFilter, apiError, ResponseInterceptor } from './common/http';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: ['error', 'warn', 'log'],
  });
  const config = app.get<ConfigService<Environment, true>>(ConfigService);
  app.setGlobalPrefix('api/v1');
  app.set('trust proxy', config.get('trustProxy', { infer: true }) === 'loopback' ? 'loopback' : false);
  app.enableShutdownHooks();
  app.use(helmet({ strictTransportSecurity: config.get('production', { infer: true }) ? undefined : false }));
  app.use(cookieParser());
  const logger = new Logger('HTTP');
  app.use((request: Request, response: Response, next: NextFunction) => {
    response.setHeader('Cache-Control', 'private, no-store');
    response.on('finish', () => logger.log(request.method + ' ' + response.statusCode));
    next();
  });
  const origins = config.get('origins', { infer: true });
  app.enableCors({
    origin: origins, credentials: true, methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'Content-Type', csrfHeader],
    exposedHeaders: ['Retry-After'],
  });
  app.useGlobalPipes(new ValidationPipe({
    transform: true, whitelist: true, forbidNonWhitelisted: true,
    validationError: { target: false, value: false },
    exceptionFactory: () => apiError(400, 'VALIDATION_ERROR', 'Dữ liệu gửi lên không hợp lệ.'),
  }));
  app.useGlobalFilters(new ApiExceptionFilter());
  app.useGlobalInterceptors(new ResponseInterceptor());

  if (config.get('swagger', { infer: true })) {
    const { DocumentBuilder, SwaggerModule } = await import('@nestjs/swagger');
    const options = new DocumentBuilder()
      .setTitle('Thiep API').setVersion('1.0').addBearerAuth()
      .addCookieAuth(refreshCookie, { type: 'apiKey' }, 'refresh').build();
    SwaggerModule.setup('api/v1/docs', app, () => SwaggerModule.createDocument(app, options));
  }

  await app.listen(config.get('port', { infer: true }), config.get('host', { infer: true }));
}

void bootstrap().catch(() => {
  new Logger('Bootstrap').error('Application initialization failed. Check environment configuration and port.');
  process.exitCode = 1;
});
