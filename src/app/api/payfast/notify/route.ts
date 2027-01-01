/**
 * Infinity Legal ZA - PayFast ITN (Instant Transaction Notification) Webhook
 * POST /api/payfast/notify
 *
 * This endpoint receives server-to-server POST notifications from PayFast
 * when a payment completes, fails, or is pending.
 *
 * IMPORTANT: This endpoint does NOT require authentication as PayFast
 * calls it server-to-server without a JWT token.
 *
 * Prisma PaymentRecord schema: id, subscription_id, case_id, client_id, amount,
 *   currency, status, payfast_payment_id, payfast_token, payfast_merchant_id,
 *   payfast_signature, payment_method, description, metadata (JSON), paid_at, created_at
 */

import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { verifyITN, isValidPayFastIP, getMerchantId, type PayFastITNData } from '@/lib/payfast';
import { createAuditLog } from '@/lib/audit';

export async function POST(request: NextRequest) {
  try {
    // Parse the form-encoded body from PayFast. A body that cannot be parsed
    // (wrong content-type, garbage) is not an ITN at all — it must be a 400,
    // NOT the blanket 200-ack: acknowledging junk lets attackers probe the
    // endpoint and get a fake "accepted" response. (QA finding.)
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      console.error('PayFast ITN: unparseable body (expected form-encoded)');
      return new NextResponse('BAD_REQUEST_BODY', { status: 400 });
    }
    const itnData: Record<string, string> = {};

    for (const [key, value] of formData.entries()) {
      itnData[key] = String(value);
    }

    // SECURITY (Fix 10A): never log PII. The ITN payload contains
    // email_address, name_first, name_last, phone and other customer
    // fields. Only the four operationally-relevant fields are logged.
    console.log('PayFast ITN received:', JSON.stringify({
      pf_payment_id: itnData.pf_payment_id || null,
      m_payment_id: itnData.m_payment_id || null,
      payment_status: itnData.payment_status || null,
      amount_gross: itnData.amount_gross || null,
    }));

    // SECURITY: Validate that the request comes from PayFast's servers
    const requestIp = request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || null;
    if (!isValidPayFastIP(requestIp)) {
      console.error('PayFast ITN: Invalid source IP:', requestIp);
      return new NextResponse('FORBIDDEN', { status: 403 });
    }

    // Extract key fields
    const mPaymentId = itnData.m_payment_id;
    const pfPaymentId = itnData.pf_payment_id;
    const paymentStatus = itnData.payment_status;
    const amountGross = itnData.amount_gross;
    const signature = itnData.signature;

    if (!mPaymentId || !paymentStatus || !signature) {
      console.error('PayFast ITN: Missing required fields');
      return new NextResponse('MISSING_FIELDS', { status: 400 });
    }

    // Verify the ITN with PayFast
    const verification = await verifyITN(itnData as unknown as PayFastITNData);

    if (!verification.valid) {
      console.error('PayFast ITN verification failed:', verification.reason);
      return new NextResponse('INVALID', { status: 400 });
    }

    // ---- IDEMPOTENCY (Fix 9) ----
    // PayFast retries ITNs until it receives 200. Without idempotency a
    // retried ITN would re-activate the subscription and create duplicate
    // audit logs. We persist a WebhookEvent row keyed by (provider,
    // event_id) where event_id = `pf_payment_id:m_payment_id` BEFORE
    // processing; a unique-constraint violation (P2002) means we've
    // already seen this ITN — ack and skip. If processing fails we
    // delete the row so a later retry can replay.
    const eventId = `${pfPaymentId || 'nopfid'}:${mPaymentId}`;
    let webhookEventRecord: { id: string } | null = null;
    try {
      webhookEventRecord = await db.webhookEvent.create({
        data: {
          provider: 'payfast',
          event_id: eventId,
          event_type: `itn.${(paymentStatus || 'unknown').toLowerCase()}`,
          payload: {
            pf_payment_id: pfPaymentId || null,
            m_payment_id: mPaymentId,
            payment_status: paymentStatus,
            amount_gross: amountGross || null,
          } as Prisma.InputJsonValue,
          status: 'processed',
          processed_at: new Date(),
        },
        select: { id: true },
      });
    } catch (err: any) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        // Duplicate ITN — ack and skip.
        console.log(`PayFast ITN: duplicate event ${eventId}, skipping`);
        return new NextResponse('OK', { status: 200 });
      }
      throw err;
    }

    try {
      // Find the payment record by payfast_payment_id (which we stored mPaymentId into)
      const paymentRecord = await db.paymentRecord.findFirst({
        where: { payfast_payment_id: mPaymentId },
      });

      if (!paymentRecord) {
        console.error('PayFast ITN: Payment record not found for payfast_payment_id:', mPaymentId);
        // Release the idempotency lock so PayFast can retry once the record exists.
        await db.webhookEvent.delete({ where: { id: webhookEventRecord.id } }).catch(() => {});
        return new NextResponse('NOT_FOUND', { status: 404 });
      }

      // SECURITY (Fix: payment integrity): the signature only proves the ITN
      // came from PayFast — it does NOT prove the paid amount matches what we
      // charged, nor that it was sent to OUR merchant account. Per the PayFast
      // ITN spec both amount_gross and merchant_id must be verified against the
      // stored payment record to prevent amount-tampering / cross-merchant abuse.
      if (paymentStatus === 'COMPLETE') {
        const expectedAmount = paymentRecord.amount;
        const receivedGross = parseFloat(amountGross || '');
        const receivedMerchantId = itnData.merchant_id;

        if (!Number.isFinite(receivedGross) || Math.abs(receivedGross - expectedAmount) > 0.01) {
          console.error(
            `PayFast ITN: Amount mismatch for payment ${mPaymentId}: expected R${expectedAmount}, got ${amountGross}`,
          );
          return new NextResponse('AMOUNT_MISMATCH', { status: 400 });
        }
        if (receivedMerchantId !== (paymentRecord.payfast_merchant_id || getMerchantId())) {
          console.error(
            `PayFast ITN: Merchant ID mismatch for payment ${mPaymentId}: expected ${paymentRecord.payfast_merchant_id || '(configured merchant)'}, got ${receivedMerchantId}`,
          );
          return new NextResponse('MERCHANT_MISMATCH', { status: 400 });
        }
      }

      // Build merged metadata
      const existingMetadata = (paymentRecord.metadata && typeof paymentRecord.metadata === 'object')
        ? (paymentRecord.metadata as Record<string, unknown>)
        : {};
      const newMetadata = {
        ...existingMetadata,
        pf_payment_id: pfPaymentId || null,
        amount_gross: amountGross || null,
        itn_data: itnData,
      } as Prisma.InputJsonValue;

      // Update the payment record based on payment status
      if (paymentStatus === 'COMPLETE') {
        await db.paymentRecord.update({
          where: { id: paymentRecord.id },
          data: {
            status: 'completed',
            paid_at: new Date(),
            metadata: newMetadata,
          },
        });

        // Activate the subscription if linked
        if (paymentRecord.subscription_id) {
          await db.userSubscription.update({
            where: { id: paymentRecord.subscription_id },
            data: { status: 'active' },
          }).catch(err => console.error('PayFast ITN: Failed to activate subscription:', err));
        }

        // Also update the client's subscription_status to 'active'
        try {
          await db.client.update({
            where: { id: paymentRecord.client_id },
            data: { subscription_status: 'active' },
          });
        } catch (clientErr) {
          console.error('PayFast ITN: Failed to update client subscription status:', clientErr);
        }

        // Create audit log
        await createAuditLog({
          action: 'payment_complete',
          resource_type: 'payment',
          resource_id: paymentRecord.id,
          details: { message: `Payment of R${amountGross} completed via PayFast`, pf_payment_id: pfPaymentId },
        });

        console.log(`PayFast ITN: Payment ${mPaymentId} completed successfully`);
      } else if (paymentStatus === 'FAILED') {
        await db.paymentRecord.update({
          where: { id: paymentRecord.id },
          data: {
            status: 'failed',
            metadata: newMetadata,
          },
        });

        // Mark subscription as expired if linked
        if (paymentRecord.subscription_id) {
          await db.userSubscription.update({
            where: { id: paymentRecord.subscription_id },
            data: { status: 'expired' },
          }).catch(err => console.error('PayFast ITN: Failed to expire subscription:', err));
        }

        await createAuditLog({
          action: 'payment_failed',
          resource_type: 'payment',
          resource_id: paymentRecord.id,
          details: { message: `Payment of R${amountGross} failed via PayFast`, pf_payment_id: pfPaymentId },
        });

        console.log(`PayFast ITN: Payment ${mPaymentId} failed`);
      } else if (paymentStatus === 'PENDING') {
        // Payment pending - just update the metadata
        await db.paymentRecord.update({
          where: { id: paymentRecord.id },
          data: { metadata: newMetadata },
        });

        console.log(`PayFast ITN: Payment ${mPaymentId} pending`);
      }
    } catch (processingErr) {
      // Release the idempotency lock so PayFast can retry.
      await db.webhookEvent.delete({ where: { id: webhookEventRecord.id } }).catch(() => {});
      throw processingErr;
    }

    // Always return 200 to PayFast to acknowledge receipt
    return new NextResponse('OK', { status: 200 });
  } catch (error) {
    console.error('PayFast ITN processing error:', error);
    // Return 500 so PayFast retries the ITN later. A blanket 200 here would
    // permanently drop any payment whose post-verification processing failed
    // (PayFast stops retrying once it sees 200). Validation/parse failures are
    // already handled with 4xx above and never reach this catch.
    return new NextResponse('ITN_PROCESSING_ERROR', { status: 500 });
  }
}
