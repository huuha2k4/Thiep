import 'reflect-metadata';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { isEmail } from 'class-validator';
import { AppModule } from '../app.module';
import { hashPassword } from '../auth/password';
import { DatabaseService } from '../database/database.module';
import { Role, UserStatus } from '../generated/prisma/client';

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: false, abortOnError: false });
  try {
    const email = String(process.env.ADMIN_EMAIL ?? '').trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD ?? '';
    const fullName = String(process.env.ADMIN_FULL_NAME || 'Quản trị Thiep').trim();
    const passwordLength = [...password].length;
    if (!isEmail(email) || email.length > 254 || passwordLength < 8 || passwordLength > 1024 ||
        [...fullName].length < 2 || [...fullName].length > 100) {
      console.error('Set ADMIN_EMAIL, ADMIN_PASSWORD (8–1024 characters) and a valid optional ADMIN_FULL_NAME.');
      process.exitCode = 1;
      return;
    }
    const db = app.get(DatabaseService);
    const existing = await db.user.findUnique({ where: { email }, select: { role: true, status: true } });
    if (existing) {
      if (existing.role === Role.ADMIN && existing.status === UserStatus.ACTIVE) {
        console.log('Admin account already exists. Its credentials were kept.');
      } else {
        console.error('This email is already assigned to an account. Use a new admin email.');
        process.exitCode = 1;
      }
      return;
    }
    await db.user.create({ data: { email, fullName, passwordHash: await hashPassword(password), role: Role.ADMIN } });
    console.log('Admin account created.');
  } finally {
    await app.close();
  }
}

void bootstrap().catch(() => {
  console.error('Admin bootstrap failed. Check database access and account configuration.');
  process.exitCode = 1;
});
