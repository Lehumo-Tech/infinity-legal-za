/**
 * Secure logger — wraps console.error/console.log with automatic PII redaction.
 *
 * WHY: The raw `console.error('Foo error:', error)` pattern used throughout the
 * API routes dumps Prisma errors (which include bound query parameters — emails,
 * SA ID numbers, phone numbers) verbatim into stdout. For a POPIA-regulated
 * legal platform this is a compliance failure. This module replaces that pattern
 * with a redacting wrapper so PII never reaches the log stream.
 *
 * USAGE (drop-in replacement):
 *   // before:
 *   console.error('Cases list error:', error);
 *   // after:
 *   import { logger } from '@/lib/logger';
 *   logger.error('Cases list error:', error);
 *
 * The logger accepts the same args as console.* — strings, objects, errors.
 * Objects are deep-stringified then PII-redacted (SA IDs, phones, cards, emails).
 */

import { redactPII } from '@/lib/security';

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function safeStringify(value: unknown): string {
  if (value === null || value === undefined) return String(value);
  if (typeof value === 'string') return value;
  if (value instanceof Error) {
    // Include name + message + stack, but NOT non-enumerable custom props
    // (which might hold PII the error message doesn't).
    return `${value.name}: ${value.message}\n${value.stack ?? ''}`;
  }
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    // Circular reference or BigInt — fall back to String()
    return String(value);
  }
}

function redactValue(value: unknown): string {
  return redactPII(safeStringify(value));
}

// ---------------------------------------------------------------------------
// Public logger
// ---------------------------------------------------------------------------

export const logger = {
  error(...args: unknown[]): void {
    const redacted = args.map(redactValue).join(' ');
    console.error(redacted);
  },

  warn(...args: unknown[]): void {
    const redacted = args.map(redactValue).join(' ');
    console.warn(redacted);
  },

  info(...args: unknown[]): void {
    const redacted = args.map(redactValue).join(' ');
    console.info(redacted);
  },

  debug(...args: unknown[]): void {
    // Debug is gated on NODE_ENV === 'development' so PII never leaks in prod
    // debug output even if a developer forgets to remove a log.
    if (process.env.NODE_ENV !== 'development') return;
    const redacted = args.map(redactValue).join(' ');
    console.debug(redacted);
  },

  /** Raw log — use for non-PII structured data (request IDs, counts, timings). */
  raw(...args: unknown[]): void {
    console.log(...args);
  },
};

export default logger;
