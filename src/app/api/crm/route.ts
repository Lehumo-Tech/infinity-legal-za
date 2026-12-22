/**
 * GET /api/crm - CRM Overview Metrics
 * Returns key metrics, user growth, subscription breakdown, lead funnel, case status, and recent activity.
 * Backed by Prisma/SQLite.
 */

import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { apiRateLimiter } from '@/lib/security';
import { requireAuth, apiResponse, apiError, checkRateLimit } from '@/lib/middleware';

export async function GET(request: NextRequest) {
  try {
    const rl = await checkRateLimit(request, apiRateLimiter, 'crm');
    if (!rl.allowed) return apiError('Too many requests', 429, 'RATE_LIMITED', rl.headers);

    const auth = await requireAuth(request);
    if (!auth.authenticated) return auth.error!;

    // Verify admin role
    const adminRoles = ['managing_director', 'systems_admin'];
    if (!adminRoles.includes(auth.user.role)) {
      return apiError('Insufficient privileges', 403, 'ROLE_FORBIDDEN');
    }

    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    // Fetch metrics in parallel
    const [
      totalUsers,
      activeSubscriptions,
      newLeads,
      userGrowthResult,
      subBreakdownResult,
      leadFunnelResult,
      caseStatusResult,
      recentActivityResult,
      revenueResult,
    ] = await Promise.all([
      // Total users
      db.user.count(),

      // Active subscriptions
      db.userSubscription.count({ where: { status: 'active' } }),

      // New leads — IntakeSubmission created in last 30 days
      db.intakeSubmission.count({
        where: { created_at: { gte: thirtyDaysAgo } },
      }),

      // User growth (last 7 days signups) — one timestamp-only query instead
      // of 7 sequential counts; bucketed in JS (SQLite can't GROUP BY date).
      (async () => {
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
        sevenDaysAgo.setHours(0, 0, 0, 0);
        const signups = await db.user.findMany({
          where: { created_at: { gte: sevenDaysAgo } },
          select: { created_at: true },
        });
        const byDay = new Map<string, number>();
        for (const u of signups) {
          const day = u.created_at.toISOString().split('T')[0];
          byDay.set(day, (byDay.get(day) || 0) + 1);
        }
        const days: { date: string; count: number }[] = [];
        for (let i = 6; i >= 0; i--) {
          const d = new Date();
          d.setDate(d.getDate() - i);
          const key = d.toISOString().split('T')[0];
          days.push({ date: key, count: byDay.get(key) || 0 });
        }
        return days;
      })(),

      // Subscription breakdown by status — one groupBy instead of 5 counts
      (async () => {
        const groups = await db.userSubscription.groupBy({
          by: ['status'],
          _count: { _all: true },
        });
        return groups
          .filter(g => g._count._all > 0)
          .map(g => ({ status: g.status, count: g._count._all }));
      })(),

      // Lead funnel — one groupBy instead of 6 counts
      (async () => {
        const groups = await db.intakeSubmission.groupBy({
          by: ['status'],
          _count: { _all: true },
        });
        return groups.map(g => ({ stage: g.status, count: g._count._all }));
      })(),

      // Case status breakdown — one constant-size groupBy instead of a full-table scan
      (async () => {
        const groups = await db.case.groupBy({
          by: ['status'],
          _count: { _all: true },
        });
        return groups.map(g => ({ status: g.status, count: g._count._all }));
      })(),

      // Recent activity (last 10 audit logs with user relation)
      db.auditLog.findMany({
        take: 10,
        orderBy: { created_at: 'desc' },
        include: {
          user: { select: { full_name: true } },
        },
      }),

      // Monthly revenue — sum of price_monthly from active subscriptions via their plans
      (async () => {
        const activeSubs = await db.userSubscription.findMany({
          where: { status: 'active' },
          select: { plan_id: true },
        });
        if (activeSubs.length === 0) return 0;
        const planIds = [...new Set(activeSubs.map(s => s.plan_id))];
        const plans = await db.pricingPlan.findMany({
          where: { id: { in: planIds } },
          select: { id: true, price_monthly: true },
        });
        const planMap: Record<string, number> = {};
        for (const p of plans) {
          planMap[p.id] = p.price_monthly || 0;
        }
        let totalRevenue = 0;
        for (const s of activeSubs) {
          totalRevenue += planMap[s.plan_id] || 0;
        }
        return totalRevenue;
      })(),
    ]);

    const recentActivity = recentActivityResult.map((entry) => ({
      id: entry.id,
      created_at: entry.created_at,
      user_id: entry.user_id,
      user_name: entry.user?.full_name || null,
      action: entry.action,
      resource_type: entry.resource_type,
      resource_id: entry.resource_id,
      details: entry.details,
    }));

    return apiResponse({
      totalUsers,
      activeSubscriptions,
      monthlyRevenue: revenueResult,
      newLeads,
      userGrowth: userGrowthResult,
      subscriptionBreakdown: subBreakdownResult,
      leadFunnel: leadFunnelResult,
      caseStatusBreakdown: caseStatusResult,
      recentActivity,
    });
  } catch (error) {
    console.error('CRM overview error:', error);
    return apiError('Failed to load CRM data', 500, 'CRM_ERROR');
  }
}
