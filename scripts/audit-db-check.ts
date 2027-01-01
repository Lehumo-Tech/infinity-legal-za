// Quick DB inspection for the audit
import { PrismaClient } from '@prisma/client';
const db = new PrismaClient();

async function main() {
  const users = await db.user.findMany({
    select: { id: true, email: true, role: true, email_verified: true, full_name: true, created_at: true },
    orderBy: { created_at: 'asc' },
  });
  console.log('=== USERS (' + users.length + ') ===');
  users.forEach((u) =>
    console.log(`${u.role.padEnd(14)} ${u.email_verified ? 'verified' : 'PENDING '} ${u.email}  (${u.full_name})`)
  );

  const counts = {
    cases: await db.case.count(),
    clients: await db.client.count(),
    documents: await db.document.count(),
    tasks: await db.task.count(),
    consultations: await db.consultation.count(),
    paymentRecords: await db.paymentRecord.count(),
    subscriptions: await db.userSubscription.count(),
    articles: await db.legalArticle.count(),
    pricingPlans: await db.pricingPlan.count(),
    communicationLogs: await db.communicationLog.count(),
    notifications: await db.notification.count(),
    chatSessions: await db.aiChatSession.count(),
  };
  console.log('=== COUNTS ===');
  console.log(JSON.stringify(counts, null, 2));

  const cases = await db.case.findMany({ select: { id: true, case_number: true, status: true }, take: 5 });
  console.log('=== SAMPLE CASES ===');
  console.log(JSON.stringify(cases, null, 2));
}

main().finally(() => db.$disconnect());
