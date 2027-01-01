/**
 * GET/PATCH/PUT /api/notifications - List/Update notifications via Prisma/SQLite
 * Notifications schema: id, user_id, title, message, type, link, is_read, metadata, created_at
 */

import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { apiRateLimiter } from '@/lib/security';
import { apiError, apiResponse, checkRateLimit, createPaginationResult, getPaginationParams, parseJsonBody, requireAuth } from '@/lib/middleware';
import { createAuditLog } from '@/lib/audit';

// GET - List notifications for current user
export async function GET(request: NextRequest) {
  try {
    const rl = await checkRateLimit(request, apiRateLimiter, 'notifications');
    if (!rl.allowed) return apiError('Too many requests', 429, 'RATE_LIMITED', rl.headers);

    const auth = await requireAuth(request);
    if (!auth.authenticated) return auth.error!;

    const { page, perPage } = getPaginationParams(request);
    const url = new URL(request.url);

    const is_read = url.searchParams.get('is_read');
    const type = url.searchParams.get('type');

    // Build where clause — always filter by current user
    const where: Record<string, unknown> = {
      user_id: auth.user.userId,
    };

    if (is_read !== null && is_read !== undefined) {
      where.is_read = is_read === 'true';
    }
    if (type) where.type = type;

    const [notifications, total, unreadCount] = await Promise.all([
      db.notification.findMany({
        where,
        orderBy: { created_at: 'desc' },
        skip: (page - 1) * perPage,
        take: perPage,
      }),
      db.notification.count({ where }),
      db.notification.count({
        where: {
          user_id: auth.user.userId,
          is_read: false,
        },
      }),
    ]);

    return apiResponse({
      data: notifications,
      pagination: createPaginationResult(total, page, perPage),
      unread_count: unreadCount,
    });
  } catch (error) {
    console.error('Notifications list error:', error);
    return apiError('Failed to load notifications', 500, 'NOTIFICATIONS_ERROR');
  }
}

// PATCH - Mark all notifications as read for current user
export async function PATCH(request: NextRequest) {
  try {
    const rl = await checkRateLimit(request, apiRateLimiter, 'notifications');
    if (!rl.allowed) return apiError('Too many requests', 429, 'RATE_LIMITED', rl.headers);

    const auth = await requireAuth(request);
    if (!auth.authenticated) return auth.error!;

    const result = await db.notification.updateMany({
      where: {
        user_id: auth.user.userId,
        is_read: false,
      },
      data: { is_read: true },
    });

    await createAuditLog({
      user_id: auth.user.userId,
      action: 'MARK_ALL_NOTIFICATIONS_READ',
      resource_type: 'notification',
    });

    return apiResponse({ updated_count: result.count });
  } catch (error) {
    console.error('Mark all read error:', error);
    return apiError('Failed to mark notifications as read', 500, 'NOTIFICATION_UPDATE_ERROR');
  }
}

// PUT - Mark notification as read
export async function PUT(request: NextRequest) {
  try {
    const rl = await checkRateLimit(request, apiRateLimiter, 'notifications');
    if (!rl.allowed) return apiError('Too many requests', 429, 'RATE_LIMITED', rl.headers);

    const auth = await requireAuth(request);
    if (!auth.authenticated) return auth.error!;

    const parsed = await parseJsonBody(request);
    if (!parsed.ok) return parsed.error;
    const body = parsed.data;
    const { notification_id } = body;

    if (!notification_id) {
      return apiError('notification_id is required', 400, 'MISSING_NOTIFICATION_ID');
    }

    // Find the notification and verify ownership
    const notification = await db.notification.findUnique({
      where: { id: notification_id },
    });

    if (!notification) {
      return apiError('Notification not found', 404, 'NOTIFICATION_NOT_FOUND');
    }

    if (notification.user_id !== auth.user.userId) {
      return apiError('You can only mark your own notifications as read', 403, 'FORBIDDEN');
    }

    const updated = await db.notification.update({
      where: { id: notification_id },
      data: { is_read: true },
    });

    await createAuditLog({
      user_id: auth.user.userId,
      action: 'MARK_NOTIFICATION_READ',
      resource_type: 'notification',
      resource_id: notification_id,
    });

    return apiResponse(updated);
  } catch (error) {
    console.error('Mark notification read error:', error);
    return apiError('Failed to mark notification as read', 500, 'NOTIFICATION_READ_ERROR');
  }
}
