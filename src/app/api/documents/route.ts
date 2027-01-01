/**
 * GET /api/documents - List documents with pagination and filtering via Prisma
 * POST /api/documents - Create a new document
 */

import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { hasPermission, PERMISSIONS, type RoleKey } from '@/lib/auth';
import { apiRateLimiter, uploadRateLimiter, sanitizeFilename } from '@/lib/security';
import { apiError, apiResponse, checkRateLimit, createPaginationResult, getPaginationParams, parseJsonBody, requireAuth } from '@/lib/middleware';

// Valid enum values per schema
const VALID_DOCUMENT_TYPES = ['id_document', 'contract', 'court_filing', 'correspondence', 'evidence', 'financial', 'medical', 'police_report', 'affidavit', 'other'];
const VALID_STATUSES = ['uploading', 'uploaded', 'reviewing', 'approved', 'rejected', 'archived'];

// Upload restrictions — the API stores file metadata (uploads themselves go to
// object storage separately), but the metadata must still be constrained so a
// malicious client cannot register arbitrary paths/MIME types for later abuse.
const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/tiff',
  'text/plain',
  'text/csv',
  'application/zip',
];
const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25MB
const MAX_FILENAME_LENGTH = 255;

// GET - List documents with pagination and filters
export async function GET(request: NextRequest) {
  try {
    const rl = await checkRateLimit(request, apiRateLimiter, 'documents');
    if (!rl.allowed) return apiError('Too many requests', 429, 'RATE_LIMITED', rl.headers);

    const auth = await requireAuth(request);
    if (!auth.authenticated) return auth.error!;

    if (!hasPermission(auth.user.role as RoleKey, PERMISSIONS.VIEW_DOCUMENTS)) {
      return apiError('Insufficient permissions', 403, 'FORBIDDEN');
    }

    const { page, perPage } = getPaginationParams(request);
    const url = new URL(request.url);

    const case_id = url.searchParams.get('case_id');
    const document_type = url.searchParams.get('document_type');
    const status = url.searchParams.get('status');
    const uploaded_by = url.searchParams.get('uploaded_by');
    const search = url.searchParams.get('search');

    // Build where clause
    const where: Record<string, unknown> = {};

    if (case_id) where.case_id = case_id;
    if (document_type) where.document_type = document_type;
    if (status) where.status = status;
    if (uploaded_by) where.uploaded_by = uploaded_by;
    if (search) {
      where.OR = [
        { file_name: { contains: search } },
        { description: { contains: search } },
      ];
    }

    // Role-based filtering
    const role = auth.user.role as RoleKey;
    if (!hasPermission(role, PERMISSIONS.VIEW_ALL_CASES)) {
      // Clients can only see documents for their cases
      const clientProfile = await db.client.findUnique({
        where: { user_id: auth.user.userId },
      });
      if (clientProfile) {
        where.case = { client_id: clientProfile.id };
      } else {
        // Attorney: see documents for cases assigned to them
        where.case = { attorney_id: auth.user.userId };
      }
    }

    const [documents, total] = await Promise.all([
      db.document.findMany({
        where,
        include: {
          uploader: { select: { id: true, full_name: true, email: true, role: true } },
          case: { select: { id: true, case_ref: true, title: true, status: true } },
        },
        orderBy: { created_at: 'desc' },
        skip: (page - 1) * perPage,
        take: perPage,
      }),
      db.document.count({ where }),
    ]);

    return apiResponse({
      data: documents || [],
      pagination: createPaginationResult(total, page, perPage),
    });
  } catch (error) {
    console.error('Documents list error:', error);
    return apiError('Failed to load documents', 500, 'DOCUMENTS_ERROR');
  }
}

// POST - Create a new document
export async function POST(request: NextRequest) {
  try {
    const rl = await checkRateLimit(request, uploadRateLimiter, 'documents:upload');
    if (!rl.allowed) return apiError('Too many requests', 429, 'RATE_LIMITED', rl.headers);

    const auth = await requireAuth(request);
    if (!auth.authenticated) return auth.error!;

    if (!hasPermission(auth.user.role as RoleKey, PERMISSIONS.UPLOAD_DOCUMENT)) {
      return apiError('Insufficient permissions', 403, 'FORBIDDEN');
    }

    const parsed = await parseJsonBody(request);
    if (!parsed.ok) return parsed.error;
    const body = parsed.data;
    const {
      case_id,
      title,
      file_name,
      file_path,
      file_size,
      mime_type,
      document_type,
      description,
      is_confidential,
    } = body;

    // Validate required fields
    if (!file_name || !file_path || !document_type) {
      return apiError(
        'file_name, file_path, and document_type are required',
        400,
        'MISSING_FIELDS'
      );
    }

    // Validate document_type enum
    if (!VALID_DOCUMENT_TYPES.includes(document_type)) {
      return apiError(
        `Invalid document_type. Must be one of: ${VALID_DOCUMENT_TYPES.join(', ')}`,
        400,
        'INVALID_DOCUMENT_TYPE'
      );
    }

    // ---- Upload restrictions (SECURITY: restrict file uploads) ----
    if (typeof file_name !== 'string' || file_name.length > MAX_FILENAME_LENGTH) {
      return apiError('Invalid file_name (max 255 characters)', 400, 'INVALID_FILE_NAME');
    }
    if (typeof file_path !== 'string' || file_path.includes('..') || file_path.startsWith('/') || /^[a-zA-Z]:\\/.test(file_path)) {
      return apiError('file_path must be a relative storage path without traversal sequences', 400, 'INVALID_FILE_PATH');
    }
    if (file_size !== undefined && file_size !== null) {
      const size = typeof file_size === 'string' ? parseInt(file_size, 10) : file_size;
      if (typeof size !== 'number' || !Number.isFinite(size) || size < 0 || size > MAX_FILE_SIZE_BYTES) {
        return apiError(`Invalid file_size (max ${Math.round(MAX_FILE_SIZE_BYTES / 1024 / 1024)}MB)`, 400, 'INVALID_FILE_SIZE');
      }
    }
    if (mime_type !== undefined && mime_type !== null) {
      if (typeof mime_type !== 'string' || !ALLOWED_MIME_TYPES.includes(mime_type)) {
        return apiError(
          `Unsupported file type. Allowed: ${ALLOWED_MIME_TYPES.join(', ')}`,
          400,
          'UNSUPPORTED_MEDIA_TYPE'
        );
      }
    }

    // Validate case exists if provided — AND (SECURITY: IDOR fix) verify the
    // uploader is allowed to attach documents to that case. Staff can attach to
    // any case; clients only to their own, attorneys only to cases assigned to
    // them (mirrors the GET-list scoping and the [id] route's ownership check).
    if (case_id) {
      const caseRecord = await db.case.findUnique({
        where: { id: case_id },
        include: { client: { select: { user_id: true } } },
      });
      if (!caseRecord) {
        return apiError('Case not found', 404, 'CASE_NOT_FOUND');
      }
      if (!hasPermission(auth.user.role as RoleKey, PERMISSIONS.VIEW_ALL_CASES)) {
        const caseOwnerUserId = caseRecord.client?.user_id;
        if (caseOwnerUserId !== auth.user.userId && caseRecord.attorney_id !== auth.user.userId) {
          return apiError('Forbidden: you do not have access to this case', 403, 'FORBIDDEN');
        }
      }
    }

    const document = await db.document.create({
      data: {
        case_id: case_id || null,
        uploaded_by: auth.user.userId,
        title: title || null,
        file_name: sanitizeFilename(file_name),
        file_path,
        file_size: file_size || null,
        mime_type: mime_type || null,
        document_type,
        description: description || null,
        is_confidential: is_confidential || false,
        status: 'uploaded',
      },
      include: {
        uploader: { select: { id: true, full_name: true, email: true, role: true } },
        case: { select: { id: true, case_ref: true, title: true } },
      },
    });

    return apiResponse(document, 201);
  } catch (error) {
    console.error('Create document error:', error);
    return apiError('Failed to create document', 500, 'CREATE_DOCUMENT_ERROR');
  }
}
