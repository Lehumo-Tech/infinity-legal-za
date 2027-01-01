/**
 * POST /api/communications/send - Send an email or SMS
 *
 * Body:
 *   channel: 'email' | 'sms'
 *   template?: string (template name to use)
 *   to: string (email or phone)
 *   subject?: string (email only)
 *   body?: string (custom content, if no template)
 *   variables?: Record<string, string> (for template interpolation)
 *   category?: string
 *   userId?: string
 *   recipientName?: string
 */

import { NextRequest } from 'next/server';
import { apiError, apiResponse, checkRateLimit, parseJsonBody, requireAuth, validateBodySize, validateCSRF } from '@/lib/middleware';
import { sendEmail, isEmailConfigured } from '@/lib/email-service';
import { sendSms, isSmsConfigured, formatSaPhone } from '@/lib/sms-service';
import { renderEmailTemplate, renderSmsTemplate } from '@/lib/communication-templates';
import { communicationsRateLimiter } from '@/lib/security';
import { createAuditLog } from '@/lib/audit';
import type { RoleKey } from '@/lib/auth';

// SECURITY (Fix 8): only these senior/administrative roles may dispatch
// outbound communications via this endpoint. Previously any non-client
// role (paralegal, receptionist, candidate_attorney, …) could send
// arbitrary emails/SMS to anyone using any template.
const COMMUNICATIONS_ALLOWED_ROLES: RoleKey[] = [
  'managing_director',
  'systems_admin',
  'admin',
  'senior_partner',
  'office_administrator',
];

export async function POST(request: NextRequest) {
  // Auth + role gate first (before any rate-limiting or body parsing).
  // SECURITY (Fix 8): previously only `role === 'client'` was blocked,
  // letting any other role (paralegal, receptionist, candidate_attorney…)
  // spam arbitrary emails/SMS. Now restricted to senior/admin roles.
  const auth = await requireAuth(request);
  if (!auth.authenticated) return auth.error!;

  // Restrict to the senior/administrative roles listed above.
  if (!COMMUNICATIONS_ALLOWED_ROLES.includes(auth.user.role as RoleKey)) {
    return apiError('Insufficient permissions to send communications', 403, 'FORBIDDEN');
  }

  try {
    const csrf = validateCSRF(request);
    if (!csrf.valid) return csrf.error!;

    // Rate limit sends
    const rateResult = await checkRateLimit(request, communicationsRateLimiter);
    if (!rateResult.allowed) {
      return apiError('Too many send attempts. Please try again later.', 429, 'RATE_LIMITED');
    }

    // Reject oversized payloads (1MB max)
    const sizeCheck = validateBodySize(request, 1024 * 1024);
    if (!sizeCheck.valid) return sizeCheck.error!;

    const parsed = await parseJsonBody(request);
    if (!parsed.ok) return parsed.error;
    const body = parsed.data;
    const { channel, template, to, subject, body: content, variables = {}, category, userId, recipientName } = body;

    if (!channel || !to) {
      return apiError('Channel and recipient (to) are required', 400, 'MISSING_FIELDS');
    }

    if (channel !== 'email' && channel !== 'sms') {
      return apiError('Channel must be "email" or "sms"', 400, 'INVALID_CHANNEL');
    }

    if (channel === 'email') {
      // ---- SEND EMAIL ----
      let emailSubject = subject || 'Message from Infinity Legal SA';
      let emailHtml = content || '';
      let emailText = content || '';

      if (template) {
        const rendered = renderEmailTemplate(template, variables);
        if (rendered) {
          emailSubject = rendered.subject;
          emailHtml = rendered.html;
          emailText = rendered.text;
        } else {
          return apiError(`Template "${template}" not found`, 400, 'TEMPLATE_NOT_FOUND');
        }
      } else if (!content) {
        return apiError('Either template or body content is required', 400, 'MISSING_CONTENT');
      }

      const result = await sendEmail({
        to,
        subject: emailSubject,
        html: emailHtml,
        text: emailText,
        category: category || (template || 'custom'),
        userId,
        recipientName,
      });

      if (!result.success) {
        return apiError(`Failed to send email: ${result.error}`, 500, 'EMAIL_SEND_FAILED');
      }

      // Audit log (Fix 8): record the outbound communication.
      await createAuditLog({
        user_id: auth.user.userId,
        action: 'COMMUNICATION_SENT',
        resource_type: 'communication',
        details: {
          channel: 'email',
          template_id: template || null,
          recipient_count: 1,
        },
        ip_address: request.headers.get('x-forwarded-for') || undefined,
        user_agent: request.headers.get('user-agent') || undefined,
      });

      return apiResponse({
        message: isEmailConfigured() ? 'Email sent successfully' : 'Email simulated (configure RESEND_API_KEY for real sending)',
        channel: 'email',
        messageId: result.messageId,
        provider: result.provider,
      });
    } else {
      // ---- SEND SMS ----
      let smsMessage = content || '';

      if (template) {
        const rendered = renderSmsTemplate(template, variables);
        if (rendered) {
          smsMessage = rendered;
        } else {
          return apiError(`SMS template "${template}" not found`, 400, 'TEMPLATE_NOT_FOUND');
        }
      } else if (!content) {
        return apiError('Either template or body content is required', 400, 'MISSING_CONTENT');
      }

      // Validate phone number
      const formatted = formatSaPhone(to);
      if (!formatted) {
        return apiError('Invalid phone number format. Use SA format: 0681234567 or +27681234567', 400, 'INVALID_PHONE');
      }

      const result = await sendSms({
        to,
        message: smsMessage,
        category: category || (template || 'custom'),
        userId,
        recipientName,
      });

      if (!result.success) {
        return apiError(`Failed to send SMS: ${result.error}`, 500, 'SMS_SEND_FAILED');
      }

      // Audit log (Fix 8): record the outbound communication.
      await createAuditLog({
        user_id: auth.user.userId,
        action: 'COMMUNICATION_SENT',
        resource_type: 'communication',
        details: {
          channel: 'sms',
          template_id: template || null,
          recipient_count: 1,
        },
        ip_address: request.headers.get('x-forwarded-for') || undefined,
        user_agent: request.headers.get('user-agent') || undefined,
      });

      return apiResponse({
        message: isSmsConfigured() ? 'SMS sent successfully' : "SMS simulated (configure Africa's Talking for real sending)",
        channel: 'sms',
        messageId: result.messageId,
        provider: result.provider,
      });
    }
  } catch (error) {
    console.error('[Communications/Send] Error:', error);
    return apiError('Failed to send communication', 500, 'SEND_ERROR');
  }
}
