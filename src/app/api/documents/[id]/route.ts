/**
 * GET/PUT/DELETE /api/documents/[id] - Get/Update/Delete a single document via Prisma
 */

import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { hasPermission, PERMISSIONS, isStaff, type RoleKey } from '@/lib/auth';
import { apiRateLimiter, sanitizeString } from '@/lib/security';
import { apiError, apiResponse, checkRateLimit, parseJsonBody, requireAuth } from '@/lib/middleware';
import { createAuditLog } from '@/lib/audit';

// Valid enum values per schema
const VALID_STATUSES = ['uploading', 'uploaded', 'reviewing', 'approved', 'rejected', 'archived'];
const VALID_DOCUMENT_TYPES = ['id_document', 'contract', 'court_filing', 'correspondence', 'evidence', 'financial', 'medical', 'police_report', 'affidavit', 'other'];

/**
 * SECURITY (IDOR fix): verify that the requesting user is allowed to access
 * the given document. Allowed if any of the following holds:
 *   1. They uploaded the document (`uploaded_by === user.id`)
 *   2. They own the case the document belongs to (via Case.client.user_id)
 *   3. They are a staff member (any role in ROLE_GROUPS.ALL_STAFF)
 *
 * Returns `null` when access is allowed, otherwise an apiError response.
 */
function assertDocumentOwnership(
  document: { uploaded_by: string | null; case: { client: { user_id: string } | null } | null },
  user: { userId: string; role: string }
): ReturnType<typeof apiError> | null {
  if (isStaff(user.role as RoleKey)) return null;
  if (document.uploaded_by && document.uploaded_by === user.userId) return null;
  if (document.case?.client?.user_id && document.case.client.user_id === user.userId) return null;
  return apiError('Forbidden: you do not have access to this document', 403, 'FORBIDDEN');
}

// GET - Get single document by ID
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const rl = await checkRateLimit(request, apiRateLimiter, 'documents');
    if (!rl.allowed) return apiError('Too many requests', 429, 'RATE_LIMITED', rl.headers);

    const auth = await requireAuth(request);
    if (!auth.authenticated) return auth.error!;

    if (!hasPermission(auth.user.role as RoleKey, PERMISSIONS.VIEW_DOCUMENTS)) {
      return apiError('Insufficient permissions', 403, 'FORBIDDEN');
    }

    const { id } = await params;

    const document = await db.document.findUnique({
      where: { id },
      include: {
        case: {
          select: {
            id: true,
            case_ref: true,
            title: true,
            status: true,
            client: { select: { user_id: true } },
          },
        },
        uploader: { select: { id: true, full_name: true, email: true, role: true } },
      },
    });

    if (!document) {
      return apiError('Document not found', 404, 'DOCUMENT_NOT_FOUND');
    }

    // IDOR fix: ownership / staff check
    const forbidden = assertDocumentOwnership(document, auth.user);
    if (forbidden) return forbidden;

    return apiResponse(document);
  } catch (error) {
    console.error('Get document error:', error);
    return apiError('Failed to load document', 500, 'DOCUMENT_ERROR');
  }
}

// PUT - Update a document
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const rl = await checkRateLimit(request, apiRateLimiter, 'documents');
    if (!rl.allowed) return apiError('Too many requests', 429, 'RATE_LIMITED', rl.headers);

    const auth = await requireAuth(request);
    if (!auth.authenticated) return auth.error!;

    // Permission gate: caller must have EDIT_DOCUMENT permission
    if (!hasPermission(auth.user.role as RoleKey, PERMISSIONS.EDIT_DOCUMENT)) {
      return apiError('Insufficient permissions', 403, 'FORBIDDEN');
    }

    const { id } = await params;

    // Verify document exists — include the relations needed for the
    // IDOR ownership check below.
    const existingDoc = await db.document.findUnique({
      where: { id },
      include: {
        case: {
          select: {
            id: true,
            case_ref: true,
            title: true,
            client: { select: { user_id: true } },
          },
        },
      },
    });

    if (!existingDoc) {
      return apiError('Document not found', 404, 'DOCUMENT_NOT_FOUND');
    }

    // IDOR fix: ownership / staff check
    const forbidden = assertDocumentOwnership(existingDoc, auth.user);
    if (forbidden) return forbidden;

    const parsed = await parseJsonBody(request);
    if (!parsed.ok) return parsed.error;
    const body = parsed.data;
    const {
      description,
      document_type,
      status,
      tags,
      is_confidential,
    } = body;

    // Validate status enum if provided
    if (status && !VALID_STATUSES.includes(status)) {
      return apiError(`Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}`, 400, 'INVALID_STATUS');
    }

    // Validate document_type if provided
    if (document_type && !VALID_DOCUMENT_TYPES.includes(document_type)) {
      return apiError(`Invalid document_type. Must be one of: ${VALID_DOCUMENT_TYPES.join(', ')}`, 400, 'INVALID_DOCUMENT_TYPE');
    }

    // If status changes to 'approved', require APPROVE_DOCUMENT permission
    if (status === 'approved' && existingDoc.status !== 'approved') {
      if (!hasPermission(auth.user.role as RoleKey, PERMISSIONS.APPROVE_DOCUMENT)) {
        return apiError('Insufficient permissions to approve document', 403, 'FORBIDDEN');
      }
    }

    // Build update data — increment version on each update
    const updateData: Record<string, unknown> = {
      version: existingDoc.version + 1,
    };

    if (description !== undefined) updateData.description = description ? sanitizeString(description) : null;
    if (document_type !== undefined) updateData.document_type = document_type;
    if (status !== undefined) updateData.status = status;
    if (tags !== undefined) updateData.tags = tags;
    if (is_confidential !== undefined) updateData.is_confidential = is_confidential;

    const updatedDoc = await db.document.update({
      where: { id },
      data: updateData,
      include: {
        case: { select: { id: true, case_ref: true, title: true } },
        uploader: { select: { id: true, full_name: true, email: true } },
      },
    });

    await createAuditLog({
      user_id: auth.user.userId,
      action: 'UPDATE_DOCUMENT',
      resource_type: 'document',
      resource_id: id,
      details: { message: `Document "${existingDoc.file_name}" updated (v${updatedDoc.version})` },
    });

    return apiResponse(updatedDoc);
  } catch (error) {
    console.error('Update document error:', error);
    return apiError('Failed to update document', 500, 'UPDATE_DOCUMENT_ERROR');
  }
}

// DELETE - Delete a document
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const rl = await checkRateLimit(request, apiRateLimiter, 'documents');
    if (!rl.allowed) return apiError('Too many requests', 429, 'RATE_LIMITED', rl.headers);

    const auth = await requireAuth(request);
    if (!auth.authenticated) return auth.error!;

    if (!hasPermission(auth.user.role as RoleKey, PERMISSIONS.DELETE_DOCUMENT)) {
      return apiError('Insufficient permissions', 403, 'FORBIDDEN');
    }

    const { id } = await params;

    // Verify document exists — include the relations needed for the
    // IDOR ownership check below.
    const existingDoc = await db.document.findUnique({
      where: { id },
      select: {
        id: true,
        file_name: true,
        uploaded_by: true,
        case: { select: { client: { select: { user_id: true } } } },
      },
    });

    if (!existingDoc) {
      return apiError('Document not found', 404, 'DOCUMENT_NOT_FOUND');
    }

    // IDOR fix: ownership / staff check
    const forbidden = assertDocumentOwnership(existingDoc, auth.user);
    if (forbidden) return forbidden;

    await db.document.delete({ where: { id } });

    await createAuditLog({
      user_id: auth.user.userId,
      action: 'DELETE_DOCUMENT',
      resource_type: 'document',
      resource_id: id,
      details: { message: `Document "${existingDoc.file_name}" deleted` },
    });

    return apiResponse({ message: 'Document deleted successfully' });
  } catch (error) {
    console.error('Delete document error:', error);
    return apiError('Failed to delete document', 500, 'DELETE_DOCUMENT_ERROR');
  }
}
