/**
 * GET /api/staff/advisors — minimal legal-advisor directory for consultation booking.
 *
 * Returns only id + full_name + title of active advisors (no emails/phones/PII),
 * so any authenticated user (including clients) can pick an advisor when
 * scheduling a consultation. The full /api/staff listing requires VIEW_USERS
 * and stays staff-only.
 */

import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { apiRateLimiter } from '@/lib/security';
import { apiResponse, apiError, requireAuth, checkRateLimit } from '@/lib/middleware';

export async function GET(request: NextRequest) {
  try {
    const rl = await checkRateLimit(request, apiRateLimiter, 'staff:advisors');
    if (!rl.allowed) return apiError('Too many requests', 429, 'RATE_LIMITED', rl.headers);

    const auth = await requireAuth(request);
    if (!auth.authenticated) return auth.error!;

    const advisors = await db.user.findMany({
      where: {
        is_active: true,
        role: { in: ['attorney', 'managing_director'] },
      },
      select: {
        id: true,
        full_name: true,
        department: true,
        role: true,
      },
      orderBy: [{ role: 'asc' }, { full_name: 'asc' }],
    });

    return apiResponse(advisors);
  } catch (error) {
    console.error('Advisors directory error:', error);
    return apiError('Failed to load advisors', 500, 'SERVER_ERROR');
  }
}
