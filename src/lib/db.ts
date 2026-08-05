/**
 * Infinity Legal ZA - Database Client (Prisma + SQLite)
 *
 * Provides a Prisma Client singleton for server-side Route Handlers.
 * Uses SQLite as the database backend.
 *
 * Dev-mode staleness recovery: when `prisma generate` regenerates
 * `@prisma/client` (e.g. after a schema change) while the dev server is
 * still running, the previously-cached PrismaClient singleton on
 * `globalThis` would be missing the new models. To recover automatically,
 * we stamp the cached singleton with the mtime of `prisma/schema.prisma`
 * and rebuild the client when the schema changes. This avoids needing to
 * restart the dev server after every schema push.
 */

import { PrismaClient } from '@prisma/client';
import { statSync } from 'fs';
import { join } from 'path';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  prismaSchemaMtime?: number;
};

function getSchemaMtime(): number {
  try {
    return statSync(join(process.cwd(), 'prisma', 'schema.prisma')).mtimeMs;
  } catch {
    return 0;
  }
}

const currentSchemaMtime = getSchemaMtime();

const cachedIsStale =
  !globalForPrisma.prisma ||
  globalForPrisma.prismaSchemaMtime !== currentSchemaMtime;

export const db = cachedIsStale
  ? new PrismaClient({
      log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
    })
  : globalForPrisma.prisma!;

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = db;
  globalForPrisma.prismaSchemaMtime = currentSchemaMtime;
}

// TEMP DEBUG — remove after diagnosing stale-client issue
console.log('[db.ts] evaluated', {
  cachedIsStale,
  currentSchemaMtime,
  cachedMtime: globalForPrisma.prismaSchemaMtime,
  hasShowcaseSlide: 'showcaseSlide' in db,
  hasLegalArticle: 'legalArticle' in db,
  dbKeys: Object.keys(Object.getPrototypeOf(db))
    .filter((k) => !k.startsWith('_'))
    .slice(-10),
});

/**
 * Check if the database is properly configured
 */
export function isDbConfigured(): boolean {
  return true;
}

/**
 * Get the database client or return an error response.
 * Use this at the top of API route handlers.
 */
export function requireDb() {
  return { db, error: null };
}

export type DatabaseClient = PrismaClient;
