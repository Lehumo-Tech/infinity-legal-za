// Audit PII encryption state: plaintext vs encrypted-with-current-key vs orphaned-ciphertext
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

const ENC = /^[0-9a-f]{32}:[0-9a-f]{32}:[0-9a-f]+$/;

function state(val: unknown): 'null' | 'plaintext' | 'ciphertext' {
  if (val == null || val === '') return 'null';
  if (typeof val === 'string' && ENC.test(val)) return 'ciphertext';
  return 'plaintext';
}

async function main() {
  const users = await prisma.user.findMany({ select: { id: true, email: true, phone: true, id_number: true } });
  let pt = 0, ct = 0, null_ = 0;
  for (const u of users) {
    for (const [field, val] of [['phone', u.phone], ['id_number', u.id_number]] as const) {
      const s = state(val);
      if (s === 'plaintext') { pt++; console.log(`PLAINTEXT user.${field}: ${u.email} = ${String(val).slice(0, 30)}`); }
      else if (s === 'ciphertext') { ct++; console.log(`CIPHERTEXT user.${field}: ${u.email}`); }
      else null_++;
    }
  }
  console.log(`\nUsers: ${pt} plaintext, ${ct} ciphertext, ${null_} null fields`);

  const clients = await prisma.client.findMany({ select: { id: true, id_number: true } });
  const cct = clients.filter(c => state(c.id_number) === 'ciphertext').length;
  const cpt = clients.filter(c => state(c.id_number) === 'plaintext').length;
  console.log(`Clients: ${cpt} plaintext id_number, ${cct} ciphertext`);

  const msgs = await prisma.message.findMany({ select: { id: true, content: true }, take: 10000 });
  const mct = msgs.filter(m => state(m.content) === 'ciphertext').length;
  const mpt = msgs.filter(m => state(m.content) === 'plaintext').length;
  console.log(`Messages: ${mpt} plaintext, ${mct} ciphertext`);
  await prisma.$disconnect();
}
main();
