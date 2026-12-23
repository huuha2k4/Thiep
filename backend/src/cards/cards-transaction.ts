import { Prisma } from '../generated/prisma/client';
import type { DatabaseService } from '../database/database.module';

export function cardsTransaction<T>(
  db: DatabaseService,
  execute: (tx: Prisma.TransactionClient) => Promise<T>,
  isolationLevel: Prisma.TransactionIsolationLevel = Prisma.TransactionIsolationLevel.ReadCommitted,
) {
  return db.$transaction(async (tx) => {
    // Prisma's PostgreSQL adapter interprets the timestamp fields returned by the session as UTC.
    await tx.$executeRaw`SET LOCAL TIME ZONE 'UTC'`;
    return execute(tx);
  }, { isolationLevel });
}
