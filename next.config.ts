import type { NextConfig } from "next";

// ============================================
// Security headers + CSP are defined in src/proxy.ts (the Next.js middleware).
// They are NOT duplicated here — keeping a single source of truth avoids the
// maintenance risk of two definitions drifting out of sync (audit H-08).
// proxy.ts applies the headers to every response (pages + API + assets) and
// also handles CORS preflight for /api/* routes.
// ============================================

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  allowedDevOrigins: [
    '*.space-z.ai',
    'space-z.ai',
    '127.0.0.1',
    'localhost',
  ],
  async redirects() {
    return [
      {
        source: "/admin",
        destination: "/",
        permanent: false,
      },
    ];
  },
};

// ============================================
// Sentry Integration
// ============================================
// Wrap the config with withSentryConfig. This is safe to call even without
// SENTRY_DSN — the SDK only initializes when the DSN is present (see
// sentry.*.config.ts). Source map uploads require SENTRY_AUTH_TOKEN.
import { withSentryConfig } from "@sentry/nextjs";

export default withSentryConfig(nextConfig, {
  // Only relevant when SENTRY_AUTH_TOKEN is set (production source map uploads)
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  // Suppress sentry-cli logs during build
  silent: true,
  // Don't fail the build if source map upload fails
  errorHandler: () => {},
  // Disable source map uploading & build-time instrumentation when no auth token
  // (keeps dev builds fast and warning-free). When SENTRY_AUTH_TOKEN is set in
  // production, both are enabled automatically.
  ...(process.env.SENTRY_AUTH_TOKEN ? {} : { sourcemaps: { disable: true } }),
});
