'use client';

/**
 * AppProviders — combines all client-side context providers:
 * - ThemeProvider (next-themes — light/dark via .dark class on <html>)
 * - ClerkProvider (when Clerk is enabled)
 * - PostHogProvider (when PostHog is enabled)
 * - AuthProvider (local JWT auth — always available as fallback)
 *
 * This component is used in src/app/layout.tsx to wrap the entire app.
 */

import React from 'react';
import dynamic from 'next/dynamic';
import { ThemeProvider } from 'next-themes';
import { AuthProvider } from '@/hooks/useAuth';
import { isClerkEnabled, clerkPublishableKey, clerkSignInUrl, clerkSignUpUrl, clerkAfterSignInUrl, clerkAfterSignUpUrl } from '@/lib/clerk-config';
import { isPostHogEnabled, posthogKey, posthogHost } from '@/lib/posthog-client';

// ============================================
// Lazy SDK loaders (conditional)
// ============================================
// These providers are optional integrations. `next/dynamic` code-splits them
// so their chunks are ONLY fetched from the server when the integration is
// actually enabled. A static require() would bake the SDK into the initial
// bundle (~300KB for Clerk + ~90KB for PostHog) even when disabled — that was
// a major part of the slow "Loading..." window on first visit.
const ClerkProviderLazy = dynamic(
  () => import('@clerk/nextjs').then((m) => m.ClerkProvider),
  { ssr: false }
);

const PostHogProviderLazy = dynamic(
  () => import('posthog-js/react').then((m) => m.PostHogProvider),
  { ssr: false }
);

// ============================================
// Clerk Provider (conditional)
// ============================================
function ClerkProviderWrapper({ children }: { children: React.ReactNode }) {
  if (!isClerkEnabled) return <>{children}</>;

  return (
    <ClerkProviderLazy
      publishableKey={clerkPublishableKey}
      appearance={{
        variables: {
          colorPrimary: '#0c1e3c',
          colorText: '#0c1e3c',
          colorBackground: '#ffffff',
          colorInputBackground: '#ffffff',
          colorInputText: '#0c1e3c',
          borderRadius: '0.5rem',
          fontFamily: 'Georgia, serif',
        },
        elements: {
          formButtonPrimary: 'bg-[#c9a84c] text-[#0c1e3c] hover:bg-[#dfc475] font-semibold',
          card: 'shadow-xl border border-slate-100',
          headerTitle: 'text-[#0c1e3c] font-bold',
          headerSubtitle: 'text-slate-500',
        },
      }}
      signInUrl={clerkSignInUrl}
      signUpUrl={clerkSignUpUrl}
      afterSignInUrl={clerkAfterSignInUrl}
      afterSignUpUrl={clerkAfterSignUpUrl}
    >
      {children}
    </ClerkProviderLazy>
  );
}

// ============================================
// PostHog Provider (conditional)
// ============================================
function PostHogProviderWrapper({ children }: { children: React.ReactNode }) {
  if (!isPostHogEnabled) return <>{children}</>;

  return (
    <PostHogProviderLazy
      apiKey={posthogKey}
      options={{
        api_host: posthogHost,
        loaded: (posthog: any) => {
          if (process.env.NODE_ENV === 'development') posthog.debug();
        },
        capture_pageview: true,
        capture_pageleave: true,
        autocapture: false,
        disable_session_recording: false,
      }}
    >
      {children}
    </PostHogProviderLazy>
  );
}

// ============================================
// Combined App Providers
// ============================================
// `initialAuthed` — whether the server saw an auth-token cookie. Passed down
// to AuthProvider so anonymous visitors get an immediately server-rendered
// landing page instead of a client-side loading gate (see useAuth.tsx).
export function AppProviders({
  children,
  initialAuthed = false,
}: {
  children: React.ReactNode;
  initialAuthed?: boolean;
}) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="light"
      enableSystem
      disableTransitionOnChange
    >
      <ClerkProviderWrapper>
        <PostHogProviderWrapper>
          <AuthProvider initialAuthed={initialAuthed}>
            {children}
          </AuthProvider>
        </PostHogProviderWrapper>
      </ClerkProviderWrapper>
    </ThemeProvider>
  );
}

// ============================================
// Analytics Helper (safe to call anywhere)
// ============================================
export function track(event: string, properties?: Record<string, unknown>) {
  if (typeof window === 'undefined') return;
  try {
    if (isPostHogEnabled && (window as any).posthog) {
      (window as any).posthog.capture(event, properties);
    }
  } catch {
    // Never let analytics break the app
  }
}
