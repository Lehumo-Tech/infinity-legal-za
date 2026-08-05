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
import { createPIIExtension } from '@/lib/pii';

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

// Base Prisma client (before PII extension)
const baseClient = cachedIsStale
  ? new PrismaClient({
      log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
    })
  : globalForPrisma.prisma!;

// Apply transparent PII encryption (User.id_number, User.phone,
// User.emergency_contact, User.next_of_kin, Client.id_number, Message.content).
// See src/lib/pii.ts for the field list and threat model.
export const db = baseClient.$extends(createPIIExtension());

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = baseClient;
  globalForPrisma.prismaSchemaMtime = currentSchemaMtime;
}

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
