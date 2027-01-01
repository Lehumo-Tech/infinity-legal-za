/**
 * Infinity Legal ZA - Security Proxy (Next.js 16)
 *
 * Root-level proxy that:
 * 1. Validates authentication for protected API routes (local JWT via auth-token
 *    cookie or Bearer token; route handlers' requireAuth() does the real check)
 * 2. Applies security headers to all responses
 * 3. Adds CORS headers for API routes
 *
 * Note: Supabase session refresh has been removed. Auth is local JWT only.
 */

import { NextResponse, type NextRequest } from 'next/server';

// ============================================
// PUBLIC ROUTES (no auth required)
// ============================================

const PUBLIC_API_ROUTES = [
  '/api/auth/login',
  '/api/auth/signup',
  '/api/auth/callback',
  '/api/auth/auto-confirm', // Auto-confirm email after signup
  '/api/auth/forgot-password',
  '/api/auth/reset-password',
  '/api/auth/signout',
  '/api/auth/profile',      // Reads auth-token cookie itself; must be reachable for session check
  '/api/contact',
  '/api/health',
  '/api/payfast/notify',    // PayFast server-to-server webhook
  '/api/payfast/success',   // PayFast return URL (browser redirect, no auth header)
  '/api/payfast/cancel',    // PayFast return URL (browser redirect, no auth header)
  '/api/stripe/webhook',    // Stripe server-to-server webhook (signature-verified, no auth header)
  '/api/stripe/success',    // Stripe return URL (browser redirect)
  '/api/stripe/cancel',     // Stripe return URL (browser redirect)
  '/api/report',            // Public report
  '/api/pricing',           // Public pricing info
  '/api/ai/intake',         // Public AI intake form on landing page
  '/api/intake',            // Public intake form (creates lead + case + AI analysis)
  '/api/ai/chat',           // Public AI chat (rate-limited for anonymous users)
  '/api/articles',          // Public legal articles
  '/api/holidays',          // Public holiday utility
  '/api/showcase-slides',   // Public landing-page showcase carousel
];

// Allowed origin for CORS
const ALLOWED_ORIGIN = process.env.NEXT_PUBLIC_APP_URL || 'https://infinitylegal.org';

// Content Security Policy (Stripe + Resend + PostHog + Sentry + Clerk)
//
// SECURITY (audit H-09): 'unsafe-eval' is REMOVED in production — it's a
// major XSS vector (allows eval(), new Function(), etc.). In DEVELOPMENT
// only, 'unsafe-eval' is added back because React's dev mode uses eval()
// for stack-trace reconstruction and Turbopack HMR relies on it. React
// never uses eval() in production builds, so the prod CSP stays locked down.
//
// 'unsafe-inline' is retained in both modes because removing it requires
// nonce-based CSP infrastructure (a separate refactor); inline styles from
// Next.js + styled-components need it.
//
// PREVIEW PANEL (dev only): frame-ancestors is opened to * in dev so the
// Z.ai sandbox preview panel can iframe the app regardless of the platform
// origin it happens to be served from. In production the strict allow-list
// applies (anti-clickjacking).
const IS_DEV = process.env.NODE_ENV === 'development';
const CSP_HEADER = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${IS_DEV ? " 'unsafe-eval'" : ''} https://js.stripe.com https://js.stripe.com/v3 https://www.payfast.co.za https://sandbox.payfast.co.za https://app.posthog.com https://browser.sentry-cdn.com https://clerk.cloudflare.com`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data: https: blob:",
  "font-src 'self' https://fonts.gstatic.com",
  "connect-src 'self' https://js.stripe.com https://api.stripe.com https://www.payfast.co.za https://sandbox.payfast.co.za https://app.posthog.com https://*.posthog.com https://o1.ingest.sentry.io https://*.ingest.sentry.io https://api.resend.com https://api.pinecone.io https://*.clerk.accounts.dev https://clerk.infinitylegal.org",
  // Dev: allow the preview panel to embed from any origin. Prod: strict allow-list.
  `frame-ancestors ${IS_DEV ? '*' : "'self' https://*.space-z.ai http://*.space-z.ai"}`,
  "frame-src 'self' https://js.stripe.com https://hooks.stripe.com https://*.clerk.accounts.dev",
  "base-uri 'self'",
  "form-action 'self' https://www.payfast.co.za https://sandbox.payfast.co.za https://js.stripe.com https://api.stripe.com",
  "object-src 'none'",
  "media-src 'self'",
  "manifest-src 'self'",
].join('; ');

// ============================================
// SECURITY HEADERS
// ============================================

function addSecurityHeaders(response: NextResponse): void {
  response.headers.set('Content-Security-Policy', CSP_HEADER);
  // X-Frame-Options is REDUNDANT with CSP frame-ancestors in modern browsers
  // and CONFLICTS with it in older ones (frame-ancestors allows a parent but
  // XFO:SAMEORIGIN still refuses to render → "no content" preview panel).
  // Per the CSP spec, frame-ancestors supersedes XFO — so XFO is only set in
  // production as defense-in-depth for legacy browsers. Dev leaves it off so
  // the preview panel iframe always renders.
  if (!IS_DEV) {
    response.headers.set('X-Frame-Options', 'SAMEORIGIN');
  }
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-XSS-Protection', '1; mode=block');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=(), ambient-light-sensor=(), autoplay=(), encrypted-media=(), fullscreen=(self), picture-in-picture=()'
  );
  response.headers.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  response.headers.set('X-Permitted-Cross-Domain-Policies', 'none');
  response.headers.set('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  response.headers.set('Cross-Origin-Resource-Policy', 'cross-origin');
  // Note: COEP removed — it blocks cross-origin resources (preview iframe chunks)
}

// ============================================
// MAIN PROXY
// ============================================

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // ============================================
  // FORCE HTTPS (production only)
  // ============================================
  // If we're behind a reverse proxy that reports the request arrived over
  // plain HTTP, permanently redirect to the HTTPS equivalent. Skipped in
  // development (local dev server) and for localhost/127.0.0.1 hosts.
  // This complements the HSTS header below: HSTS stops repeat downgrade
  // attempts, this redirect catches the first one.
  if (process.env.NODE_ENV === 'production') {
    const proto = request.headers.get('x-forwarded-proto') || '';
    const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || '';
    const isLocalHost = host.startsWith('localhost') || host.startsWith('127.0.0.1');
    if (proto.split(',')[0].trim() === 'http' && !isLocalHost) {
      const httpsUrl = new URL(request.url);
      httpsUrl.protocol = 'https:';
      return NextResponse.redirect(httpsUrl, 308);
    }
  }

  // Skip static files and Next.js internals.
  // NOTE: the "has a dot in the last segment" heuristic only skips NON-API
  // paths — a dotted API path (e.g. /api/tasks/1.2) must still flow through
  // the security-header + auth-gate logic below, otherwise those responses
  // would ship without CSP/HSTS/XFO.
  const lastSegment = pathname.split('/').pop() || '';
  const looksLikeStaticFile = lastSegment.includes('.');
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/images') ||
    pathname.startsWith('/favicon') ||
    (!pathname.startsWith('/api/') && looksLikeStaticFile)
  ) {
    return NextResponse.next();
  }

  const response = NextResponse.next({ request });

  // Detect an authenticated session via the local auth-token cookie.
  // Route handlers' requireAuth() does the real JWT validation; this gate just
  // blocks unauthenticated access to non-public API routes at the edge.
  let authenticated = false;
  const localToken = request.cookies.get('auth-token')?.value;
  if (localToken) {
    authenticated = true;
  }
  const authHeader = request.headers.get('Authorization');
  const hasBearerToken = authHeader?.startsWith('Bearer ');
  if (hasBearerToken) {
    authenticated = true;
  }

  // Add security headers to all responses
  addSecurityHeaders(response);

  // Handle API routes
  if (pathname.startsWith('/api/')) {
    // CORS preflight
    if (request.method === 'OPTIONS') {
      const origin = request.headers.get('origin');
      if (origin && (origin === ALLOWED_ORIGIN || origin === 'http://localhost:3000')) {
        response.headers.set('Access-Control-Allow-Origin', origin);
      }
      response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
      response.headers.set('Access-Control-Max-Age', '86400');
      response.headers.set('Access-Control-Allow-Credentials', 'true');
      return new NextResponse(null, { status: 204, headers: response.headers });
    }

    // Check if this is a public API route
    const isPublicRoute = PUBLIC_API_ROUTES.some(
      route => pathname === route || pathname.startsWith(route + '/')
    );

    if (!isPublicRoute && !authenticated) {
      // No cookie session AND no Bearer token — block access
      return NextResponse.json(
        { success: false, error: { message: 'Authentication required', code: 'AUTH_REQUIRED' } },
        { status: 401 }
      );
    }

    // Add CORS headers for API routes
    const origin = request.headers.get('origin');
    if (origin && (origin === ALLOWED_ORIGIN || origin === 'http://localhost:3000')) {
      response.headers.set('Access-Control-Allow-Origin', origin);
      response.headers.set('Access-Control-Allow-Credentials', 'true');
      response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
      response.headers.set('Access-Control-Max-Age', '86400');
    }

    // Cache control for API routes
    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    response.headers.set('Pragma', 'no-cache');
    response.headers.set('Expires', '0');
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon\\.ico|images/|sitemap\\.xml|robots\\.txt).*)',
  ],
};
