/**
 * Clerk Webhook — syncs Clerk users to the local Prisma User table
 *
 * When a user signs up via Clerk, this webhook creates a corresponding User
 * record in the local database so that the app's case management, leads,
 * documents, and other features can reference the user.
 *
 * Setup:
 * 1. Go to https://dashboard.clerk.com → Webhooks → Add Endpoint
 * 2. Endpoint URL: https://yourdomain.com/api/webhooks/clerk
 * 3. Subscribe to: user.created, user.updated, user.deleted
 * 4. Copy the Signing Secret (whsec_...) and add to .env as CLERK_WEBHOOK_SECRET
 */

import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { Webhook } from 'svix';
import { db } from '@/lib/db';
import { isClerkEnabled, clerkWebhookSecret } from '@/lib/clerk-config';

export async function POST(request: NextRequest) {
  // Only process if Clerk is enabled
  if (!isClerkEnabled || !clerkWebhookSecret) {
    return NextResponse.json({ error: 'Clerk webhooks not configured' }, { status: 404 });
  }

  // Verify the webhook signature (svix)
  const svixId = request.headers.get('svix-id');
  const svixTimestamp = request.headers.get('svix-timestamp');
  const svixSignature = request.headers.get('svix-signature');

  if (!svixId || !svixTimestamp || !svixSignature) {
    return NextResponse.json({ error: 'Missing svix headers' }, { status: 400 });
  }

  // SECURITY FIX (Fix 10B): svix verifies signatures against the RAW request
  // body bytes. Previously the code did `await request.json()` then
  // `JSON.stringify(payload)` — the JSON round-trip changes whitespace /
  // key ordering / number formatting, so the signature check would fail
  // (or, worse, accept a payload that happened to round-trip cleanly).
  // Read the raw text once, pass it to svix.verify, and JSON.parse it
  // separately for processing.
  const rawBody = await request.text();

  const wh = new Webhook(clerkWebhookSecret);
  let evt: any;

  try {
    evt = wh.verify(rawBody, {
      'svix-id': svixId,
      'svix-timestamp': svixTimestamp,
      'svix-signature': svixSignature,
    });
  } catch {
    return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 400 });
  }

  const eventType = evt.type;
  const data = evt.data;

  // ---- IDEMPOTENCY (Fix 9) ----
  // Clerk (via svix) retries delivery on non-2xx. Without idempotency a
  // retried event would re-run user.created/updated/deleted handlers and
  // create duplicate audit logs. We persist a WebhookEvent row keyed by
  // (provider, event_id) where event_id = the svix-id header BEFORE
  // processing; a unique-constraint violation (P2002) means we've already
  // seen this event — ack and skip. If processing fails we delete the row
  // so a later retry can replay.
  let webhookEventRecord: { id: string } | null = null;
  try {
    webhookEventRecord = await db.webhookEvent.create({
      data: {
        provider: 'clerk',
        event_id: svixId,
        event_type: eventType || 'unknown',
        payload: { type: eventType, object: data?.object || 'user' } as Prisma.InputJsonValue,
        status: 'processed',
        processed_at: new Date(),
      },
      select: { id: true },
    });
  } catch (err: any) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      // Duplicate event already processed — ack and skip.
      return NextResponse.json({ success: true, duplicate: true });
    }
    throw err;
  }

  try {
    switch (eventType) {
      case 'user.created': {
        // Create a local User record for the new Clerk user
        const email = data.email_addresses?.[0]?.email_address || '';
        const fullName = `${data.first_name || ''} ${data.last_name || ''}`.trim() || email;

        // Check if user already exists (might have been created by local auth first)
        const existing = await db.user.findUnique({
          where: { email },
        });

        if (existing) {
          // Link the Clerk ID to the existing user
          await db.user.update({
            where: { email },
            data: { clerk_id: data.id },
          });
        } else {
          // Create new user with default 'client' role
          await db.user.create({
            data: {
              email,
              full_name: fullName,
              role: 'client',
              clerk_id: data.id,
              is_active: true,
              email_verified: data.email_addresses?.[0]?.verification?.status === 'verified',
              popi_consent: true,
              // Placeholder password — Clerk handles actual auth, this field is required by schema
              password: '__clerk_managed__',
            },
          });
        }
        break;
      }

      case 'user.updated': {
        const email = data.email_addresses?.[0]?.email_address || '';
        const fullName = `${data.first_name || ''} ${data.last_name || ''}`.trim() || email;

        await db.user.updateMany({
          where: { clerk_id: data.id },
          data: {
            email,
            full_name: fullName,
            email_verified: data.email_addresses?.[0]?.verification?.status === 'verified',
            is_active: !data.banned,
          },
        });
        break;
      }

      case 'user.deleted': {
        await db.user.updateMany({
          where: { clerk_id: data.id },
          data: { is_active: false },
        });
        break;
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Clerk webhook error:', error);
    // Release the idempotency lock so Clerk can retry.
    if (webhookEventRecord) {
      try {
        await db.webhookEvent.delete({ where: { id: webhookEventRecord.id } });
      } catch (delErr) {
        console.error('[Clerk webhook] failed to release idempotency lock:', delErr);
      }
    }
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
  }
}
