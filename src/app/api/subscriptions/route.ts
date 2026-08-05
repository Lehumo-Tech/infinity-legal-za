/**
 * Infinity Legal ZA - Subscription Management API (Prisma/SQLite)
 * GET /api/subscriptions - Get user's current subscription
 * POST /api/subscriptions - Create/update subscription (plan selection)
 */

import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { apiRateLimiter } from '@/lib/security';
import { requireAuth, apiResponse, apiError, checkRateLimit } from '@/lib/middleware';
import { createAuditLog } from '@/lib/audit';

// ============================================
// GET: Retrieve user's current subscription
// ============================================

export async function GET(request: NextRequest) {
  try {
    const rl = await checkRateLimit(request, apiRateLimiter, 'subscriptions');
    if (!rl.allowed) return apiError('Too many requests', 429, 'RATE_LIMITED', rl.headers);

    const authResult = await requireAuth(request);
    if (!authResult.authenticated) return authResult.error!;
    const user = authResult.user;

    // Find client profile for this user
    const clientProfile = await db.client.findUnique({
      where: { user_id: user.userId },
    });

    if (!clientProfile) {
      return apiResponse({
        subscription: null,
        message: 'No client profile found',
      });
    }

    // Find active or trialing subscription
    const subscription = await db.userSubscription.findFirst({
      where: {
        client_id: clientProfile.id,
        status: { in: ['active', 'trial', 'past_due'] },
      },
      orderBy: { created_at: 'desc' },
      include: { plan: true },
    });

    if (!subscription) {
      return apiResponse({
        subscription: null,
        message: 'No active subscription found',
        client_status: clientProfile.subscription_status,
      });
    }

    // Fetch recent payment records
    const paymentRecords = await db.paymentRecord.findMany({
      where: { subscription_id: subscription.id },
      orderBy: { created_at: 'desc' },
      take: 10,
    });

    // Calculate subscription details
    const now = new Date();
    const periodEnd = subscription.current_period_end
      ? new Date(subscription.current_period_end)
      : null;
    const daysRemaining = periodEnd
      ? Math.max(0, Math.ceil((periodEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)))
      : null;

    return apiResponse({
      subscription: {
        id: subscription.id,
        status: subscription.status,
        plan: subscription.plan
          ? {
              id: subscription.plan.id,
              name: subscription.plan.name,
              slug: subscription.plan.slug,
              price_monthly: subscription.plan.price_monthly,
              price_annual: subscription.plan.price_annual,
              currency: subscription.plan.currency,
              features: subscription.plan.features,
            }
          : null,
        current_period_start: subscription.current_period_start,
        current_period_end: subscription.current_period_end,
        cancel_at_period_end: subscription.cancel_at_period_end,
        trial_ends_at: subscription.trial_ends_at,
        days_remaining: daysRemaining,
        created_at: subscription.created_at,
        recent_payments: paymentRecords.map((pr) => ({
          id: pr.id,
          payfast_payment_id: pr.payfast_payment_id,
          amount: pr.amount,
          status: pr.status,
          description: pr.description,
          created_at: pr.created_at,
        })),
      },
    });
  } catch (error) {
    console.error('Get subscription error:', error);
    return apiError('Failed to retrieve subscription', 500, 'SUBSCRIPTION_FETCH_ERROR');
  }
}

// ============================================
// POST: Create or update subscription (plan selection)
// ============================================

export async function POST(request: NextRequest) {
  try {
    const rl = await checkRateLimit(request, apiRateLimiter, 'subscriptions');
    if (!rl.allowed) return apiError('Too many requests', 429, 'RATE_LIMITED', rl.headers);

    const authResult = await requireAuth(request);
    if (!authResult.authenticated) return authResult.error!;
    const user = authResult.user;

    // Body is optional — the frontend "Cancel Subscription" button sends no body
    // (defaults to action: 'cancel'). Parse defensively.
    let body: { plan_id?: string; action?: string; payment_reference?: string } = {};
    try {
      const text = await request.text();
      if (text.trim()) body = JSON.parse(text);
    } catch {
      // Malformed JSON — treat as empty body
      body = {};
    }
    const { plan_id, action, payment_reference } = body;

    // Find or create client profile
    let clientProfile = await db.client.findUnique({
      where: { user_id: user.userId },
    });

    if (!clientProfile) {
      // Auto-create client profile for user
      clientProfile = await db.client.create({
        data: {
          user_id: user.userId,
          subscription_status: 'none',
        },
      });
    }

    // Handle cancel action
    if (action === 'cancel') {
      const subscription = await db.userSubscription.findFirst({
        where: {
          client_id: clientProfile.id,
          status: { in: ['active', 'trial', 'past_due'] },
        },
        orderBy: { created_at: 'desc' },
      });

      if (!subscription) {
        return apiError('No active subscription to cancel', 404, 'NO_SUBSCRIPTION');
      }

      if (subscription.cancel_at_period_end) {
        return apiError('Subscription is already scheduled for cancellation', 400, 'ALREADY_CANCELLING');
      }

      await db.userSubscription.update({
        where: { id: subscription.id },
        data: { cancel_at_period_end: true },
      });

      await createAuditLog({
        user_id: user.userId,
        action: 'subscription_cancel_requested',
        resource_type: 'subscription',
        resource_id: subscription.id,
      });

      return apiResponse({
        message: 'Subscription scheduled for cancellation at end of billing period',
        subscription: {
          id: subscription.id,
          status: subscription.status,
          cancel_at_period_end: true,
          current_period_end: subscription.current_period_end,
        },
      });
    }

    // Create/update subscription with plan selection.
    //
    // SECURITY FIX: Subscriptions may ONLY be created after a verified
    // payment. Previously this endpoint let any authenticated user pick a
    // plan_id and receive an active subscription without going through
    // PayFast/Stripe — a direct payment bypass.
    //
    // The frontend "Cancel Subscription" button sends no body and is handled
    // by the `action === 'cancel'` branch above (no payment needed — it only
    // schedules cancellation of an already-paid subscription). The plan-creation
    // path below now requires a `payment_reference` (PayFast `pf_payment_id` or
    // Stripe `session_id`) that matches a completed PaymentRecord owned by
    // this client. Webhook handlers (/api/payfast/notify, /api/stripe/webhook)
    // create subscriptions independently of this endpoint.
    if (!plan_id) {
      return apiError('plan_id is required', 400, 'MISSING_PLAN_ID');
    }

    // Validate plan exists
    const plan = await db.pricingPlan.findUnique({
      where: { id: plan_id },
    });

    if (!plan || !plan.is_active) {
      return apiError('Invalid or inactive plan', 400, 'INVALID_PLAN');
    }

    // ---- Payment verification gate ----
    if (!payment_reference || typeof payment_reference !== 'string') {
      return apiError(
        'A verified payment_reference is required to create or change a subscription',
        402,
        'PAYMENT_REQUIRED'
      );
    }

    // Match the reference against either the PayFast payment id or the unified
    // provider_payment_id (Stripe session/charge ID, or PayFast mPaymentId).
    // The PaymentRecord must be (a) completed, (b) owned by this client, and
    // (c) not already linked to an active subscription (anti-replay).
    const payment = await db.paymentRecord.findFirst({
      where: {
        OR: [
          { payfast_payment_id: payment_reference },
          { provider_payment_id: payment_reference },
        ],
        client_id: clientProfile.id,
      },
      orderBy: { created_at: 'desc' },
    });

    if (!payment) {
      return apiError('Payment not found for this account', 402, 'PAYMENT_NOT_FOUND');
    }

    if (payment.status !== 'completed') {
      return apiError(
        `Payment has not completed (status: ${payment.status})`,
        402,
        'PAYMENT_NOT_COMPLETED'
      );
    }

    // Anti-replay: if this payment already activated a subscription, refuse.
    if (payment.subscription_id) {
      const linkedSub = await db.userSubscription.findUnique({
        where: { id: payment.subscription_id },
        select: { id: true, status: true },
      });
      if (linkedSub && linkedSub.status === 'active') {
        return apiError('This payment has already been used', 409, 'PAYMENT_ALREADY_USED');
      }
    }

    // Check for existing active subscription
    const existingSub = await db.userSubscription.findFirst({
      where: {
        client_id: clientProfile.id,
        status: { in: ['active', 'trial', 'past_due'] },
      },
      orderBy: { created_at: 'desc' },
    });

    const now = new Date();
    const periodEnd = new Date(now);
    periodEnd.setMonth(periodEnd.getMonth() + 1);

    if (existingSub) {
      // Update existing subscription to new plan
      const updated = await db.userSubscription.update({
        where: { id: existingSub.id },
        data: {
          plan_id: plan.id,
          status: 'active',
          cancel_at_period_end: false,
          current_period_start: now,
          current_period_end: periodEnd,
        },
        include: { plan: true },
      });

      // Link the verified payment to this subscription (anti-replay).
      await db.paymentRecord.update({
        where: { id: payment.id },
        data: { subscription_id: updated.id },
      }).catch(err => console.error('[subscriptions] Failed to link payment:', err));

      // Update client subscription status
      await db.client.update({
        where: { id: clientProfile.id },
        data: { subscription_status: 'active', plan_id: plan.id },
      });

      await createAuditLog({
        user_id: user.userId,
        action: 'subscription_plan_changed',
        resource_type: 'subscription',
        resource_id: updated.id,
        details: { plan_name: plan.name, plan_slug: plan.slug, payment_reference },
      });

      return apiResponse({
        message: 'Subscription updated successfully',
        subscription: {
          id: updated.id,
          status: updated.status,
          plan: {
            id: plan.id,
            name: plan.name,
            slug: plan.slug,
            price_monthly: plan.price_monthly,
          },
          current_period_start: updated.current_period_start,
          current_period_end: updated.current_period_end,
          cancel_at_period_end: updated.cancel_at_period_end,
        },
      });
    }

    // Create new subscription
    const newSub = await db.userSubscription.create({
      data: {
        client_id: clientProfile.id,
        plan_id: plan.id,
        status: 'active',
        current_period_start: now,
        current_period_end: periodEnd,
      },
      include: { plan: true },
    });

    // Link the verified payment to this subscription (anti-replay).
    await db.paymentRecord.update({
      where: { id: payment.id },
      data: { subscription_id: newSub.id },
    }).catch(err => console.error('[subscriptions] Failed to link payment:', err));

    // Update client subscription status
    await db.client.update({
      where: { id: clientProfile.id },
      data: { subscription_status: 'active', plan_id: plan.id },
    });

    // Generate membership number if not set
    if (!clientProfile.membership_number) {
      const membershipNumber = `INF-${String(Date.now()).slice(-8)}`;
      await db.client.update({
        where: { id: clientProfile.id },
        data: { membership_number: membershipNumber },
      });
    }

    await createAuditLog({
      user_id: user.userId,
      action: 'subscription_created',
      resource_type: 'subscription',
      resource_id: newSub.id,
      details: { plan_name: plan.name, plan_slug: plan.slug, payment_reference },
    });

    return apiResponse({
      message: 'Subscription created successfully',
      subscription: {
        id: newSub.id,
        status: newSub.status,
        plan: {
          id: plan.id,
          name: plan.name,
          slug: plan.slug,
          price_monthly: plan.price_monthly,
        },
        current_period_start: newSub.current_period_start,
        current_period_end: newSub.current_period_end,
        cancel_at_period_end: newSub.cancel_at_period_end,
      },
    }, 201);
  } catch (error) {
    console.error('Create/update subscription error:', error);
    return apiError('Failed to process subscription', 500, 'SUBSCRIPTION_ERROR');
  }
}
