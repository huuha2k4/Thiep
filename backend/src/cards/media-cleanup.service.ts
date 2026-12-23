import { Injectable } from '@nestjs/common';
import { apiError } from '../common/http';
import { DatabaseService } from '../database/database.module';
import { Prisma, type MediaAsset } from '../generated/prisma/client';
import { cardsTransaction } from './cards-transaction';
import { StorageService, uploadSeconds } from './storage.service';

@Injectable()
export class MediaCleanupService {
  constructor(private readonly db: DatabaseService, private readonly storage: StorageService) {}

  async enqueue(tx: Prisma.TransactionClient, userId: string, assets: MediaAsset[]) {
    if (assets.length === 0) return;
    await tx.mediaCleanupJob.createMany({
      data: assets.map((asset) => ({
        objectKey: asset.objectKey, userId, cardId: asset.cardId, mediaId: asset.id,
        // A previously issued PUT can recreate a deleted key until its signature expires.
        purgeAfter: new Date(asset.createdAt.getTime() + (uploadSeconds + 600) * 1000),
        nextAttemptAt: new Date(0),
      })),
    });
  }

  async run(scope: Pick<Prisma.MediaCleanupJobWhereInput, 'userId' | 'cardId' | 'mediaId'> = {}) {
    const jobs = await cardsTransaction(this.db, (tx) => tx.mediaCleanupJob.findMany({
      where: { ...scope, nextAttemptAt: { lte: new Date() } },
      orderBy: { nextAttemptAt: 'asc' },
      take: 1000,
    }));
    if (jobs.length === 0) return 0;
    let failed: Set<string | undefined>;
    try {
      failed = await this.storage.deleteObjects(jobs.map(({ objectKey }) => objectKey));
    } catch {
      failed = new Set(jobs.map(({ objectKey }) => objectKey));
    }

    const now = new Date();
    const removed: string[] = [];
    const errors: string[] = [];
    const deferred: string[] = [];
    for (const { objectKey, purgeAfter } of jobs) {
      if (failed.has(undefined) || failed.has(objectKey)) errors.push(objectKey);
      else if (purgeAfter > now) deferred.push(objectKey);
      else removed.push(objectKey);
    }
    await cardsTransaction(this.db, async (tx) => {
      if (deferred.length) {
        await tx.$executeRaw`
          UPDATE media_cleanup_jobs SET next_attempt_at = purge_after, last_failure_at = NULL
          WHERE object_key IN (${Prisma.join(deferred)})
        `;
      }
      await tx.mediaCleanupJob.deleteMany({ where: { objectKey: { in: removed } } });
      await tx.mediaCleanupJob.updateMany({ where: { objectKey: { in: errors } }, data: { lastFailureAt: now } });
    });
    if (errors.length > 0) {
      throw apiError(503, 'STORAGE_CLEANUP_PENDING', 'Đã gỡ dữ liệu thiệp. Việc dọn ảnh sẽ được thử lại.');
    }
    return jobs.length;
  }
}
