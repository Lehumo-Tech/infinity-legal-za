'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { CheckCircle2, AlertTriangle, RefreshCw, FileText, Shield, Lock, KeyRound, ArrowLeft, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useAuth } from '@/hooks/useAuth';
import { ThemeToggle } from '@/components/ThemeToggle';

// ============================================
// Forgot-password helpers
// ============================================

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * The reset email contains a link like:
 *   https://infinitylegal.org/reset-password?token=<64-hex>
 * Users may paste either the full URL or just the token. This helper
 * extracts the token from either form.
 */
function extractToken(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  // Looks like a URL with a `token` query param?
  if (/^https?:\/\//i.test(trimmed) || trimmed.includes('?token=')) {
    try {
      const url = new URL(trimmed);
      const t = url.searchParams.get('token');
      if (t) return t;
    } catch {
      // fall through to treating as raw token
    }
  }
  return trimmed;
}

interface PasswordStrengthResult {
  valid: boolean;
  errors: string[];
}

/**
 * Mirror of the server-side validatePasswordStrength (src/lib/auth.ts).
 * Keeping this in sync gives the user immediate inline feedback without
 * a round-trip — and the server still re-validates authoritatively.
 */
function validatePasswordStrength(password: string): PasswordStrengthResult {
  const errors: string[] = [];
  if (password.length < 8) errors.push('at least 8 characters');
  if (!/[A-Z]/.test(password)) errors.push('an uppercase letter');
  if (!/[a-z]/.test(password)) errors.push('a lowercase letter');
  if (!/[0-9]/.test(password)) errors.push('a number');
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) errors.push('a special character');
  return { valid: errors.length === 0, errors };
}

interface LoginScreenProps {
  onLogin: (email: string, password: string) => void;
  loading: boolean;
  error: string;
  initialSignup?: boolean;
  onBackToHome?: () => void;
  onSwitchToSignup?: () => void;
  onSwitchToLogin?: () => void;
}

export function LoginScreen({ onLogin, loading, error, initialSignup, onBackToHome, onSwitchToSignup, onSwitchToLogin }: LoginScreenProps) {
  const { signIn, signUp, loading: authLoading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [heroSlide, setHeroSlide] = useState(0);
  const [isSignup, setIsSignup] = useState(() => !!initialSignup);
  const [signupName, setSignupName] = useState(() => {
    if (typeof window === 'undefined') return '';
    const v = sessionStorage.getItem('il_intake_name');
    if (v) { sessionStorage.removeItem('il_intake_name'); return v; }
    return '';
  });
  const [signupEmail, setSignupEmail] = useState(() => {
    if (typeof window === 'undefined') return '';
    const v = sessionStorage.getItem('il_intake_email');
    if (v) { sessionStorage.removeItem('il_intake_email'); return v; }
    return '';
  });
  const [signupPhone, setSignupPhone] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [popiaConsent, setPopiaConsent] = useState(false);
  const [signupLoading, setSignupLoading] = useState(false);

  // Bot protection state: honeypot field + form-mount timestamp (time-trap).
  // Sent as _hp/_ts; the server silently rejects bot submissions (see
  // isBotSubmission in src/lib/security.ts).
  const [honeypot, setHoneypot] = useState('');
  const [signupMountedAt] = useState(() => Date.now());
  const [signInLoading, setSignInLoading] = useState(false);
  const [signupSuccess, setSignupSuccess] = useState('');
  const [signupError, setSignupError] = useState('');
  const [loginError, setLoginError] = useState(error);

  // --------------------------------------------
  // Forgot-password flow state (2-step dialog)
  // --------------------------------------------
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotStep, setForgotStep] = useState<'request' | 'reset'>('request');
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotToken, setForgotToken] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState('');
  const [forgotInfo, setForgotInfo] = useState('');
  const [forgotFieldErrors, setForgotFieldErrors] = useState<Record<string, string>>({});

  const heroSlides = [
    { headline: 'Your rights, reinforced.', sub: 'Navigate consumer disputes with unlimited expert consultations and AI-powered oversight.' },
    { headline: 'Legal Plans from R99/month', sub: 'Affordable monthly plans designed for the reality of South Africans.' },
    { headline: 'Your Legacy, Fully Secured', sub: 'Get a plan today and build a protected future.' },
  ];

  useEffect(() => {
    const interval = setInterval(() => setHeroSlide(s => (s + 1) % heroSlides.length), 5000);
    return () => clearInterval(interval);
  }, []);

  // Sync external error prop
  useEffect(() => {
    setLoginError(error);
  }, [error]);

  const handleSignIn = async () => {
    if (!email.trim() || !password) {
      setLoginError('Please enter your email and password');
      return;
    }
    setLoginError('');
    setSignInLoading(true);
    const result = await signIn(email, password);
    setSignInLoading(false);
    if (!result.success) {
      setLoginError(result.error || 'Sign in failed. Please check your credentials.');
    }
    // If success, the AuthProvider will update the auth state
    // and HomePageClient will react to it automatically
  };

  const handleSignup = async () => {
    setSignupLoading(true);
    setSignupError('');
    setSignupSuccess('');
    try {
      const result = await signUp({
        email: signupEmail,
        password: signupPassword,
        full_name: signupName,
        phone: signupPhone || undefined,
        popia_consent: popiaConsent,
        _hp: honeypot,
        _ts: signupMountedAt,
      });

      if (result.success) {
        // If auto sign-in worked, the AuthProvider will update the auth state
        // and HomePageClient will redirect to the dashboard automatically.
        // Only show the "please sign in" message if auto sign-in didn't work.
        if (!result.error || result.error === 'Account created! Please sign in with your credentials.') {
          setSignupSuccess(result.error || 'Account created! Signing you in...');
          // Auto sign-in is handled by the useAuth hook — no need to switch to login form
          // The auth state change will be picked up by AuthProvider → HomePageClient
        } else {
          setSignupSuccess('Account created! Please sign in with your credentials.');
          setIsSignup(false);
          setEmail(signupEmail);
          setPassword('');
        }
      } else {
        setSignupError(result.error || 'Signup failed');
      }
    } catch {
      setSignupError('Network error. Please try again.');
    }
    setSignupLoading(false);
  };

  // --------------------------------------------
  // Forgot-password handlers
  // --------------------------------------------

  const openForgotPassword = () => {
    // Pre-fill with whatever email the user has already typed on the login form.
    setForgotEmail(email || '');
    setForgotStep('request');
    setForgotToken('');
    setForgotNewPassword('');
    setForgotConfirmPassword('');
    setForgotError('');
    setForgotInfo('');
    setForgotFieldErrors({});
    setForgotLoading(false);
    setForgotOpen(true);
  };

  const closeForgotPassword = () => {
    setForgotOpen(false);
  };

  const handleRequestReset = async () => {
    setForgotError('');
    setForgotInfo('');
    setForgotFieldErrors({});

    const trimmedEmail = forgotEmail.trim();
    if (!trimmedEmail) {
      setForgotFieldErrors({ email: 'Email is required' });
      return;
    }
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setForgotFieldErrors({ email: 'Please enter a valid email address' });
      return;
    }

    setForgotLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email: trimmedEmail.toLowerCase() }),
      });
      const json = await res.json().catch(() => ({}));
      // The route ALWAYS returns 200 with a generic message (security best practice —
      // it does not reveal whether the email exists). Treat any 2xx as success.
      if (res.ok && json.success !== false) {
        setForgotInfo(
          json.data?.message ||
            'If an account exists, a password reset link was sent to your email.',
        );
        setForgotStep('reset');
      } else {
        // Non-2xx (rate limit, CSRF, etc.) — surface the server message.
        const msg = json.error?.message || 'Failed to send reset code. Please try again.';
        setForgotError(msg);
      }
    } catch {
      setForgotError('Network error. Please check your connection and try again.');
    } finally {
      setForgotLoading(false);
    }
  };

  const handleResetPassword = async () => {
    setForgotError('');
    setForgotInfo('');
    setForgotFieldErrors({});

    const token = extractToken(forgotToken);
    const newPassword = forgotNewPassword;
    const confirmPassword = forgotConfirmPassword;

    const fieldErrors: Record<string, string> = {};
    if (!token) {
      fieldErrors.token = 'Reset token is required. Paste the link or code from your email.';
    }
    const strength = validatePasswordStrength(newPassword);
    if (!strength.valid) {
      fieldErrors.newPassword = `Password must contain ${strength.errors.join(', ')}.`;
    }
    if (!confirmPassword) {
      fieldErrors.confirmPassword = 'Please confirm your new password.';
    } else if (newPassword !== confirmPassword) {
      fieldErrors.confirmPassword = 'Passwords do not match.';
    }
    if (Object.keys(fieldErrors).length > 0) {
      setForgotFieldErrors(fieldErrors);
      return;
    }

    setForgotLoading(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ token, password: newPassword }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success) {
        // Success: close dialog after a short beat so the user sees the
        // confirmation, then surface a hint on the login form.
        setForgotInfo('Password reset! Please log in with your new password.');
        setForgotError('');
        // Pre-fill the login email so the user can sign straight in.
        setEmail(forgotEmail.trim().toLowerCase());
        setPassword('');
        // Brief delay before close so the success message is readable.
        setTimeout(() => {
          setForgotOpen(false);
          // Reset dialog state for next time it's opened.
          setForgotStep('request');
          setForgotToken('');
          setForgotNewPassword('');
          setForgotConfirmPassword('');
          setForgotInfo('');
          setForgotFieldErrors({});
        }, 1400);
      } else {
        const msg = json.error?.message || 'Failed to reset password. Please try again.';
        setForgotError(msg);
      }
    } catch {
      setForgotError('Network error. Please check your connection and try again.');
    } finally {
      setForgotLoading(false);
    }
  };

  const isLoading = signInLoading;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:bg-[#c9a84c] focus:text-[#0c1e3c] focus:px-4 focus:py-2 focus:rounded-lg focus:text-sm focus:font-semibold focus:shadow-lg">Skip to main content</a>

      {/* Left side - Hero carousel with premium navy gradient.
          Visible on all breakpoints: compact banner on mobile/tablet,
          full-height side panel on desktop (lg+). */}
      <div className="flex w-full h-64 sm:h-72 lg:h-auto lg:w-[45%] relative overflow-hidden gradient-navy">
        <div className="absolute inset-0">
          {/* Geometric lines */}
          <svg className="absolute inset-0 w-full h-full opacity-[0.04]" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="login-grid" x="0" y="0" width="80" height="80" patternUnits="userSpaceOnUse">
                <path d="M 80 0 L 0 0 0 80" fill="none" stroke="#c9a84c" strokeWidth="0.5" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#login-grid)" />
          </svg>
          {/* Atmospheric glow */}
          <div className="absolute top-1/4 right-0 w-96 h-96 bg-[#c9a84c]/[0.04] rounded-full blur-[80px]" />
          <div className="absolute bottom-0 left-0 w-80 h-80 bg-[#c9a84c]/[0.03] rounded-full blur-[60px]" />
        </div>

        {/* Branding (desktop only — mobile shows the logo in the form panel) */}
        <div className="hidden lg:block absolute top-10 left-12 z-10">
          <Image src="/logo_legal_dark.png" alt="Infinity Legal SA" width={96} height={54} className="object-contain" />
          <p className="text-[10px] text-white/30 mt-1.5 tracking-[0.15em] uppercase" style={{ fontFamily: 'Georgia, serif' }}>Est. 2024 &middot; Sandton, SA</p>
        </div>

        {/* Carousel content */}
        <div role="region" aria-roledescription="carousel" aria-label="Featured highlights">
        {heroSlides.map((slide, i) => (
          <div
            key={i}
            role="group"
            aria-roledescription="slide"
            aria-label={`${slide.headline}`}
            className={`absolute inset-0 transition-all duration-1000 ${heroSlide === i ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}
          >
            <div className="absolute inset-0 flex flex-col justify-center p-6 sm:p-8 lg:inset-auto lg:bottom-24 lg:left-12 lg:right-12 lg:p-0">
              <h2 className="text-2xl sm:text-3xl lg:text-4xl xl:text-5xl font-bold text-white mb-3 lg:mb-4 tracking-tight leading-tight" style={{ fontFamily: 'Georgia, serif' }}>{slide.headline}</h2>
              <div className="divider-gold w-12 sm:w-16 mb-3 lg:mb-4" />
              <p className="text-[#7a8fb0] text-sm sm:text-base leading-relaxed max-w-sm">{slide.sub}</p>
            </div>
          </div>
        ))}
        </div>

        {/* Slide indicators - thin gold progress bar */}
        <div className="absolute bottom-4 left-6 right-6 lg:bottom-10 lg:left-12 lg:right-12 z-10" role="tablist" aria-label="Carousel navigation">
          <div className="flex gap-2 items-center">
            {heroSlides.map((slide, i) => (
              <button
                key={i}
                onClick={() => setHeroSlide(i)}
                aria-label={`${slide.headline}`}
                aria-current={heroSlide === i}
                className="h-[2px] rounded-full transition-all duration-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a84c] flex-1"
                style={{
                  background: heroSlide === i
                    ? 'linear-gradient(90deg, #c9a84c, #dfc475)'
                    : 'rgba(255,255,255,0.12)',
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Right side - Form */}
      <div className="relative w-full lg:w-[55%] flex-1 lg:flex-none flex items-center justify-center p-4 sm:p-8 md:p-12 bg-gradient-to-b from-white to-slate-50/50">
        {/* Theme toggle (top-right of form panel) */}
        <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-10">
          <ThemeToggle />
        </div>
        <div className="w-full max-w-[400px] animate-fade-in-up">
          {onBackToHome && (
            <button onClick={onBackToHome} className="flex items-center gap-1.5 text-[12px] text-slate-400 hover:text-[#a88832] mb-8 transition-all duration-200 font-medium">
              <ArrowLeft className="w-3.5 h-3.5 transition-transform duration-200 group-hover:-translate-x-0.5" />
              Back to Home
            </button>
          )}

          {/* Logo for mobile */}
          <div className="lg:hidden mb-8">
            <Image src="/logo_legal.png" alt="Infinity Legal SA" width={104} height={58} className="object-contain rounded-lg" />
          </div>

          <div className="mb-8">
            <div className="border-l-4 border-l-[#c9a84c] pl-4">
              <h1 className="text-2xl font-bold text-[#0c1e3c] tracking-tight">
                {isSignup ? 'Create your account' : 'Welcome back'}
              </h1>
              <p className="text-slate-500 mt-1.5 text-[13px]">
                {isSignup ? 'Start your legal journey with Infinity Legal SA' : 'Sign in to your Infinity Legal portal'}
              </p>
            </div>
          </div>

          {signupSuccess && (
            <div className="mb-5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[13px] flex items-center gap-2.5 animate-scale-in spatial-depth-1">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              {signupSuccess}
            </div>
          )}

          <div className="relative">
            {/* Sign In Form */}
            <div className={`transition-all duration-300 ${isSignup ? 'opacity-0 absolute inset-0 pointer-events-none translate-y-2' : 'opacity-100 translate-y-0'}`}>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="login-email" className="text-[12px] font-medium text-slate-700">Email</Label>
                  <Input id="login-email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="email@firm.co.za" className="mt-1.5 h-10 input-premium transition-all duration-200" />
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <Label htmlFor="login-password" className="text-[12px] font-medium text-slate-700">Password</Label>
                    <button
                      type="button"
                      onClick={openForgotPassword}
                      className="text-[12px] text-[#a88832] hover:text-[#8a6e28] hover:underline underline-offset-2 font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a84c] focus-visible:ring-offset-1 rounded"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <Input id="login-password" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter your password" className="mt-1.5 h-10 input-premium transition-all duration-200" onKeyDown={e => e.key === 'Enter' && handleSignIn()} />
                </div>
                {loginError && (
                  <div role="alert" className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[13px] flex items-start gap-2.5 animate-scale-in spatial-depth-1">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{loginError}</span>
                  </div>
                )}
                <Button className="w-full btn-gold h-10 rounded-xl text-sm" onClick={handleSignIn} disabled={isLoading}>
                  {isLoading ? <RefreshCw className="w-4 h-4 animate-spin mr-2" /> : null}
                  {isLoading ? 'Signing in...' : 'Sign In'}
                </Button>

                {/* Divider with "or" */}
                <div className="relative flex items-center py-2">
                  <div className="flex-grow border-t border-slate-100" />
                  <span className="flex-shrink mx-3 text-[11px] text-slate-400 uppercase tracking-widest">or</span>
                  <div className="flex-grow border-t border-slate-100" />
                </div>

                <div className="text-center">
                  <button onClick={() => { setIsSignup(true); setSignupError(''); setLoginError(''); onSwitchToSignup?.(); }} className="text-[13px] text-[#a88832] hover:text-[#8a6e28] font-medium transition-all duration-200">
                    Don&apos;t have an account? <span className="underline underline-offset-2">Sign Up</span>
                  </button>
                </div>
                <div className="text-xs text-slate-500 pt-2 mt-2 border-t border-slate-100">
                  <a
                    href="/api/report"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[#a88832] hover:text-[#8a6e28] font-medium transition-all duration-200 text-[12px]"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Download Client Report (PDF)
                  </a>
                </div>
              </div>
            </div>

            {/* Sign Up Form */}
            <div className={`transition-all duration-300 ${isSignup ? 'opacity-100 translate-y-0' : 'opacity-0 absolute inset-0 pointer-events-none translate-y-2'}`}>
              <div className="space-y-4">
                {/* Bot honeypot — visually hidden, never filled by humans.
                    Bots that fill every input will set this and get rejected server-side. */}
                <input
                  type="text"
                  name="company"
                  aria-hidden="true"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={e => setHoneypot(e.target.value)}
                  style={{ position: 'absolute', left: '-9999px', width: '1px', height: '1px', opacity: 0, pointerEvents: 'none' }}
                />
                <div>
                  <Label htmlFor="signup-name" className="text-[12px] font-medium text-slate-700">Full Name</Label>
                  <Input id="signup-name" value={signupName} onChange={e => setSignupName(e.target.value)} placeholder="John Doe" className="mt-1.5 h-10 input-premium transition-all duration-200" />
                </div>
                <div>
                  <Label htmlFor="signup-email" className="text-[12px] font-medium text-slate-700">Email</Label>
                  <Input id="signup-email" type="email" value={signupEmail} onChange={e => setSignupEmail(e.target.value)} placeholder="you@email.com" className="mt-1.5 h-10 input-premium transition-all duration-200" />
                </div>
                <div>
                  <Label htmlFor="signup-phone" className="text-[12px] font-medium text-slate-700">Phone (optional)</Label>
                  <Input id="signup-phone" value={signupPhone} onChange={e => setSignupPhone(e.target.value)} placeholder="+27 82 000 0000" className="mt-1.5 h-10 input-premium transition-all duration-200" />
                </div>
                <div>
                  <Label htmlFor="signup-password" className="text-[12px] font-medium text-slate-700">Password</Label>
                  <Input id="signup-password" type="password" value={signupPassword} onChange={e => setSignupPassword(e.target.value)} placeholder="Min 8 chars, 1 uppercase, 1 number, 1 symbol" className="mt-1.5 h-10 input-premium transition-all duration-200" />
                </div>

                {/* POPIA consent with card treatment */}
                <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 spatial-depth-1">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={popiaConsent}
                      onChange={e => setPopiaConsent(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 accent-[#c9a84c] transition-all duration-200"
                    />
                    <span className="text-[11px] text-slate-600 leading-relaxed">
                      I consent to the processing of my personal information in accordance with the Protection of Personal Information Act (POPIA) and Infinity Legal&apos;s privacy policy.
                    </span>
                  </label>
                </div>

                {signupError && (
                  <div role="alert" className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[13px] flex items-start gap-2.5 animate-scale-in spatial-depth-1">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{signupError}</span>
                  </div>
                )}
                <Button className="w-full btn-gold h-10 rounded-xl text-sm" onClick={handleSignup} disabled={signupLoading || !popiaConsent || !signupName || !signupEmail || !signupPassword}>
                  {signupLoading ? <RefreshCw className="w-4 h-4 animate-spin mr-2" /> : null}
                  {signupLoading ? 'Creating account...' : 'Create Account'}
                </Button>

                {/* Divider with "or" */}
                <div className="relative flex items-center py-2">
                  <div className="flex-grow border-t border-slate-100" />
                  <span className="flex-shrink mx-3 text-[11px] text-slate-400 uppercase tracking-widest">or</span>
                  <div className="flex-grow border-t border-slate-100" />
                </div>

                <div className="text-center">
                  <button onClick={() => { setIsSignup(false); setSignupError(''); setLoginError(''); onSwitchToLogin?.(); }} className="text-[13px] text-[#a88832] hover:text-[#8a6e28] font-medium transition-all duration-200">
                    Already have an account? <span className="underline underline-offset-2">Sign In</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Trust indicators - refined horizontal layout with separators */}
          <div className="mt-10 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[10px] text-slate-400">
            <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/70 backdrop-blur-sm border border-slate-200/60 spatial-depth-1 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md"><Shield className="w-3 h-3" /> POPIA Compliant</span>
            <span className="w-px h-3 bg-slate-200 hidden sm:block" />
            <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/70 backdrop-blur-sm border border-slate-200/60 spatial-depth-1 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md"><Lock className="w-3 h-3" /> AES-256 Encrypted</span>
            <span className="w-px h-3 bg-slate-200 hidden sm:block" />
            <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/70 backdrop-blur-sm border border-slate-200/60 spatial-depth-1 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md"><KeyRound className="w-3 h-3" /> 90-Day Expiry</span>
          </div>
        </div>
      </div>

      {/* ============================================
          Forgot Password Dialog (2-step flow)
          ============================================ */}
      <Dialog open={forgotOpen} onOpenChange={(open) => { if (!open && !forgotLoading) closeForgotPassword(); }}>
        <DialogContent className="sm:max-w-[440px] card-premium">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-[#0c1e3c] tracking-tight flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-[#c9a84c]" aria-hidden="true" />
              Reset your password
            </DialogTitle>
            <DialogDescription className="text-slate-500 text-[13px]">
              {forgotStep === 'request'
                ? 'Enter your account email and we\u2019ll send a secure reset link.'
                : 'Paste the reset link (or token) from your email and choose a new password.'}
            </DialogDescription>
          </DialogHeader>

          {/* Info / success banner */}
          {forgotInfo && (
            <div
              role="status"
              className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-[12.5px] flex items-start gap-2 animate-scale-in"
            >
              <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
              <span>{forgotInfo}</span>
            </div>
          )}

          {/* Error banner */}
          {forgotError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-[12.5px] flex items-start gap-2 animate-scale-in"
            >
              <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
              <span>{forgotError}</span>
            </div>
          )}

          {/* ---------- Step 1: Request reset link ---------- */}
          {forgotStep === 'request' && (
            <div className="space-y-4">
              <div>
                <Label htmlFor="forgot-email" className="text-[12px] font-medium text-slate-700">
                  Email
                </Label>
                <div className="relative mt-1.5">
                  <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" aria-hidden="true" />
                  <Input
                    id="forgot-email"
                    type="email"
                    autoComplete="email"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter' && !forgotLoading) handleRequestReset(); }}
                    placeholder="email@firm.co.za"
                    aria-invalid={!!forgotFieldErrors.email}
                    aria-describedby={forgotFieldErrors.email ? 'forgot-email-error' : undefined}
                    className="h-10 input-premium pl-9"
                  />
                </div>
                {forgotFieldErrors.email && (
                  <p id="forgot-email-error" className="mt-1.5 text-[12px] text-red-600">
                    {forgotFieldErrors.email}
                  </p>
                )}
              </div>
              <DialogFooter className="pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={closeForgotPassword}
                  disabled={forgotLoading}
                  className="text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={handleRequestReset}
                  disabled={forgotLoading}
                  aria-busy={forgotLoading}
                  className="btn-gold h-10 rounded-xl text-sm"
                >
                  {forgotLoading ? <RefreshCw className="w-4 h-4 animate-spin mr-2" aria-hidden="true" /> : null}
                  {forgotLoading ? 'Sending\u2026' : 'Send reset link'}
                </Button>
              </DialogFooter>
            </div>
          )}

          {/* ---------- Step 2: Reset password ---------- */}
          {forgotStep === 'reset' && (
            <div className="space-y-4">
              <div>
                <Label htmlFor="forgot-token" className="text-[12px] font-medium text-slate-700">
                  Reset link or code
                </Label>
                <textarea
                  id="forgot-token"
                  value={forgotToken}
                  onChange={(e) => setForgotToken(e.target.value)}
                  placeholder="Paste the reset link from your email, or the token"
                  aria-invalid={!!forgotFieldErrors.token}
                  aria-describedby={forgotFieldErrors.token ? 'forgot-token-error' : undefined}
                  rows={2}
                  className="mt-1.5 w-full min-w-0 rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs transition-[color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] aria-invalid:border-destructive input-premium resize-none"
                />
                {forgotFieldErrors.token && (
                  <p id="forgot-token-error" className="mt-1.5 text-[12px] text-red-600">
                    {forgotFieldErrors.token}
                  </p>
                )}
              </div>
              <div>
                <Label htmlFor="forgot-new-password" className="text-[12px] font-medium text-slate-700">
                  New password
                </Label>
                <Input
                  id="forgot-new-password"
                  type="password"
                  autoComplete="new-password"
                  value={forgotNewPassword}
                  onChange={(e) => setForgotNewPassword(e.target.value)}
                  placeholder="Min 8 chars, 1 uppercase, 1 number, 1 symbol"
                  aria-invalid={!!forgotFieldErrors.newPassword}
                  aria-describedby={forgotFieldErrors.newPassword ? 'forgot-new-password-error' : 'forgot-new-password-hint'}
                  className="mt-1.5 h-10 input-premium"
                />
                {forgotFieldErrors.newPassword ? (
                  <p id="forgot-new-password-error" className="mt-1.5 text-[12px] text-red-600">
                    {forgotFieldErrors.newPassword}
                  </p>
                ) : (
                  <p id="forgot-new-password-hint" className="mt-1.5 text-[11px] text-slate-400">
                    Must include uppercase, lowercase, number, and a special character.
                  </p>
                )}
              </div>
              <div>
                <Label htmlFor="forgot-confirm-password" className="text-[12px] font-medium text-slate-700">
                  Confirm new password
                </Label>
                <Input
                  id="forgot-confirm-password"
                  type="password"
                  autoComplete="new-password"
                  value={forgotConfirmPassword}
                  onChange={(e) => setForgotConfirmPassword(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !forgotLoading) handleResetPassword(); }}
                  placeholder="Re-enter your new password"
                  aria-invalid={!!forgotFieldErrors.confirmPassword}
                  aria-describedby={forgotFieldErrors.confirmPassword ? 'forgot-confirm-password-error' : undefined}
                  className="mt-1.5 h-10 input-premium"
                />
                {forgotFieldErrors.confirmPassword && (
                  <p id="forgot-confirm-password-error" className="mt-1.5 text-[12px] text-red-600">
                    {forgotFieldErrors.confirmPassword}
                  </p>
                )}
              </div>
              <DialogFooter className="pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => { setForgotStep('request'); setForgotError(''); setForgotFieldErrors({}); }}
                  disabled={forgotLoading}
                  className="text-slate-600 hover:text-slate-900"
                >
                  <ArrowLeft className="w-4 h-4 mr-1" aria-hidden="true" />
                  Back
                </Button>
                <Button
                  type="button"
                  onClick={handleResetPassword}
                  disabled={forgotLoading}
                  aria-busy={forgotLoading}
                  className="btn-gold h-10 rounded-xl text-sm"
                >
                  {forgotLoading ? <RefreshCw className="w-4 h-4 animate-spin mr-2" aria-hidden="true" /> : null}
                  {forgotLoading ? 'Resetting\u2026' : 'Reset password'}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
