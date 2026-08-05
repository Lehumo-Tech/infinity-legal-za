/**
 * PII field encryption — transparent at-rest encryption for sensitive fields.
 *
 * WHY: POPIA requires that SA ID numbers, phone numbers, and privileged legal
 * communications be encrypted at rest. The `encrypt()`/`decrypt()` helpers in
 * security.ts exist but were never wired into the data layer. This module
 * applies them transparently via a Prisma Client extension so application code
 * doesn't change — it still reads/writes plaintext `phone`, `id_number`, and
 * `Message.content`, and the extension handles encryption behind the scenes.
 *
 * ENCRYPTED FIELDS:
 *   User.id_number      — SA national ID (13 digits, highest sensitivity)
 *   User.phone          — SA phone number
 *   User.emergency_contact — JSON { name, phone, relationship }
 *   User.next_of_kin    — JSON { name, phone, relationship }
 *   Client.id_number    — SA national ID
 *   Message.content     — privileged legal communications
 *
 * SEARCHABILITY: None of these fields are used in WHERE clauses (verified by
 * grep), so no hash columns are needed. If future code needs to search by
 * phone, add a `phone_hash` (HMAC) column and search on that.
 *
 * MIGRATION: Existing plaintext rows are handled by `safeDecrypt()` — it
 * returns the original value if decryption fails (i.e. the value is still
 * plaintext). Run `scripts/encrypt-existing-pii.ts` to encrypt all existing
 * data in place.
 *
 * THREAT MODEL: Protects against database file theft (e.g. lost laptop with
 * SQLite file, compromised DB backup, SQL injection dumping columns). Does NOT
 * protect against a compromised application server (the ENCRYPTION_KEY is in
 * process memory) — that requires HSM/KMS, a future enhancement.
 */

import { encrypt, decrypt } from '@/lib/security';
import { createHmac } from 'crypto';

// ---------------------------------------------------------------------------
// safeDecrypt — returns plaintext if the value isn't encrypted yet
// (handles the migration period + defense-in-depth)
// ---------------------------------------------------------------------------

const ENCRYPTED_PREFIX = /^[0-9a-f]{32}:[0-9a-f]{32}:[0-9a-f]+$/;

function isEncrypted(value: unknown): value is string {
  return typeof value === 'string' && ENCRYPTED_PREFIX.test(value);
}

function safeDecrypt(value: unknown): unknown {
  if (value == null) return value;
  if (!isEncrypted(value)) return value; // plaintext — return as-is
  try {
    return decrypt(value);
  } catch {
    // Decryption failed (wrong key, corrupted data) — return the raw value
    // rather than crashing the request. Log it server-side.
    console.error('[pii] decrypt failed — returning raw value');
    return value;
  }
}

function safeEncrypt(value: unknown): unknown {
  if (value == null || value === '') return value;
  if (typeof value !== 'string') return value;
  // Don't double-encrypt
  if (isEncrypted(value)) return value;
  return encrypt(value);
}

// JSON fields (emergency_contact, next_of_kin) are stored as JSON strings.
// Encrypt the entire JSON string so the structure is hidden.
function safeEncryptJson(value: unknown): unknown {
  if (value == null) return value;
  if (typeof value === 'string') return safeEncrypt(value);
  // Prisma Json fields arrive as objects — stringify, encrypt, store as string.
  // On read, Prisma returns them as parsed objects (if stored as valid JSON)
  // or as strings (if encrypted). safeDecryptJson handles both.
  try {
    return safeEncrypt(JSON.stringify(value));
  } catch {
    return value;
  }
}

function safeDecryptJson(value: unknown): unknown {
  if (value == null) return value;
  if (typeof value === 'string' && isEncrypted(value)) {
    try {
      const decrypted = decrypt(value);
      try {
        return JSON.parse(decrypted);
      } catch {
        return decrypted;
      }
    } catch {
      return value;
    }
  }
  return value; // already a parsed object (Prisma Json) or plaintext
}

// ---------------------------------------------------------------------------
// PII field configuration — which fields on which models get encrypted
// ---------------------------------------------------------------------------

type StringPIIModel = 'user' | 'client' | 'message';
type JsonPIIModel = 'user';

const STRING_PII_FIELDS: Record<StringPIIModel, string[]> = {
  user: ['id_number', 'phone'],
  client: ['id_number'],
  message: ['content'],
};

const JSON_PII_FIELDS: Record<JsonPIIModel, string[]> = {
  user: ['emergency_contact', 'next_of_kin'],
};

// ---------------------------------------------------------------------------
// Helpers to encrypt/decrypt specific fields on a result object
// ---------------------------------------------------------------------------

function encryptFieldsOnData(
  data: Record<string, unknown>,
  model: StringPIIModel | JsonPIIModel
): void {
  const stringFields = STRING_PII_FIELDS[model as StringPIIModel];
  if (stringFields) {
    for (const field of stringFields) {
      if (field in data && data[field] !== undefined) {
        data[field] = safeEncrypt(data[field]);
      }
    }
  }
  const jsonFields = JSON_PII_FIELDS[model as JsonPIIModel];
  if (jsonFields) {
    for (const field of jsonFields) {
      if (field in data && data[field] !== undefined) {
        data[field] = safeEncryptJson(data[field]);
      }
    }
  }
}

function decryptFieldsOnResult(result: unknown): void {
  if (!result || typeof result !== 'object') return;
  // Determine which model this is by checking for known PII fields
  const obj = result as Record<string, unknown>;
  const stringFields = Object.values(STRING_PII_FIELDS).flat();
  const jsonFields = Object.values(JSON_PII_FIELDS).flat();
  for (const field of stringFields) {
    if (field in obj) {
      obj[field] = safeDecrypt(obj[field]);
    }
  }
  for (const field of jsonFields) {
    if (field in obj) {
      obj[field] = safeDecryptJson(obj[field]);
    }
  }
}

function decryptResults(results: unknown): unknown {
  if (Array.isArray(results)) {
    results.forEach(decryptFieldsOnResult);
  } else {
    decryptFieldsOnResult(results);
  }
  return results;
}

// ---------------------------------------------------------------------------
// The Prisma extension — applied in db.ts via db.$extends(...)
// ---------------------------------------------------------------------------

export function createPIIExtension() {
  return {
    query: {
      // ---- USER ----
      user: {
        async create({ args, query }: any) {
          encryptFieldsOnData(args.data, 'user');
          const result = await query(args);
          decryptFieldsOnResult(result);
          return result;
        },
        async createMany({ args, query }: any) {
          const data = Array.isArray(args.data) ? args.data : [args.data];
          data.forEach((d: Record<string, unknown>) => encryptFieldsOnData(d, 'user'));
          return query(args);
        },
        async update({ args, query }: any) {
          if (args.data) encryptFieldsOnData(args.data, 'user');
          const result = await query(args);
          decryptFieldsOnResult(result);
          return result;
        },
        async upsert({ args, query }: any) {
          if (args.create) encryptFieldsOnData(args.create, 'user');
          if (args.update) encryptFieldsOnData(args.update, 'user');
          const result = await query(args);
          decryptFieldsOnResult(result);
          return result;
        },
        async findUnique({ args, query }: any) {
          const result = await query(args);
          decryptFieldsOnResult(result);
          return result;
        },
        async findUniqueOrThrow({ args, query }: any) {
          const result = await query(args);
          decryptFieldsOnResult(result);
          return result;
        },
        async findFirst({ args, query }: any) {
          const result = await query(args);
          decryptFieldsOnResult(result);
          return result;
        },
        async findFirstOrThrow({ args, query }: any) {
          const result = await query(args);
          decryptFieldsOnResult(result);
          return result;
        },
        async findMany({ args, query }: any) {
          const results = await query(args);
          return decryptResults(results) as any;
        },
      },
      // ---- CLIENT ----
      client: {
        async create({ args, query }: any) {
          encryptFieldsOnData(args.data, 'client');
          const result = await query(args);
          decryptFieldsOnResult(result);
          return result;
        },
        async createMany({ args, query }: any) {
          const data = Array.isArray(args.data) ? args.data : [args.data];
          data.forEach((d: Record<string, unknown>) => encryptFieldsOnData(d, 'client'));
          return query(args);
        },
        async update({ args, query }: any) {
          if (args.data) encryptFieldsOnData(args.data, 'client');
          const result = await query(args);
          decryptFieldsOnResult(result);
          return result;
        },
        async upsert({ args, query }: any) {
          if (args.create) encryptFieldsOnData(args.create, 'client');
          if (args.update) encryptFieldsOnData(args.update, 'client');
          const result = await query(args);
          decryptFieldsOnResult(result);
          return result;
        },
        async findUnique({ args, query }: any) {
          const result = await query(args);
          decryptFieldsOnResult(result);
          return result;
        },
        async findUniqueOrThrow({ args, query }: any) {
          const result = await query(args);
          decryptFieldsOnResult(result);
          return result;
        },
        async findFirst({ args, query }: any) {
          const result = await query(args);
          decryptFieldsOnResult(result);
          return result;
        },
        async findFirstOrThrow({ args, query }: any) {
          const result = await query(args);
          decryptFieldsOnResult(result);
          return result;
        },
        async findMany({ args, query }: any) {
          const results = await query(args);
          return decryptResults(results) as any;
        },
      },
      // ---- MESSAGE ----
      message: {
        async create({ args, query }: any) {
          encryptFieldsOnData(args.data, 'message');
          const result = await query(args);
          decryptFieldsOnResult(result);
          return result;
        },
        async createMany({ args, query }: any) {
          const data = Array.isArray(args.data) ? args.data : [args.data];
          data.forEach((d: Record<string, unknown>) => encryptFieldsOnData(d, 'message'));
          return query(args);
        },
        async update({ args, query }: any) {
          if (args.data) encryptFieldsOnData(args.data, 'message');
          const result = await query(args);
          decryptFieldsOnResult(result);
          return result;
        },
        async upsert({ args, query }: any) {
          if (args.create) encryptFieldsOnData(args.create, 'message');
          if (args.update) encryptFieldsOnData(args.update, 'message');
          const result = await query(args);
          decryptFieldsOnResult(result);
          return result;
        },
        async findUnique({ args, query }: any) {
          const result = await query(args);
          decryptFieldsOnResult(result);
          return result;
        },
        async findUniqueOrThrow({ args, query }: any) {
          const result = await query(args);
          decryptFieldsOnResult(result);
          return result;
        },
        async findFirst({ args, query }: any) {
          const result = await query(args);
          decryptFieldsOnResult(result);
          return result;
        },
        async findFirstOrThrow({ args, query }: any) {
          const result = await query(args);
          decryptFieldsOnResult(result);
          return result;
        },
        async findMany({ args, query }: any) {
          const results = await query(args);
          return decryptResults(results) as any;
        },
      },
    },
  } as any;
}

// ---------------------------------------------------------------------------
// HMAC hash helper — for future search-by-phone / search-by-id-number
// (not currently used, but available so future code can add a *_hash column
// and search on it instead of the encrypted value)
// ---------------------------------------------------------------------------

export function hashPII(value: string): string {
  // SECURITY: never fall back to a hardcoded dev key — require ENCRYPTION_KEY.
  const key = process.env.ENCRYPTION_KEY;
  if (!key || key.length < 32) {
    throw new Error(
      'ENCRYPTION_KEY must be set (>=32 chars) to hash PII. ' +
      'Generate one with `openssl rand -hex 32` and put it in .env.local.'
    );
  }
  return createHmac('sha256', key).update(value).digest('hex');
}
