/**
 * QA helper: inspect the most recent PayFast PaymentRecords.
 */
import { db } from '../src/lib/db';

async function main() {
  const recs = await db.paymentRecord.findMany({
    orderBy: { created_at: 'desc' },
    take: 3,
  });
  for (const r of recs) {
    console.log({
      id: r.id,
      m_payment_id: r.m_payment_id,
      amount: r.amount,
      currency: r.currency,
      status: r.status,
      merchant_id: r.merchant_id,
      created_at: r.created_at,
    });
  }
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
