import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { MediaCleanupService } from './media-cleanup.service';

async function run() {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'], abortOnError: false });
  try {
    const processed = await app.get(MediaCleanupService).run();
    console.log('Processed media cleanup jobs:', processed);
  } finally {
    await app.close();
  }
}

void run().catch(() => {
  console.error('Some media cleanup jobs could not be processed. Check connectivity and retry.');
  process.exitCode = 1;
});
