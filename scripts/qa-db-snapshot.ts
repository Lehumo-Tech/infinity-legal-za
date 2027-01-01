/**
 * QA helper: role distribution + table counts (groupBy version).
 */
import { db } from '../src/lib/db';

async function main() {
  const byRole = await db.user.groupBy({ by: ['role'], _count: { _all: true } });
  console.log('--- users by role ---');
  for (const r of byRole) console.log(r.role.padEnd(20), r._count._all);
  const staff = await db.user.findMany({
    where: { role: { notIn: ['client'] } },
    select: { email: true, role: true, is_active: true },
    take: 30,
  });
  console.log('--- staff accounts ---');
  for (const u of staff) console.log(u.role.padEnd(20), u.is_active ? 'active' : 'inactive', u.email);
  const counts = {
    users: await db.user.count(),
    cases: await db.case.count(),
    clients: await db.client.count(),
    leads: await db.intakeSubmission.count(),
    consultations: await db.consultation.count(),
    tasks: await db.task.count(),
    documents: await db.document.count(),
    messages: await db.message.count(),
    notifications: await db.notification.count(),
    subscriptions: await db.userSubscription.count(),
    payments: await db.paymentRecord.count(),
    aiChats: await db.aiChatSession.count(),
    articles: await db.legalArticle.count(),
  };
  console.log('--- counts ---');
  console.log(JSON.stringify(counts));
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
