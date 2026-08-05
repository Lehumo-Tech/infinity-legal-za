/**
 * Infinity Legal ZA - Unified Rate-Limit Enforcement
 *
 * This module is the single entry point for rate-limit checks across the app.
 * It uses Upstash Redis (distributed, works in serverless/production) when
 * configured, and falls back to the existing in-memory `RateLimiter` class in
 * dev (or when Upstash is unreachable). On Upstash errors it FAILS OPEN — a
 * down rate-limiter must never block a legitimate request.
 *
 * Public API:
 *   - enforceRateLimit(req, limiter, keySuffix?) → { allowed, headers }
 *   - registerLimiterConfig(limiter, config)     → register a pre-configured
 *     RateLimiter instance's config so it can be looked up later
 *   - getConfigForLimiter(limiter)               → look up a registered config
 *
 * The pre-configured limiters from `@/lib/security` (apiRateLimiter, authRateLimiter,
 * etc.) are registered at the bottom of this file.
 */

import { NextRequest } from 'next/server';
import type { Duration } from '@upstash/ratelimit';
import { validateToken } from '@/lib/local-auth';
import { isUpstashEnabled, checkUpstashRateLimit } from '@/lib/upstash';
import {
  RateLimiter,
  apiRateLimiter,
  authRateLimiter,
  signupRateLimiter,
  uploadRateLimiter,
  searchRateLimiter,
  contactRateLimiter,
  aiChatRateLimiter,
  intakeRateLimiter,
  communicationsRateLimiter,
} from '@/lib/security';

// ============================================
// TYPES
// ============================================

export interface LimiterConfig {
  windowMs: number;
  max: number;
}

export interface RateLimitResult {
  allowed: boolean;
  headers: {
    'X-RateLimit-Limit': string;
    'X-RateLimit-Remaining': string;
    'X-RateLimit-Reset': string;
  };
}

// ============================================
// LIMITER CONFIG REGISTRY
// ============================================
// We can't read the `maxRequests`/`windowMs` private fields of an existing
// RateLimiter instance without modifying the class. Instead, register each
// pre-configured limiter's config here once at module load, then look it up
// by instance reference when checkRateLimit() is called from a route handler.

const limiterConfigRegistry = new WeakMap<RateLimiter, LimiterConfig>();

export function registerLimiterConfig(limiter: RateLimiter, config: LimiterConfig): void {
  limiterConfigRegistry.set(limiter, config);
}

export function getConfigForLimiter(limiter: RateLimiter): LimiterConfig | undefined {
  return limiterConfigRegistry.get(limiter);
}

// Register all pre-configured limiters from security.ts so checkRateLimit() can
// extract their (max, windowMs) without modifying the RateLimiter class.
registerLimiterConfig(apiRateLimiter, { max: 60, windowMs: 60_000 });
registerLimiterConfig(authRateLimiter, { max: 5, windowMs: 300_000 });
registerLimiterConfig(signupRateLimiter, { max: 3, windowMs: 3_600_000 });
registerLimiterConfig(uploadRateLimiter, { max: 10, windowMs: 60_000 });
registerLimiterConfig(searchRateLimiter, { max: 20, windowMs: 60_000 });
registerLimiterConfig(contactRateLimiter, { max: 5, windowMs: 300_000 });
registerLimiterConfig(aiChatRateLimiter, { max: 20, windowMs: 60_000 });
registerLimiterConfig(intakeRateLimiter, { max: 5, windowMs: 3_600_000 });
registerLimiterConfig(communicationsRateLimiter, { max: 30, windowMs: 60_000 });

// ============================================
// IN-MEMORY FALLBACK CACHE (keyed by config)
// ============================================
// When Upstash isn't configured (dev), we still need an in-memory limiter.
// Cache one RateLimiter per unique (max, windowMs) so we don't recreate the
// Map on every request.

const inMemoryLimiters = new Map<string, RateLimiter>();

function getOrCreateInMemoryLimiter(config: LimiterConfig): RateLimiter {
  const cacheKey = `${config.max}:${config.windowMs}`;
  let limiter = inMemoryLimiters.get(cacheKey);
  if (!limiter) {
    limiter = new RateLimiter(config.max, config.windowMs);
    inMemoryLimiters.set(cacheKey, limiter);
  }
  return limiter;
}

// One-shot dev warning: the very first request when Upstash is not configured
// logs a warning so the developer knows their rate limiter is dev-only.
let inMemoryFallbackWarned = false;

// ============================================
// HELPERS
// ============================================

/**
 * Convert a windowMs duration into an @upstash/ratelimit Duration string
 * (e.g., 60_000 → '1 m', 300_000 → '5 m', 3_600_000 → '1 h').
 * The return type is the `Duration` template-literal type from @upstash/ratelimit
 * (`${number} ${'ms' | 's' | 'm' | 'h' | 'd'}`) so it can be passed directly to
 * `Ratelimit.slidingWindow()` and `checkUpstashRateLimit()` without a cast.
 */
function windowMsToUpstashString(windowMs: number): Duration {
  if (windowMs >= 3_600_000 && windowMs % 3_600_000 === 0) {
    return `${windowMs / 3_600_000} h` as Duration;
  }
  if (windowMs >= 60_000 && windowMs % 60_000 === 0) {
    return `${windowMs / 60_000} m` as Duration;
  }
  if (windowMs >= 1_000 && windowMs % 1_000 === 0) {
    return `${windowMs / 1_000} s` as Duration;
  }
  return `${windowMs} ms` as Duration;
}

/**
 * Extract the user ID from the request's JWT.
 *
 * Checks the Authorization: Bearer <token> header first, then the auth-token
 * cookie. Uses pure JWT validation (HMAC signature + expiry — NO DB lookup)
 * because the actual auth check happens later in requireAuth(). For
 * rate-limiting purposes we only need the identifier from a validly-signed,
 * non-expired token; if the token is invalid or missing we fall back to the
 * anonymous IP-based key.
 */
function extractUserIdFromRequest(req: NextRequest): string | null {
  // 1) Authorization: Bearer <token>
  const authHeader = req.headers.get('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    const payload = validateToken(token);
    if (payload) return payload.sub;
  }

  // 2) auth-token cookie
  const cookieToken = req.cookies.get('auth-token')?.value;
  if (cookieToken) {
    const payload = validateToken(cookieToken);
    if (payload) return payload.sub;
  }

  return null;
}

// ============================================
// MAIN ENTRY POINT
// ============================================

/**
 * Enforce a rate limit on the request.
 *
 * @param req       The NextRequest being limited.
 * @param limiter   The limiter config: { windowMs, max }.
 * @param keySuffix Optional per-route/per-handler disambiguator (e.g., 'cases',
 *                  'documents:upload'). Appended to the key so multiple handlers
 *                  on the same route can have independent buckets.
 *
 * Behavior:
 *   - Key: `ip:user_id` when the request carries a valid JWT (cookie or Authorization
 *     header), else `ip:endpoint`. With `keySuffix`: `ip:<base>:<suffix>`.
 *   - Upstash enabled → distributed limiter (works across serverless instances).
 *   - Upstash disabled → in-memory limiter (dev only; one-shot warning logged).
 *   - Upstash error   → FAILS OPEN (logs + falls through to in-memory as a
 *     secondary backstop; never blocks a legitimate request).
 *
 * @returns `{ allowed, headers }` where headers are the standard
 *          `X-RateLimit-Limit / -Remaining / -Reset` trio.
 */
export async function enforceRateLimit(
  req: NextRequest,
  limiter: LimiterConfig,
  keySuffix?: string,
): Promise<RateLimitResult> {
  const ip = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown';
  const endpoint = new URL(req.url).pathname;
  const userId = extractUserIdFromRequest(req);

  // Prefer ip:user_id when authenticated (per-user bucket), else ip:endpoint
  // (per-IP-per-endpoint bucket). The keySuffix namespaces further so that
  // e.g. POST /documents (upload) and GET /documents (list) can have separate
  // buckets even when they share an endpoint.
  const keyBase = userId ? `${ip}:${userId}` : `${ip}:${endpoint}`;
  const key = keySuffix ? `${keyBase}:${keySuffix}` : keyBase;

  const buildHeaders = (remaining: number, resetMs: number): RateLimitResult['headers'] => ({
    'X-RateLimit-Limit': String(limiter.max),
    'X-RateLimit-Remaining': String(Math.max(0, remaining)),
    'X-RateLimit-Reset': String(Math.floor(resetMs / 1000)),
  });

  // Upstash path (production)
  if (isUpstashEnabled) {
    try {
      const window = windowMsToUpstashString(limiter.windowMs);
      const result = await checkUpstashRateLimit(key, limiter.max, window);
      const resetMs = result.reset > 0 ? result.reset : Date.now() + limiter.windowMs;
      return {
        allowed: result.success,
        headers: buildHeaders(result.remaining, resetMs),
      };
    } catch (e) {
      // FAIL OPEN: never block a legitimate request because the rate-limiter is down.
      // Log + fall through to the in-memory fallback below (still better than nothing).
      console.error('[RateLimit] Upstash error, failing open + falling back to in-memory:', (e as Error).message);
    }
  } else if (!inMemoryFallbackWarned) {
    inMemoryFallbackWarned = true;
    console.warn(
      '[RateLimit] UPSTASH_REDIS_REST_URL/TOKEN not set — using in-memory rate limiter. ' +
        'This is fine for dev but INEFFECTIVE in serverless production (each cold start gets a fresh Map). ' +
        'Set UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN for distributed rate limiting.',
    );
  }

  // In-memory fallback (always reached in dev; reached in prod only on Upstash failure)
  const memoryLimiter = getOrCreateInMemoryLimiter(limiter);
  const result = await memoryLimiter.check(key);
  return {
    allowed: result.allowed,
    headers: buildHeaders(result.remaining, result.resetAt),
  };
}
