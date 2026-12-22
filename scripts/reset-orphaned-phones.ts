/**
 * One-off repair: after the sandbox reset, the old ENCRYPTION_KEY was lost, so
 * user.phone values encrypted with it are unrecoverable. This script rewrites
 * every encrypted phone with a plaintext demo value. Uses the RAW PrismaClient
 * (no PII extension) to avoid read-decrypt of garbage; writes stay plaintext.
 * On next app-side update they'd re-encrypt with the current key. For the
 * preview, safeDecrypt() passes plaintext through, so the app displays fine.
 */
import { PrismaClient } from '@prisma/client';
const p = new PrismaClient();
const ENCRYPTED = /^[0-9a-f]{32}:[0-9a-f]{32}:[0-9a-f]+$/;
async function main() {
  const users = await p.user.findMany({ select: { id: true, phone: true } });
  let fixed = 0;
  for (const u of users) {
    if (typeof u.phone === 'string' && ENCRYPTED.test(u.phone)) {
      await p.user.update({ where: { id: u.id }, data: { phone: '082 000 0000' } });
      fixed++;
    }
  }
  console.log(`users scanned: ${users.length}, orphaned phones reset: ${fixed}`);
  const msgs = await p.message.count();
  console.log('messages (content also encrypted if any):', msgs);
  const ec = await p.user.findMany({ select: { emergency_contact: true, next_of_kin: true }, take: 100 });
  const ecAffected = ec.filter(u => typeof u.emergency_contact === 'string' && ENCRYPTED.test(u.emergency_contact)).length;
  const nkAffected = ec.filter(u => typeof u.next_of_kin === 'string' && ENCRYPTED.test(u.next_of_kin)).length;
  console.log('emergency_contact affected:', ecAffected, '| next_of_kin affected:', nkAffected);
}
main().catch(e => { console.error(e.message); process.exit(1); }).finally(() => p.$disconnect());
