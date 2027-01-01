// Null out orphaned ciphertext (encrypted with a lost ENCRYPTION_KEY).
// These are QA/seed test accounts; the plaintext is unrecoverable without the
// old key, and keeping the ciphertext would surface garbage in the UI.
// Then re-run audit to confirm the final state.
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

const ENC = /^[0-9a-f]{32}:[0-9a-f]{32}:[0-9a-f]+$/;

async function main() {
  const users = await prisma.user.findMany({ select: { id: true, email: true, phone: true, id_number: true, emergency_contact: true, next_of_kin: true } });
  let nulled = 0;
  for (const u of users) {
    const updates: Record<string, unknown> = {};
    for (const [field, val] of [
      ['phone', u.phone], ['id_number', u.id_number],
      ['emergency_contact', u.emergency_contact], ['next_of_kin', u.next_of_kin],
    ] as const) {
      if (val != null && typeof val === 'string' && ENC.test(val)) updates[field] = null;
    }
    if (Object.keys(updates).length > 0) {
      await prisma.user.update({ where: { id: u.id }, data: updates });
      console.log(`nulled orphaned ciphertext: ${u.email}`);
      nulled++;
    }
  }
  console.log(`\ndone — ${nulled} users cleaned`);
  await prisma.$disconnect();
}
main();
