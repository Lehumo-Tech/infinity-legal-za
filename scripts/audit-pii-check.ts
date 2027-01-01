// Check raw PII field state (encrypted vs plaintext)
import { PrismaClient } from '@prisma/client';
const db = new PrismaClient();
async function main() {
  const md = await db.user.findUnique({ where: { email: 'tidimalo@infinitylegal.org' } });
  console.log('phone raw:', JSON.stringify(md?.phone));
  console.log('id_number raw:', JSON.stringify(md?.id_number));
  const c = await db.client.findFirst();
  console.log('client.id_number raw:', JSON.stringify(c?.id_number));
  const m = await db.message.findFirst();
  console.log('message.content raw (first 80):', m ? JSON.stringify(m.content.slice(0, 80)) : 'no messages');
}
main().finally(() => db.$disconnect());
