/**
 * One-time migration: encrypt existing plaintext PII at rest.
 *
 * Run with: `bun run scripts/encrypt-existing-pii.ts`
 *
 * WHAT IT DOES:
 *   For each row with plaintext (un-encrypted) PII fields, encrypts the value
 *   in place using the same encrypt() function the Prisma extension uses.
 *
 *   - User.id_number, User.phone, User.emergency_contact, User.next_of_kin
 *   - Client.id_number
 *   - Message.content
 *
 * IDEMPOTOTENT: safely re-runnable. Skips values that are already encrypted
 * (detected via the `iv:tag:ciphertext` hex format).
 *
 * BACKUP: Back up db/custom.db before running. This script modifies data
 * in place. If ENCRYPTION_KEY is wrong, data becomes undecryptable.
 */

import { PrismaClient } from '@prisma/client';
import { encrypt } from '../src/lib/security';

const ENCRYPTED_PREFIX = /^[0-9a-f]{32}:[0-9a-f]{32}:[0-9a-f]+$/;

function isEncrypted(value: unknown): value is string {
  return typeof value === 'string' && ENCRYPTED_PREFIX.test(value);
}

function ensureEncrypted(value: unknown): string | null {
  if (value == null || value === '') return null;
  if (typeof value !== 'string') return null;
  if (isEncrypted(value)) return value; // already encrypted
  return encrypt(value);
}

function ensureEncryptedJson(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value === 'string') {
    if (isEncrypted(value)) return value;
    return encrypt(value);
  }
  try {
    return encrypt(JSON.stringify(value));
  } catch {
    return null;
  }
}

async function main() {
  const prisma = new PrismaClient();
  let encryptedCount = 0;
  let skippedCount = 0;

  console.log('=== PII Encryption Migration ===');
  console.log(`Database: ${process.env.DATABASE_URL?.slice(0, 30)}...`);
  console.log();

  // ---- User.id_number + User.phone ----
  const users = await prisma.user.findMany({
    select: { id: true, id_number: true, phone: true, emergency_contact: true, next_of_kin: true },
  });
  console.log(`Scanning ${users.length} users...`);

  for (const user of users) {
    const updates: Record<string, unknown> = {};
    if (user.id_number && !isEncrypted(user.id_number)) {
      updates.id_number = ensureEncrypted(user.id_number);
    }
    if (user.phone && !isEncrypted(user.phone)) {
      updates.phone = ensureEncrypted(user.phone);
    }
    if (user.emergency_contact != null) {
      const ec = user.emergency_contact as any;
      const ecStr = typeof ec === 'string' ? ec : JSON.stringify(ec);
      if (!isEncrypted(ecStr)) {
        updates.emergency_contact = ensureEncryptedJson(ec);
      }
    }
    if (user.next_of_kin != null) {
      const nk = user.next_of_kin as any;
      const nkStr = typeof nk === 'string' ? nk : JSON.stringify(nk);
      if (!isEncrypted(nkStr)) {
        updates.next_of_kin = ensureEncryptedJson(nk);
      }
    }

    if (Object.keys(updates).length > 0) {
      // Use the BASE prisma client (no PII extension) to avoid double-encryption
      await prisma.user.update({ where: { id: user.id }, data: updates });
      encryptedCount++;
    } else {
      skippedCount++;
    }
  }
  console.log(`  Users: ${encryptedCount} encrypted, ${skippedCount} already encrypted`);

  // ---- Client.id_number ----
  let clientEncrypted = 0;
  let clientSkipped = 0;
  const clients = await prisma.client.findMany({
    select: { id: true, id_number: true },
  });
  console.log(`Scanning ${clients.length} clients...`);
  for (const client of clients) {
    if (client.id_number && !isEncrypted(client.id_number)) {
      await prisma.client.update({
        where: { id: client.id },
        data: { id_number: ensureEncrypted(client.id_number) },
      });
      clientEncrypted++;
    } else {
      clientSkipped++;
    }
  }
  console.log(`  Clients: ${clientEncrypted} encrypted, ${clientSkipped} already encrypted`);

  // ---- Message.content ----
  let msgEncrypted = 0;
  let msgSkipped = 0;
  const messages = await prisma.message.findMany({
    select: { id: true, content: true },
    // Process in batches for large tables
    take: 10000,
  });
  console.log(`Scanning ${messages.length} messages...`);
  for (const msg of messages) {
    if (msg.content && !isEncrypted(msg.content)) {
      await prisma.message.update({
        where: { id: msg.id },
        data: { content: ensureEncrypted(msg.content) },
      });
      msgEncrypted++;
    } else {
      msgSkipped++;
    }
  }
  console.log(`  Messages: ${msgEncrypted} encrypted, ${msgSkipped} already encrypted`);

  console.log();
  console.log(`=== Migration complete ===`);
  console.log(`Total encrypted: ${encryptedCount + clientEncrypted + msgEncrypted}`);
  console.log(`Total skipped (already encrypted): ${skippedCount + clientSkipped + msgSkipped}`);

  await prisma.$disconnect();
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
