'use client';

import React, { useState, useEffect, useRef, useCallback, Suspense } from 'react';
import {
  FolderKanban, FileText, BookOpen, CheckCircle2, Shield,
  Lock, KeyRound, ArrowRight, Menu, X, Send, Bot, Sparkles,
  MessageSquare, Zap, Globe, Smartphone,
  AlertTriangle, RefreshCw, LayoutDashboard, Phone, Mail, MapPin,
  TrendingUp, Landmark, Gavel, Users, Bell, Database,
  ChevronLeft, ChevronRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
// ReactMarkdown is only used inside the article dialog (opened on click) —
// lazy-load it so first-time visitors don't pay for it in the landing bundle.
const ReactMarkdown = React.lazy(() => import('react-markdown'));
import { useScrollReveal, useMagneticButton } from '@/lib/gsap';
import Image from 'next/image';

// ============================================
// TYPES
// ============================================
interface LandingPageProps {
  onSignIn?: () => void;
  onSignUp?: (prefillEmail?: string, prefilledName?: string) => void;
  onLoginClick?: () => void;
  isAuthenticated?: boolean;
  onBackToDashboard?: () => void;
  userName?: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

interface PricingPlan {
  id: string;
  name: string;
  slug: string;
  description: string;
  price_monthly: number;
  price_annual: number;
  currency: string;
  features: string[];
  max_cases: number;
  max_documents: number;
  is_popular: boolean;
  is_active: boolean;
  sort_order: number;
}

interface Article {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  summary?: string;
  content?: string;
  category?: string;
  published_at?: string;
  reading_time_min?: number;
  reading_time?: number; // legacy alias
}

// ============================================
// CONFIG (UI structure, NOT mock data)
// ============================================
const caseTypes = [
  'Family Law', 'Criminal Defence', 'Civil Litigation', 'Conveyancing',
  'Estate Planning', 'Corporate Commercial', 'Labour Law', 'Debt Collection',
  'Immigration', 'Personal Injury', 'Other',
];

// Real product features (descriptions of actual capabilities, not simulated data)
const trustIndicators = [
  { icon: Shield, label: 'POPIA Compliant' },
  { icon: Lock, label: '256-bit Encryption' },
  { icon: KeyRound, label: '90-Day Password Policy' },
];

const navLinks = [
  { label: 'Free AI Intake', href: '#intake' },
  { label: 'Ask AI', href: '#ask-ai' },
  { label: 'Platform', href: '#platform' },
  { label: 'Pricing', href: '#pricing' },
  { label: 'Articles', href: '#articles' },
];

// ============================================
// SPATIAL INTERACTION HOOKS
// ============================================

/** Tracks mouse position for spatial dynamic lighting effect */
function useSpatialLight<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const handle = (e: MouseEvent) => {
      const rect = el.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      el.style.setProperty('--mx', `${x}%`);
      el.style.setProperty('--my', `${y}%`);
    };
    el.addEventListener('mousemove', handle);
    return () => el.removeEventListener('mousemove', handle);
  }, []);
  return ref;
}

/** Subtle parallax on scroll for spatial depth */
function useParallax<T extends HTMLElement>(depth: number = 0.15) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const update = () => {
      const rect = el.getBoundingClientRect();
      const offset = rect.top + rect.height / 2 - window.innerHeight / 2;
      el.style.transform = `translateY(${-offset * depth}px)`;
      raf = 0;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    update();
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [depth]);
  return ref;
}

// ============================================
// MAIN LANDING PAGE
// ============================================
export function LandingPage({ onLoginClick, onSignUp, isAuthenticated, onBackToDashboard, userName }: LandingPageProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const revealRef = useScrollReveal();
  // Cursor-following specular highlight on the nav pill
  const navRef = useSpatialLight<HTMLDivElement>();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f6fa] text-[#0c1e3c] overflow-x-hidden">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-[100] focus:bg-white focus:px-4 focus:py-2 focus:rounded-lg focus:shadow-lg">Skip to main content</a>

      {/* ===== SPATIAL NAV (floating glass pill) ===== */}
      <header className={`fixed top-0 inset-x-0 z-50 transition-all duration-500 ${scrolled ? 'py-2.5' : 'py-4'}`}>
        <nav className="max-w-7xl mx-auto px-4 sm:px-6">
          <div ref={navRef} className={`spatial-nav spatial-light rounded-2xl px-4 sm:px-6 py-3 flex items-center justify-between transition-all duration-500 ${scrolled ? 'spatial-depth-2' : 'spatial-depth-1'}`}>
            {/* Brand */}
            <a href="#" className="flex items-center group">
              <Image src="/logo_legal.png" alt="Infinity Legal SA" width={92} height={52} priority className="rounded-lg object-contain ring-1 ring-black/5 group-hover:scale-105 transition-transform" />
            </a>

            {/* Desktop nav */}
            <div className="hidden lg:flex items-center gap-1">
              {navLinks.map(link => (
                <a key={link.href} href={link.href} className="px-3.5 py-2 rounded-lg text-[13px] font-medium text-[#3a4a66] hover:text-[#0c1e3c] hover:bg-white/60 transition-all">
                  {link.label}
                </a>
              ))}
            </div>

            {/* CTAs */}
            <div className="flex items-center gap-2">
              {isAuthenticated ? (
                <Button onClick={onBackToDashboard} className="bg-[#0c1e3c] hover:bg-[#1a3358] text-white rounded-xl h-9 px-4 text-[13px] font-semibold spatial-depth-1">
                  <LayoutDashboard className="w-3.5 h-3.5 mr-1.5" />
                  Dashboard{userName ? `, ${userName}` : ''}
                </Button>
              ) : (
                <>
                  <Button onClick={onLoginClick} variant="ghost" className="hidden sm:inline-flex text-[#0c1e3c] hover:bg-white/60 rounded-xl h-9 px-4 text-[13px] font-semibold">
                    Sign In
                  </Button>
                  <Button onClick={() => onSignUp?.()} className="bg-gradient-to-br from-[#c9a84c] to-[#a88832] text-[#0c1e3c] hover:from-[#dfc475] hover:to-[#c9a84c] rounded-xl h-9 px-4 text-[13px] font-bold spatial-depth-1">
                    Get Started
                    <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                  </Button>
                </>
              )}
              <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="lg:hidden p-2 rounded-lg hover:bg-white/60" aria-label="Menu">
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Mobile menu */}
          {mobileMenuOpen && (
            <div className="lg:hidden mt-2 spatial-nav rounded-2xl p-3 spatial-depth-2">
              {navLinks.map(link => (
                <a key={link.href} href={link.href} onClick={() => setMobileMenuOpen(false)} className="block px-4 py-2.5 rounded-lg text-[14px] font-medium text-[#3a4a66] hover:bg-white/60">
                  {link.label}
                </a>
              ))}
              {!isAuthenticated && (
                <button onClick={() => { onLoginClick?.(); setMobileMenuOpen(false); }} className="block w-full text-left px-4 py-2.5 rounded-lg text-[14px] font-medium text-[#0c1e3c] hover:bg-white/60">
                  Sign In
                </button>
              )}
            </div>
          )}
        </nav>
      </header>

      <main id="main" ref={revealRef}>
        {/* ===== HERO (spatial scene with parallax + floating glass) ===== */}
        <HeroSection />

        {/* ===== PLATFORM BENTO (spatial bento grid, no mock data) ===== */}
        <PlatformBentoSection />

        {/* ===== SHOWCASE CAROUSEL (dashboard + mobile app screenshots) ===== */}
        <ShowcaseCarouselSection />

        {/* ===== AI INTAKE (spatial glass form, live API) ===== */}
        <section id="intake" className="relative py-24 sm:py-32 px-4 sm:px-6 overflow-hidden">
          <div className="absolute inset-0 -z-10">
            <div className="spatial-orb spatial-orb-gold spatial-float-slow" style={{ width: 400, height: 400, top: '10%', right: '-5%' }} />
          </div>
          <div className="max-w-7xl mx-auto">
            <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
              {/* Copy + process steps */}
              <div className="spatial-rise">
                <div className="inline-flex items-center gap-2 spatial-glass px-3 py-1.5 rounded-full mb-5 spatial-depth-1">
                  <Sparkles className="w-3.5 h-3.5 text-[#c9a84c]" />
                  <span className="text-[11px] font-semibold tracking-wide text-[#0c1e3c]">FREE AI INTAKE</span>
                </div>
                <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#0c1e3c] leading-[1.1]">
                  Describe your matter.<br />
                  <span className="text-[#a88832]">Get instant AI analysis.</span>
                </h2>
                <p className="mt-5 text-[15px] text-[#3a4a66] leading-relaxed max-w-lg">
                  Our AI legal assistant reviews your situation and provides an initial assessment within seconds. No obligation, no cost. POPIA-compliant and confidential.
                </p>

                {/* Process steps (structural UI, not mock data) */}
                <div className="mt-8 grid grid-cols-2 gap-4">
                  {[
                    { step: '01', title: 'Describe Your Matter', icon: FileText },
                    { step: '02', title: 'AI Analyses Your Case', icon: Bot },
                    { step: '03', title: 'Legal Team Gets Context', icon: Users },
                    { step: '04', title: 'Matched to a Plan', icon: CheckCircle2 },
                  ].map((s, i) => (
                    <div key={s.step} className="spatial-bento spatial-light p-4 spatial-rise" style={{ animationDelay: `${i * 0.1}s` }}>
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-[#0c1e3c] flex items-center justify-center spatial-depth-1">
                          <s.icon className="w-4 h-4 text-[#c9a84c]" />
                        </div>
                        <span className="text-[10px] font-bold text-[#c9a84c] tracking-wider">{s.step}</span>
                      </div>
                      <p className="mt-2.5 text-[12px] font-semibold text-[#0c1e3c] leading-snug">{s.title}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Intake form (spatial glass) */}
              <div className="spatial-rise" style={{ animationDelay: '0.2s' }}>
                <div className="spatial-glass spatial-depth-3 p-6 sm:p-8">
                  <IntakeForm onSignUp={onSignUp} />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ===== ASK AI (spatial glass chat, live API) ===== */}
        <section id="ask-ai" className="relative py-24 sm:py-32 px-4 sm:px-6 bg-gradient-to-b from-[#0c1e3c] to-[#081428] overflow-hidden">
          <div className="absolute inset-0 -z-0">
            <div className="spatial-orb spatial-orb-gold spatial-float" style={{ width: 500, height: 500, top: '5%', left: '-10%' }} />
            <div className="spatial-orb spatial-orb-teal spatial-float-delayed" style={{ width: 400, height: 400, bottom: '5%', right: '-5%' }} />
          </div>
          <div className="max-w-7xl mx-auto relative z-10">
            <div className="text-center mb-10">
              <div className="inline-flex items-center gap-2 spatial-glass-dark px-3 py-1.5 rounded-full mb-5">
                <Bot className="w-3.5 h-3.5 text-[#c9a84c]" />
                <span className="text-[11px] font-semibold tracking-wide text-white">ASK INFINITY AI</span>
              </div>
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-[1.1]">
                Ask about any legal matter.
              </h2>
              <p className="mt-4 text-[15px] text-[#8fa4c4] max-w-xl mx-auto">
                Get instant answers to your legal questions. Free, confidential, and available 24/7.
              </p>
            </div>
            <AIChatWidget />
          </div>
        </section>

        {/* ===== PRICING (bento grid, live API only) ===== */}
        <PricingSection onSignUp={onSignUp} />

        {/* ===== LEGAL ARTICLES (bento grid, live API only) ===== */}
        <ArticlesSection />

        {/* ===== SECURITY (spatial bento, real features) ===== */}
        <SecuritySection />
      </main>

      {/* ===== FOOTER ===== */}
      <FooterSection />
    </div>
  );
}

// ============================================
// HERO SECTION (spatial scene)
// ============================================
function HeroSection() {
  const orbRef1 = useParallax<HTMLDivElement>(0.08);
  const orbRef2 = useParallax<HTMLDivElement>(0.12);
  const panelRef = useParallax<HTMLDivElement>(0.05);
  // Magnetic pointer-attraction on the primary CTA
  const ctaRef = useMagneticButton(0.25) as React.RefObject<HTMLAnchorElement>;

  return (
    <section className="relative pt-32 sm:pt-40 pb-20 sm:pb-28 px-4 sm:px-6 overflow-hidden spatial-scene">
      {/* Ambient spatial orbs (parallax depth layers) */}
      <div ref={orbRef1} className="spatial-parallax absolute -z-10" style={{ top: '15%', left: '-8%' }}>
        <div className="spatial-orb spatial-orb-gold" style={{ width: 520, height: 520 }} />
      </div>
      <div ref={orbRef2} className="spatial-parallax absolute -z-10" style={{ top: '40%', right: '-10%' }}>
        <div className="spatial-orb spatial-orb-navy" style={{ width: 600, height: 600 }} />
      </div>

      <div className="max-w-7xl mx-auto">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          {/* Left: Copy */}
          <div className="spatial-rise">
            <div className="inline-flex items-center gap-2 spatial-glass px-3.5 py-1.5 rounded-full mb-6 spatial-depth-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[11px] font-semibold tracking-wide text-[#0c1e3c]">SOUTH AFRICA&apos;S PREMIER LEGAL PLATFORM</span>
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl xl:text-7xl font-bold tracking-tight text-[#0c1e3c] leading-[1.05]">
              Your Rights,<br />
              <span className="bg-gradient-to-r from-[#c9a84c] via-[#dfc475] to-[#a88832] bg-clip-text text-transparent">Reinforced.</span>
            </h1>
            <p className="mt-6 text-[16px] sm:text-[17px] text-[#3a4a66] leading-relaxed max-w-lg">
              AI-powered legal practice management built for South African law firms. POPIA-compliant case management, conveyancing, labour law, CCMA representation, and civil litigation — all in one platform.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a ref={ctaRef} href="#intake" className="inline-flex items-center bg-gradient-to-br from-[#c9a84c] to-[#a88832] text-[#0c1e3c] hover:from-[#dfc475] hover:to-[#c9a84c] rounded-xl h-12 px-6 text-[14px] font-bold spatial-depth-2 transition-all hover:scale-[1.02]">
                <Sparkles className="w-4 h-4 mr-2" />
                Free AI Intake
              </a>
              <a href="#ask-ai" className="inline-flex items-center spatial-glass text-[#0c1e3c] hover:bg-white rounded-xl h-12 px-6 text-[14px] font-bold spatial-depth-1 transition-all">
                <Bot className="w-4 h-4 mr-2 text-[#c9a84c]" />
                Ask AI
              </a>
            </div>

            {/* Trust indicators (real features) */}
            <div className="mt-10 flex flex-wrap gap-3">
              {trustIndicators.map(t => (
                <div key={t.label} className="inline-flex items-center gap-2 spatial-glass px-3 py-1.5 rounded-full spatial-depth-1">
                  <t.icon className="w-3.5 h-3.5 text-[#c9a84c]" />
                  <span className="text-[11px] font-semibold text-[#0c1e3c]">{t.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Spatial floating glass panel */}
          <div ref={panelRef} className="spatial-parallax relative spatial-rise" style={{ animationDelay: '0.15s' }}>
            <div className="spatial-glass spatial-depth-4 p-6 sm:p-8 spatial-float spatial-3d spatial-tilt">
              {/* Floating mini dashboard preview (structural UI, no fake data) */}
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#0c1e3c] flex items-center justify-center">
                    <LayoutDashboard className="w-4.5 h-4.5 text-[#c9a84c]" />
                  </div>
                  <div>
                    <p className="text-[13px] font-bold text-[#0c1e3c]">Practice Dashboard</p>
                    <p className="text-[10px] text-[#7a8fb0]">Live overview</p>
                  </div>
                </div>
                <div className="flex gap-1">
                  <div className="w-2 h-2 rounded-full bg-red-400/60" />
                  <div className="w-2 h-2 rounded-full bg-amber-400/60" />
                  <div className="w-2 h-2 rounded-full bg-emerald-400/60" />
                </div>
              </div>

              {/* Live status grid (structural, no mock metrics) */}
              <div className="grid grid-cols-2 gap-3">
                {[
                  { icon: FolderKanban, label: 'Active Matters', color: 'text-[#0c1e3c]' },
                  { icon: FileText, label: 'Documents', color: 'text-[#a88832]' },
                  { icon: Bell, label: 'Notifications', color: 'text-[#2da89b]' },
                  { icon: TrendingUp, label: 'Analytics', color: 'text-[#0c1e3c]' },
                ].map(item => (
                  <div key={item.label} className="bg-white/50 rounded-xl p-3.5 border border-white/60 spatial-depth-1">
                    <item.icon className={`w-4 h-4 mb-2 ${item.color}`} />
                    <p className="text-[11px] font-semibold text-[#3a4a66]">{item.label}</p>
                  </div>
                ))}
              </div>

              {/* AI assistant pill */}
              <div className="mt-4 flex items-center gap-3 bg-gradient-to-r from-[#0c1e3c] to-[#1a3358] rounded-xl p-3.5 spatial-depth-2">
                <div className="w-8 h-8 rounded-lg bg-[#c9a84c]/20 flex items-center justify-center flex-shrink-0">
                  <Bot className="w-4 h-4 text-[#c9a84c]" />
                </div>
                <div className="flex-1">
                  <p className="text-[11px] font-semibold text-white">Infinity AI Assistant</p>
                  <p className="text-[9px] text-[#8fa4c4]">Ready to analyse your matters</p>
                </div>
                <Sparkles className="w-3.5 h-3.5 text-[#c9a84c]" />
              </div>
            </div>

            {/* Floating accent badge */}
            <div className="absolute -top-4 -right-4 spatial-glass-dark px-3 py-2 rounded-xl spatial-depth-3 spatial-float-delayed">
              <div className="flex items-center gap-2">
                <Shield className="w-3.5 h-3.5 text-[#c9a84c]" />
                <span className="text-[10px] font-bold text-white tracking-wide">POPIA SECURE</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ============================================
// HERO CAROUSEL — exact replica of infinitylegal.org landing hero
// DB-driven via /api/showcase-slides (with static fallback). 3 crossfading
// full-bleed slides (attorney / technology / clients) with Ken Burns effect,
// gradient overlays, badge + title-highlight + subtitle + CTA per slide,
// top progress bar, counter + dots + prev/next arrows.
// ============================================
type ShowcaseSlide = {
  id: string;
  slug: string;
  title: string;
  title_highlight?: string | null;
  subtitle: string;
  badge?: string | null;
  badge_icon?: string | null;
  image_url: string;
  image_alt?: string | null;
  image_type: 'portrait' | 'landscape';
  cta_label?: string | null;
  cta_href?: string | null;
};

const SHOWCASE_FALLBACK: ShowcaseSlide[] = [
  {
    id: 'fb-0',
    slug: 'attorney',
    title: 'South Africa\u2019s trusted',
    title_highlight: 'legal advisors',
    subtitle:
      'From CCMA referrals to civil litigation and conveyancing \u2014 our legal advisors fight for your rights with precision and care.',
    badge: 'EXPERT LEGAL REPRESENTATION',
    badge_icon: 'shield',
    image_url: '/images/carousel/slide-1-attorney.png',
    image_alt:
      'Infinity Legal legal advisor reviewing case documents in a modern Johannesburg office',
    image_type: 'landscape',
    cta_label: 'Get a Free AI Intake',
    cta_href: '#intake',
  },
  {
    id: 'fb-1',
    slug: 'technology',
    title: 'Your case, analysed',
    title_highlight: 'in seconds',
    subtitle:
      'Our AI assistant reviews your matter, drafts documents, and gives your legal team the context they need \u2014 24/7, POPIA-compliant.',
    badge: 'AI-POWERED PLATFORM',
    badge_icon: 'sparkles',
    image_url: '/images/carousel/slide-2-technology.png',
    image_alt:
      'Infinity Legal AI technology dashboard showing case analysis on a desktop screen',
    image_type: 'landscape',
    cta_label: 'Ask Infinity AI',
    cta_href: '#ask-ai',
  },
  {
    id: 'fb-2',
    slug: 'clients',
    title: 'Real outcomes for',
    title_highlight: 'real people',
    subtitle:
      'Transparent pricing from R99/month. No hidden fees. Cancel anytime. Justice shouldn\u2019t be a luxury \u2014 we make it accessible.',
    badge: 'RESULTS THAT MATTER',
    badge_icon: 'zap',
    image_url: '/images/carousel/slide-3-clients.png',
    image_alt:
      'Happy South African clients shaking hands with an Infinity Legal legal advisor',
    image_type: 'landscape',
    cta_label: 'View Pricing',
    cta_href: '#pricing',
  },
];

// Per-slide badge icon (maps badge_icon string -> lucide component)
const SHOWCASE_BADGE_ICONS: Record<string, React.ComponentType<{ className?: string; style?: React.CSSProperties }>> = {
  shield: Shield,
  sparkles: Sparkles,
  zap: Zap,
};

// Auto-advance interval (ms) — matches the live site's progress-bar duration
const SHOWCASE_AUTOPLAY_MS = 6000;

function ShowcaseCarouselSection() {
  const [slides, setSlides] = useState<ShowcaseSlide[]>(SHOWCASE_FALLBACK);
  const [current, setCurrent] = useState(0);
  const pausedRef = useRef(false);

  // DB-driven slides (fall back to static on error/empty)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/showcase-slides');
        const json = await res.json();
        if (cancelled) return;
        if (json.success && Array.isArray(json.data) && json.data.length > 0) {
          setSlides(json.data);
        }
      } catch {
        /* keep static fallback */
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const count = slides.length;
  const goTo = useCallback((i: number) => {
    setCurrent(((i % count) + count) % count);
  }, [count]);
  const next = useCallback(() => goTo(current + 1), [current, goTo]);
  const prev = useCallback(() => goTo(current - 1), [current, goTo]);

  // Auto-advance; pauses on hover/focus
  useEffect(() => {
    if (count <= 1) return;
    const id = setInterval(() => {
      if (!pausedRef.current) setCurrent(c => (c + 1) % count);
    }, SHOWCASE_AUTOPLAY_MS);
    return () => clearInterval(id);
  }, [count]);

  // Keyboard nav (Left/Right/Space) when the section is focused
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); next(); }
  };

  return (
    <section
      id="showcase"
      className="relative w-full px-4 sm:px-6 py-6 sm:py-8"
      onMouseEnter={() => { pausedRef.current = true; }}
      onMouseLeave={() => { pausedRef.current = false; }}
      onFocus={() => { pausedRef.current = true; }}
      onBlur={() => { pausedRef.current = false; }}
    >
      <div
        className="relative w-full overflow-hidden rounded-3xl spatial-depth-3 max-w-7xl mx-auto"
        style={{ aspectRatio: '1344 / 768' }}
        role="region"
        aria-roledescription="carousel"
        aria-label="Infinity Legal services highlights"
        tabIndex={0}
        onKeyDown={onKeyDown}
      >
        {/* ---- Slides (crossfade via opacity) ---- */}
        {slides.map((slide, i) => {
          const isActive = current === i;
          const BadgeIcon = SHOWCASE_BADGE_ICONS[slide.badge_icon ?? ''] ?? Sparkles;
          return (
            <div
              key={slide.id}
              className="absolute inset-0"
              aria-hidden={!isActive}
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${count}: ${slide.title}${slide.title_highlight ? ' ' + slide.title_highlight : ''}`}
              style={{
                opacity: isActive ? 1 : 0,
                transition: 'opacity 0.9s cubic-bezier(0.4, 0, 0.2, 1)',
                pointerEvents: isActive ? 'auto' : 'none',
                zIndex: isActive ? 2 : 1,
              }}
            >
              {/* Ken Burns image — eager-loaded so every slide's photo is ready
                  before it crossfades in (avoids the "stuck loading" dark box). */}
              <div
                className="absolute inset-0 bg-[#0c1e3c]"
                style={{
                  transform: isActive ? 'scale(1.05)' : 'scale(1)',
                  transition: `transform ${SHOWCASE_AUTOPLAY_MS}ms linear`,
                }}
              >
                <Image
                  src={slide.image_url}
                  alt={slide.image_alt ?? `${slide.title} ${slide.title_highlight ?? ''}`}
                  fill
                  sizes="100vw"
                  className="object-cover"
                  priority={i < 3}
                  loading="eager"
                />
              </div>
              {/* Left-to-right dark gradient overlay */}
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(8,20,40,0.92) 0%, rgba(12,30,60,0.78) 38%, rgba(12,30,60,0.35) 70%, rgba(12,30,60,0.12) 100%)',
                }}
              />
              {/* Bottom-up gradient overlay */}
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(0deg, rgba(8,20,40,0.55) 0%, rgba(8,20,40,0) 40%)',
                }}
              />
              {/* Content */}
              <div className="absolute inset-0 flex items-center">
                <div className="px-6 sm:px-12 lg:px-16 max-w-2xl">
                  {slide.badge && (
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/20 mb-5">
                      <BadgeIcon className="w-3.5 h-3.5" style={{ color: '#c9a84c' }} />
                      <span
                        className="text-[10px] sm:text-[11px] font-bold tracking-[0.15em]"
                        style={{ color: '#c9a84c' }}
                      >
                        {slide.badge}
                      </span>
                    </div>
                  )}
                  <h2 className="text-3xl sm:text-4xl lg:text-5xl xl:text-[3.4rem] font-bold tracking-tight text-white leading-[1.08]">
                    {slide.title}
                    {slide.title_highlight && (
                      <>
                        {' '}
                        <span className="bg-gradient-to-r from-[#dfc475] via-[#c9a84c] to-[#a88832] bg-clip-text text-transparent">
                          {slide.title_highlight}
                        </span>
                      </>
                    )}
                  </h2>
                  <p className="mt-4 sm:mt-5 text-[13px] sm:text-[14px] lg:text-[15px] text-[#c7d4e8] leading-relaxed max-w-lg">
                    {slide.subtitle}
                  </p>
                  {slide.cta_label && slide.cta_href && (
                    <a
                      href={slide.cta_href}
                      className="mt-6 sm:mt-8 inline-flex items-center bg-gradient-to-br from-[#c9a84c] to-[#a88832] text-[#0c1e3c] hover:from-[#dfc475] hover:to-[#c9a84c] rounded-xl h-11 sm:h-12 px-5 sm:px-6 text-[13px] sm:text-[14px] font-bold spatial-depth-2 transition-all hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a84c] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0c1e3c]"
                    >
                      {slide.cta_label}
                      <ArrowRight className="w-4 h-4 ml-2" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {/* ---- Top progress bar ---- */}
        {count > 1 && (
          <div className="absolute top-0 left-0 right-0 h-1 bg-white/10 z-20" aria-hidden="true">
            <div
              key={current}
              className="h-full"
              style={{
                background: 'linear-gradient(90deg, rgb(201,168,76), rgb(223,196,117))',
                animation: `showcase-progress ${SHOWCASE_AUTOPLAY_MS}ms linear forwards`,
              }}
            />
          </div>
        )}

        {/* ---- Prev / Next arrows ---- */}
        {count > 1 && (
          <>
            <button
              type="button"
              onClick={prev}
              aria-label="Previous slide"
              className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-10 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-white hover:bg-white/25 transition-all flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a84c]"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={next}
              aria-label="Next slide"
              className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-10 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-white hover:bg-white/25 transition-all flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a84c]"
            >
              <ChevronRight className="w-5 h-5" aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      {/* ---- Counter + dots (below the carousel) ---- */}
      {count > 1 && (
        <div className="mt-5 flex items-center justify-center gap-4">
          <span className="text-[11px] font-semibold text-[#7a8fb0] tabular-nums tracking-wide">
            {String(current + 1).padStart(2, '0')}{' '}
            <span className="text-[#c7d4e8]/40">/ {String(count).padStart(2, '0')}</span>
          </span>
          <div className="flex items-center gap-2" role="tablist" aria-label="Choose slide">
            {slides.map((slide, i) => (
              <button
                key={slide.id}
                role="tab"
                aria-selected={current === i}
                aria-label={`Go to slide ${i + 1}: ${slide.title}`}
                onClick={() => goTo(i)}
                className="group relative p-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a84c] rounded-full"
              >
                <span
                  className="block rounded-full transition-all duration-300"
                  style={{
                    width: current === i ? 28 : 8,
                    height: 8,
                    background: current === i ? 'rgb(201, 168, 76)' : 'rgba(255, 255, 255, 0.25)',
                  }}
                />
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function PlatformBentoSection() {
  return (
    <section id="platform" className="relative py-24 sm:py-32 px-4 sm:px-6">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-14">
          <div className="inline-flex items-center gap-2 spatial-glass px-3 py-1.5 rounded-full mb-5 spatial-depth-1">
            <LayoutDashboard className="w-3.5 h-3.5 text-[#c9a84c]" />
            <span className="text-[11px] font-semibold tracking-wide text-[#0c1e3c]">PLATFORM</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#0c1e3c] leading-[1.1]">
            Everything your firm needs.<br />
            <span className="text-[#a88832]">Nothing it doesn&apos;t.</span>
          </h2>
          <p className="mt-5 text-[15px] text-[#3a4a66] max-w-2xl mx-auto">
            A unified legal practice platform combining AI assistance, case management, secure communications, and document vault — built specifically for South African legal practice.
          </p>
        </div>

        {/* Bento grid (6 columns responsive, varied cell sizes) */}
        <div className="bento-grid">
          {/* Large feature: AI Legal Assistant */}
          <div className="bento-cell bento-lg bento-tall spatial-bento spatial-light spatial-sheen p-7">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#0c1e3c] to-[#1a3358] flex items-center justify-center spatial-depth-2">
                <Bot className="w-5 h-5 text-[#c9a84c]" />
              </div>
              <div>
                <span className="bento-chip-gold">AI-POWERED</span>
                <h3 className="text-xl font-bold text-[#0c1e3c] mt-1">AI Legal Assistant</h3>
              </div>
            </div>
            <p className="text-[13px] text-[#3a4a66] leading-relaxed">
              Generate legal memos, summarise documents, analyse case facts, and get instant legal guidance. Powered by our secure AI infrastructure tuned for South African law.
            </p>
            <div className="mt-5 space-y-2">
              {['Memo generation', 'Document summarisation', 'Case analysis', 'Legal research'].map(feature => (
                <div key={feature} className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#c9a84c] flex-shrink-0" />
                  <span className="text-[12px] text-[#3a4a66]">{feature}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Medium: Case Management */}
          <div className="bento-cell bento-md bento-tall spatial-bento spatial-light p-6">
            <div className="w-10 h-10 rounded-xl bg-[#0c1e3c]/5 flex items-center justify-center mb-4">
              <FolderKanban className="w-5 h-5 text-[#0c1e3c]" />
            </div>
            <h3 className="text-base font-bold text-[#0c1e3c] mb-2">Case Management</h3>
            <p className="text-[12px] text-[#3a4a66] leading-relaxed">
              Track matters from intake to resolution. Full timeline, document links, and team collaboration.
            </p>
          </div>

          {/* Medium: Communications */}
          <div className="bento-cell bento-md spatial-bento spatial-light p-6">
            <div className="w-10 h-10 rounded-xl bg-[#c9a84c]/10 flex items-center justify-center mb-4">
              <MessageSquare className="w-5 h-5 text-[#a88832]" />
            </div>
            <h3 className="text-base font-bold text-[#0c1e3c] mb-2">Communications</h3>
            <p className="text-[12px] text-[#3a4a66] leading-relaxed">
              Secure client messaging, SMS, and email — all logged and POPIA-compliant.
            </p>
          </div>

          {/* Medium: Document Vault */}
          <div className="bento-cell bento-md spatial-bento spatial-light p-6">
            <div className="w-10 h-10 rounded-xl bg-[#2da89b]/10 flex items-center justify-center mb-4">
              <Database className="w-5 h-5 text-[#2da89b]" />
            </div>
            <h3 className="text-base font-bold text-[#0c1e3c] mb-2">Document Vault</h3>
            <p className="text-[12px] text-[#3a4a66] leading-relaxed">
              Encrypted storage with version control, e-signatures, and audit trails.
            </p>
          </div>

          {/* Medium: Analytics */}
          <div className="bento-cell bento-md spatial-bento spatial-light p-6">
            <div className="w-10 h-10 rounded-xl bg-[#0c1e3c]/5 flex items-center justify-center mb-4">
              <TrendingUp className="w-5 h-5 text-[#0c1e3c]" />
            </div>
            <h3 className="text-base font-bold text-[#0c1e3c] mb-2">Analytics &amp; Insights</h3>
            <p className="text-[12px] text-[#3a4a66] leading-relaxed">
              Real-time dashboards on caseload, revenue, team performance, and outcomes.
            </p>
          </div>

          {/* Full: Built for SA */}
          <div className="bento-cell bento-full spatial-bento spatial-light p-7">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#c9a84c] to-[#a88832] flex items-center justify-center spatial-depth-2 flex-shrink-0">
                <Landmark className="w-6 h-6 text-[#0c1e3c]" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-[#0c1e3c]">Built for South Africa</h3>
                <p className="text-[13px] text-[#3a4a66] mt-1">
                  Designed around SA legal practice — POPIA compliance, CCMA workflows, conveyancing transfers, and ZAR pricing.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {['POPIA', 'CCMA', 'Conveyancing', 'ZAR'].map(badge => (
                  <span key={badge} className="px-2.5 py-1 rounded-md bg-[#0c1e3c]/5 text-[10px] font-bold text-[#0c1e3c] tracking-wide">{badge}</span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ============================================
// PRICING SECTION (bento grid, LIVE API only — no fallback mock)
// ============================================
// Per-plan icon (maps slug -> lucide icon for the card header tile)
const PRICING_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  civil_legal_plan: Gavel,
  labour_legal_plan: Users,
  extensive_plan: Shield,
};

function PricingSection({ onSignUp }: { onSignUp?: (email?: string, name?: string) => void }) {
  const [plans, setPlans] = useState<PricingPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [billing, setBilling] = useState<'monthly' | 'annual'>('monthly');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/pricing');
        const data = await res.json();
        if (cancelled) return;
        if (data.success && Array.isArray(data.data)) {
          setPlans(data.data.filter((p: PricingPlan) => p.is_active).sort((a: PricingPlan, b: PricingPlan) => a.sort_order - b.sort_order));
        } else {
          setError('Unable to load pricing plans.');
        }
      } catch {
        if (!cancelled) setError('Network error. Please try again.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  return (
    <section id="pricing" className="relative py-24 sm:py-32 px-4 sm:px-6 overflow-hidden">
      {/* Ambient depth — floating brand orbs on a light surface */}
      <div className="absolute inset-0 -z-10 pointer-events-none">
        <div className="spatial-orb spatial-orb-gold spatial-float-slow" style={{ width: 460, height: 460, top: '16%', left: '-6%' }} />
        <div className="spatial-orb spatial-orb-navy spatial-float-delayed" style={{ width: 380, height: 380, bottom: '10%', right: '-4%' }} />
      </div>

      <div className="max-w-6xl mx-auto relative">
        {/* Heading */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 liquid-glass px-3.5 py-1.5 rounded-full mb-5 spatial-depth-1">
            <Zap className="w-3.5 h-3.5 text-[#c9a84c]" />
            <span className="text-[11px] font-semibold tracking-[0.14em] text-[#0c1e3c]">PRICING</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#0c1e3c] leading-[1.1]">
            Simple, transparent pricing.
          </h2>
          <p className="mt-5 text-[15px] text-[#3a4a66] max-w-xl mx-auto">
            Choose a plan that fits your practice. All prices in ZAR. Cancel anytime.
          </p>

          {/* Billing toggle — liquid-glass segmented control */}
          <div className="inline-flex items-center gap-1 liquid-glass p-1 rounded-xl mt-7 spatial-depth-1">
            <button
              onClick={() => setBilling('monthly')}
              className={`px-4 py-1.5 rounded-lg text-[12px] font-semibold transition-all ${billing === 'monthly' ? 'bg-[#0c1e3c] text-white spatial-depth-1' : 'text-[#3a4a66] hover:text-[#0c1e3c]'}`}
            >
              Monthly
            </button>
            <button
              onClick={() => setBilling('annual')}
              className={`px-4 py-1.5 rounded-lg text-[12px] font-semibold transition-all ${billing === 'annual' ? 'bg-[#0c1e3c] text-white spatial-depth-1' : 'text-[#3a4a66] hover:text-[#0c1e3c]'}`}
            >
              Annual <span className="text-[#c9a84c]">-15%</span>
            </button>
          </div>
        </div>

        {/* Loading state — liquid-glass skeletons */}
        {loading && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-7">
            {[1, 2, 3].map(i => (
              <div key={i} className="bento-cell liquid-glass p-7 spatial-depth-2 animate-pulse">
                <div className="h-11 w-11 rounded-xl bg-slate-200/80 mb-5" />
                <div className="h-5 w-28 bg-slate-200/80 rounded mb-2" />
                <div className="h-3 w-40 bg-slate-200/60 rounded mb-5" />
                <div className="h-9 w-24 bg-slate-200/80 rounded mb-5" />
                <div className="space-y-2.5">
                  {[1, 2, 3, 4].map(j => <div key={j} className="h-3 bg-slate-200/60 rounded" style={{ width: `${80 - j * 8}%` }} />)}
                </div>
                <div className="h-11 bg-slate-200/80 rounded-xl mt-6" />
              </div>
            ))}
          </div>
        )}

        {/* Error / empty state */}
        {error && !loading && (
          <div className="liquid-glass p-8 rounded-2xl text-center max-w-md mx-auto spatial-depth-2">
            <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto mb-3" />
            <p className="text-[14px] text-[#3a4a66]">{error}</p>
            <Button onClick={() => window.location.reload()} variant="outline" className="mt-4 rounded-xl h-10">Retry</Button>
          </div>
        )}

        {/* Plans — 3-up liquid-glass bento grid (live data) */}
        {!loading && !error && plans.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-7 items-stretch">
            {plans.map((plan, i) => {
              const Icon = PRICING_ICONS[plan.slug] ?? Sparkles;
              const popular = plan.is_popular;
              return (
                <div
                  key={plan.id}
                  className={`bento-cell liquid-glass-sweep-host glass-hover spatial-rise relative overflow-hidden p-7 lg:p-8 ${popular ? 'liquid-glass-gold bento-sparkle ring-1 ring-[#c9a84c]/40 spatial-depth-glow lg:-translate-y-3' : 'liquid-glass spatial-depth-2'}`}
                  style={{ animationDelay: `${i * 0.1}s` }}
                >
                  <span className="liquid-glass-sweep" aria-hidden="true" />
                  {/* Ambient orb inside card */}
                  <div className={`bento-orb ${popular ? 'bento-orb-gold' : 'bento-orb-navy'}`} style={{ top: '-40px', right: '-40px' }} />

                  {/* Popular badge — glass pill with sparkle */}
                  {popular && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-10 inline-flex items-center gap-1.5 liquid-glass-gold px-3.5 py-1 rounded-full spatial-depth-2 ring-1 ring-[#c9a84c]/50">
                      <Sparkles className="w-3 h-3 text-[#8a6e28]" />
                      <span className="text-[10px] font-bold tracking-[0.12em] text-[#0c1e3c]">MOST POPULAR</span>
                    </div>
                  )}

                  {/* Header: icon tile + plan name */}
                  <div className="flex items-center gap-3 mb-4 relative z-[2]">
                    <div className="bento-icon !rounded-xl flex-shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-lg font-bold text-[#0c1e3c] tracking-tight leading-tight">{plan.name}</h3>
                      <span className={`bento-chip ${popular ? 'bento-chip-gold' : ''} mt-1`}>PLAN {String(i + 1).padStart(2, '0')}</span>
                    </div>
                  </div>

                  <p className="text-[12.5px] text-[#3a4a66] min-h-[38px] leading-relaxed relative z-[2]">{plan.description}</p>

                  {/* Price */}
                  <div className="mt-5 flex items-baseline gap-1 relative z-[2]">
                    <span className="text-[12px] font-semibold text-[#7a8fb0]">{plan.currency}</span>
                    <span className="text-4xl lg:text-[44px] font-bold text-[#0c1e3c] tracking-tight">
                      {billing === 'monthly' ? plan.price_monthly : Math.round(plan.price_annual / 12)}
                    </span>
                    <span className="text-[13px] text-[#7a8fb0] font-medium">/mo</span>
                  </div>
                  {billing === 'annual' ? (
                    <p className="text-[11px] text-[#a88832] font-semibold mt-1.5 relative z-[2]">Billed {plan.currency} {plan.price_annual}/year</p>
                  ) : (
                    <p className="text-[11px] text-[#7a8fb0] mt-1.5 relative z-[2]">Billed monthly · cancel anytime</p>
                  )}

                  {/* Gold divider */}
                  <div className="divider-gold w-12 my-5 relative z-[2]" />

                  {/* Features */}
                  <ul className="space-y-2.5 relative z-[2]">
                    {plan.features.map((f, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className={`mt-0.5 flex-shrink-0 w-4 h-4 rounded-full flex items-center justify-center ${popular ? 'bg-[#c9a84c]/20' : 'bg-[#0c1e3c]/8'}`}>
                          <CheckCircle2 className={`w-3 h-3 ${popular ? 'text-[#a88832]' : 'text-[#0c1e3c]'}`} />
                        </span>
                        <span className="text-[12.5px] text-[#3a4a66] leading-snug">{f}</span>
                      </li>
                    ))}
                  </ul>

                  {/* CTA */}
                  <Button
                    onClick={() => onSignUp?.()}
                    className={`w-full mt-7 rounded-xl h-11 text-[13px] font-bold relative z-[2] ${popular ? 'bg-gradient-to-br from-[#c9a84c] to-[#a88832] text-[#0c1e3c] hover:from-[#dfc475] hover:to-[#c9a84c] spatial-depth-1' : 'bg-[#0c1e3c] text-white hover:bg-[#1a3358]'}`}
                  >
                    Get Started
                    <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                  </Button>

                  {/* Footer microcopy */}
                  <div className="mt-3.5 flex items-center justify-center gap-1.5 relative z-[2]">
                    <Lock className="w-3 h-3 text-[#7a8fb0]" />
                    <span className="text-[10px] text-[#7a8fb0] tracking-wide">POPIA-compliant · secure checkout</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

// ============================================
// ARTICLES SECTION (bento grid, LIVE API only — no fallback mock)
// ============================================
function ArticlesSection() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [fullArticle, setFullArticle] = useState<Article | null>(null);
  const [articleLoading, setArticleLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/articles?limit=6');
        const data = await res.json();
        if (cancelled) return;
        if (data.success && data.data?.articles) {
          setArticles(data.data.articles);
        } else if (data.success && Array.isArray(data.data)) {
          setArticles(data.data);
        } else {
          setError('Unable to load articles.');
        }
      } catch {
        if (!cancelled) setError('Network error. Please try again.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Fetch full article when one is selected
  useEffect(() => {
    if (!selectedSlug) { setFullArticle(null); return; }
    let cancelled = false;
    setArticleLoading(true);
    setFullArticle(null);
    (async () => {
      try {
        const res = await fetch(`/api/articles/${selectedSlug}`);
        const data = await res.json();
        if (cancelled) return;
        if (data.success && data.data) {
          setFullArticle(data.data);
        }
      } catch {
        if (!cancelled) { /* silently fail — modal stays open with error state */ }
      } finally {
        if (!cancelled) setArticleLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [selectedSlug]);

  return (
    <section id="articles" className="relative py-24 sm:py-32 px-4 sm:px-6 bg-gradient-to-b from-[#f4f6fa] to-white overflow-hidden">
      {/* Ambient spatial orb (top-right ambient glow) */}
      <div className="absolute inset-0 -z-10">
        <div className="spatial-orb spatial-orb-gold spatial-float-slow" style={{ width: 450, height: 450, top: '15%', right: '-8%' }} />
      </div>
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 spatial-glass px-3 py-1.5 rounded-full mb-5 spatial-depth-1">
            <BookOpen className="w-3.5 h-3.5 text-[#c9a84c]" />
            <span className="text-[11px] font-semibold tracking-wide text-[#0c1e3c]">LEGAL ARTICLES</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#0c1e3c] leading-[1.1]">
            Know your rights.
          </h2>
          <p className="mt-5 text-[15px] text-[#3a4a66] max-w-xl mx-auto">
            Plain-language guides to South African law, written by our legal team.
          </p>
        </div>

        {/* Loading state */}
        {loading && (
          <div className="bento-grid">
            {[1, 2, 3].map(i => (
              <div key={i} className="bento-cell bento-md spatial-glass p-6 spatial-depth-2 animate-pulse">
                <div className="h-3 w-20 bg-slate-200 rounded mb-4" />
                <div className="h-5 w-full bg-slate-200 rounded mb-2" />
                <div className="h-3 w-full bg-slate-200 rounded mb-1" />
                <div className="h-3 w-3/4 bg-slate-200 rounded mb-5" />
                <div className="h-8 w-28 bg-slate-200 rounded" />
              </div>
            ))}
          </div>
        )}

        {/* Error / empty state */}
        {error && !loading && (
          <div className="spatial-glass p-8 rounded-2xl text-center max-w-md mx-auto spatial-depth-2">
            <BookOpen className="w-8 h-8 text-slate-400 mx-auto mb-3" />
            <p className="text-[14px] text-[#3a4a66]">{error}</p>
          </div>
        )}

        {/* Empty state (no articles in DB) */}
        {!loading && !error && articles.length === 0 && (
          <div className="spatial-glass p-10 rounded-2xl text-center max-w-md mx-auto spatial-depth-2">
            <BookOpen className="w-10 h-10 text-slate-400 mx-auto mb-4" />
            <p className="text-[15px] font-semibold text-[#0c1e3c]">Articles coming soon</p>
            <p className="text-[13px] text-[#3a4a66] mt-1">Our legal team is preparing guides. Check back shortly.</p>
          </div>
        )}

        {/* Articles bento grid (live data) */}
        {!loading && !error && articles.length > 0 && (
          <div className="bento-grid">
            {articles.map((article, i) => {
              const rt = article.reading_time_min || article.reading_time;
              return (
              <button
                key={article.id}
                type="button"
                onClick={() => setSelectedSlug(article.slug)}
                className={`bento-cell ${i === 0 ? 'bento-lg bento-tall spatial-sheen' : 'bento-md'} spatial-bento spatial-light p-6 spatial-rise group block text-left cursor-pointer`}
                style={{ animationDelay: `${i * 0.08}s` }}
              >
                {article.category && (
                  <span className="inline-block px-2.5 py-1 rounded-md bg-[#c9a84c]/10 text-[10px] font-bold text-[#a88832] tracking-wide mb-3">
                    {article.category}
                  </span>
                )}
                <h3 className="text-[16px] font-bold text-[#0c1e3c] leading-snug group-hover:text-[#a88832] transition-colors">
                  {article.title}
                </h3>
                {article.subtitle && (
                  <p className="text-[12px] text-[#3a4a66] mt-2 leading-relaxed line-clamp-2">{article.subtitle}</p>
                )}
                <div className="mt-4 flex items-center gap-2 text-[11px] text-[#7a8fb0]">
                  {rt && <span>{rt} min read</span>}
                  {rt && article.published_at && <span>·</span>}
                  {article.published_at && <span>{new Date(article.published_at).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' })}</span>}
                </div>
              </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Article Reader Modal */}
      <Dialog open={!!selectedSlug} onOpenChange={(open) => { if (!open) setSelectedSlug(null); }}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-hidden flex flex-col bg-white">
          <DialogHeader className="flex-shrink-0 border-b border-slate-100 pb-4">
            {fullArticle && fullArticle.category && (
              <span className="inline-block self-start px-2.5 py-1 rounded-md bg-[#c9a84c]/10 text-[10px] font-bold text-[#a88832] tracking-wide mb-2">
                {fullArticle.category}
              </span>
            )}
            <DialogTitle className="text-xl sm:text-2xl font-bold text-[#0c1e3c] leading-tight">
              {articleLoading ? 'Loading…' : (fullArticle?.title || 'Article')}
            </DialogTitle>
            {fullArticle && (
              <DialogDescription className="text-[13px] text-[#3a4a66]">
                {fullArticle.subtitle}
                {(fullArticle.reading_time_min || fullArticle.reading_time) && (
                  <span className="ml-2">· {fullArticle.reading_time_min || fullArticle.reading_time} min read</span>
                )}
                {fullArticle.published_at && (
                  <span className="ml-2">· {new Date(fullArticle.published_at).toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                )}
              </DialogDescription>
            )}
          </DialogHeader>
          <div className="flex-1 overflow-y-auto px-1 py-4 pr-6 article-reader">
            {articleLoading && (
              <div className="space-y-3 animate-pulse">
                <div className="h-4 w-full bg-slate-200 rounded" />
                <div className="h-4 w-full bg-slate-200 rounded" />
                <div className="h-4 w-3/4 bg-slate-200 rounded" />
                <div className="h-4 w-full bg-slate-200 rounded mt-6" />
                <div className="h-4 w-full bg-slate-200 rounded" />
                <div className="h-4 w-5/6 bg-slate-200 rounded" />
              </div>
            )}
            {!articleLoading && fullArticle?.content && (
              <React.Suspense
                fallback={
                  <div className="space-y-3 animate-pulse">
                    <div className="h-4 w-full bg-slate-200 rounded" />
                    <div className="h-4 w-full bg-slate-200 rounded" />
                    <div className="h-4 w-3/4 bg-slate-200 rounded" />
                  </div>
                }
              >
                <ReactMarkdown
                  components={{
                    h1: ({children}) => <h1 className="text-2xl font-bold text-[#0c1e3c] mb-4 mt-6 first:mt-0">{children}</h1>,
                    h2: ({children}) => <h2 className="text-xl font-bold text-[#0c1e3c] mb-3 mt-8">{children}</h2>,
                    h3: ({children}) => <h3 className="text-lg font-semibold text-[#0c1e3c] mb-2 mt-6">{children}</h3>,
                    p: ({children}) => <p className="text-[15px] text-[#3a4a66] leading-relaxed mb-4">{children}</p>,
                    ul: ({children}) => <ul className="list-disc list-inside text-[15px] text-[#3a4a66] leading-relaxed mb-4 space-y-1">{children}</ul>,
                    ol: ({children}) => <ol className="list-decimal list-inside text-[15px] text-[#3a4a66] leading-relaxed mb-4 space-y-1">{children}</ol>,
                    strong: ({children}) => <strong className="font-semibold text-[#0c1e3c]">{children}</strong>,
                    em: ({children}) => <em className="text-[#3a4a66] italic">{children}</em>,
                    code: ({children}) => <code className="bg-slate-100 text-[#0c1e3c] px-1.5 py-0.5 rounded text-[13px] font-mono">{children}</code>,
                    blockquote: ({children}) => <blockquote className="border-l-4 border-[#c9a84c] pl-4 py-1 my-4 text-[14px] text-[#3a4a66] italic bg-[#c9a84c]/5 rounded-r">{children}</blockquote>,
                    hr: () => <hr className="border-slate-200 my-6" />,
                  }}
                >
                  {fullArticle.content}
                </ReactMarkdown>
              </React.Suspense>
            )}
            {!articleLoading && !fullArticle?.content && (
              <p className="text-[14px] text-[#7a8fb0] text-center py-8">Unable to load article content. Please try again later.</p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}

// ============================================
// SECURITY SECTION (spatial bento, real features)
// ============================================
function SecuritySection() {
  return (
    <section className="relative py-24 sm:py-32 px-4 sm:px-6 overflow-hidden">
      <div className="absolute inset-0 -z-10">
        <div className="spatial-orb spatial-orb-navy spatial-float" style={{ width: 500, height: 500, top: '10%', right: '-10%' }} />
      </div>
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 spatial-glass px-3 py-1.5 rounded-full mb-5 spatial-depth-1">
            <Shield className="w-3.5 h-3.5 text-[#c9a84c]" />
            <span className="text-[11px] font-semibold tracking-wide text-[#0c1e3c]">SECURITY</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#0c1e3c] leading-[1.1]">
            Enterprise-grade security.
          </h2>
          <p className="mt-5 text-[15px] text-[#3a4a66] max-w-xl mx-auto">
            Your data is protected by bank-grade encryption and full POPIA compliance.
          </p>
        </div>

        <div className="bento-grid">
          {trustIndicators.map((t, i) => (
            <div key={t.label} className="bento-cell bento-md spatial-bento spatial-light p-7 spatial-rise" style={{ animationDelay: `${i * 0.1}s` }}>
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#0c1e3c] to-[#1a3358] flex items-center justify-center spatial-depth-2 mb-4">
                <t.icon className="w-6 h-6 text-[#c9a84c]" />
              </div>
              <h3 className="text-base font-bold text-[#0c1e3c] mb-2">{t.label}</h3>
              <p className="text-[12px] text-[#3a4a66] leading-relaxed">
                {t.label === 'POPIA Compliant' && 'Full compliance with the Protection of Personal Information Act.'}
                {t.label === '256-bit Encryption' && 'Bank-grade AES-256 encryption for all data at rest and in transit.'}
                {t.label === '90-Day Password Policy' && 'Mandatory password rotation and multi-factor authentication support.'}
              </p>
            </div>
          ))}

          {/* Full: audit trail */}
          <div className="bento-cell bento-full spatial-glass-dark p-7 spatial-rise" style={{ animationDelay: '0.3s' }}>
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
              <div className="w-12 h-12 rounded-xl bg-[#c9a84c]/20 flex items-center justify-center spatial-depth-2 flex-shrink-0">
                <Gavel className="w-6 h-6 text-[#c9a84c]" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-white">Full Audit Trail</h3>
                <p className="text-[13px] text-[#8fa4c4] mt-1">
                  Every action is logged — who accessed what, when, and from where. Complete chain of custody for all matters and documents.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {['Access logs', 'Document history', 'User activity', 'Compliance reports'].map(badge => (
                  <span key={badge} className="px-2.5 py-1 rounded-md bg-white/10 text-[10px] font-bold text-white tracking-wide">{badge}</span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ============================================
// FOOTER
// ============================================
function FooterSection() {
  return (
    <footer className="liquid-glass-footer relative text-white pt-16 pb-8 px-4 sm:px-6 mt-auto">
      <div className="max-w-7xl mx-auto">
        <div className="bento-grid mb-12">
          {/* Brand */}
          <div className="bento-cell bento-md spatial-glass-dark">
            <div className="mb-4">
              <Image src="/logo_legal_dark.png" alt="Infinity Legal SA" width={140} height={78} className="object-contain" />
            </div>
            <p className="text-[12px] text-[#8fa4c4] leading-relaxed">
              South Africa&apos;s premier AI-powered legal practice platform. POPIA-compliant, secure, and built for local legal practice.
            </p>
          </div>

          {/* Platform links */}
          <div className="bento-cell bento-sm spatial-glass-dark">
            <h4 className="text-[11px] font-bold tracking-wider text-[#c9a84c] mb-4">PLATFORM</h4>
            <ul className="space-y-2.5">
              {navLinks.map(link => (
                <li key={link.href}><a href={link.href} className="text-[12px] text-[#8fa4c4] hover:text-white transition-colors">{link.label}</a></li>
              ))}
            </ul>
          </div>

          {/* Practice areas */}
          <div className="bento-cell bento-sm spatial-glass-dark">
            <h4 className="text-[11px] font-bold tracking-wider text-[#c9a84c] mb-4">PRACTICE AREAS</h4>
            <ul className="space-y-2.5">
              {caseTypes.slice(0, 6).map(t => (
                <li key={t}><span className="text-[12px] text-[#8fa4c4]">{t}</span></li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div className="bento-cell bento-sm spatial-glass-dark">
            <h4 className="text-[11px] font-bold tracking-wider text-[#c9a84c] mb-4">CONTACT</h4>
            <ul className="space-y-2.5">
              <li className="flex items-center gap-2 text-[12px] text-[#8fa4c4]"><Phone className="w-3.5 h-3.5 text-[#c9a84c]" /> 068 127 6038</li>
              <li className="flex items-center gap-2 text-[12px] text-[#8fa4c4]"><Mail className="w-3.5 h-3.5 text-[#c9a84c]" /> hello@infinitylegal.org</li>
              <li className="flex items-center gap-2 text-[12px] text-[#8fa4c4]"><MapPin className="w-3.5 h-3.5 text-[#c9a84c]" /> Johannesburg, South Africa</li>
            </ul>
          </div>
        </div>

        <div className="border-t border-white/10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-[11px] text-[#7a8fb0]">© {new Date().getFullYear()} Infinity Legal SA. All rights reserved.</p>
          <div className="flex gap-5">
            <a href="#" className="text-[11px] text-[#7a8fb0] hover:text-white transition-colors">Privacy Policy</a>
            <a href="#" className="text-[11px] text-[#7a8fb0] hover:text-white transition-colors">Terms of Service</a>
            <a href="#" className="text-[11px] text-[#7a8fb0] hover:text-white transition-colors">POPIA Notice</a>
          </div>
        </div>
      </div>
    </footer>
  );
}

// ============================================
// INTAKE FORM (live /api/ai/intake — preserved API logic)
// ============================================
export function IntakeForm({ onSignUp }: { onSignUp?: (email?: string, name?: string) => void }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [caseType, setCaseType] = useState('');
  const [description, setDescription] = useState('');
  const [urgency, setUrgency] = useState('');
  const [consentGiven, setConsentGiven] = useState(false);
  const [popiaConsent, setPopiaConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');

  // Bot protection: honeypot + form-mount timestamp (time-trap)
  const [honeypot, setHoneypot] = useState('');
  const [mountedAt] = useState(() => Date.now());

  const handleSubmit = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/ai/intake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, phone, caseType, description, urgency, consent_given: consentGiven, popia_consent: popiaConsent, _hp: honeypot, _ts: mountedAt }),
      });
      const data = await res.json();
      if (data.success) {
        setResult(data.data);
      } else {
        setError(data.error?.message || 'Submission failed');
      }
    } catch {
      setError('Network error. Please try again.');
    }
    setLoading(false);
  };

  if (result) {
    return (
      <div>
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-full bg-emerald-50 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
          </div>
          <div>
            <h3 className="font-bold text-[#0c1e3c] text-[15px]">AI Analysis Complete</h3>
            <p className="text-[11px] text-slate-500">Reference: {result.id}</p>
          </div>
        </div>
        <div className="text-sm text-slate-700 bg-white/50 p-5 rounded-xl border border-white/60 max-h-80 overflow-y-auto leading-relaxed">
          {/* AI returns markdown — render it properly instead of raw ## / ** markers */}
          <Suspense fallback={<span className="whitespace-pre-wrap">{result.ai_analysis}</span>}>
            <ReactMarkdown
              components={{
                h1: ({ children }) => <h1 className="text-lg font-bold text-[#0c1e3c] mb-2 mt-4 first:mt-0">{children}</h1>,
                h2: ({ children }) => <h2 className="text-base font-bold text-[#0c1e3c] mb-2 mt-4 first:mt-0">{children}</h2>,
                h3: ({ children }) => <h3 className="text-sm font-semibold text-[#0c1e3c] mb-1.5 mt-3 first:mt-0">{children}</h3>,
                p: ({ children }) => <p className="mb-3 last:mb-0">{children}</p>,
                ul: ({ children }) => <ul className="list-disc list-inside mb-3 space-y-1">{children}</ul>,
                ol: ({ children }) => <ol className="list-decimal list-inside mb-3 space-y-1">{children}</ol>,
                strong: ({ children }) => <strong className="font-semibold text-[#0c1e3c]">{children}</strong>,
                hr: () => <hr className="my-3 border-slate-200" />,
              }}
            >{result.ai_analysis}</ReactMarkdown>
          </Suspense>
        </div>
        <div className="mt-5 flex gap-3">
          <Button onClick={() => setResult(null)} variant="outline" className="flex-1 rounded-xl h-11 text-sm">New Intake</Button>
          <Button onClick={() => onSignUp?.(email, name)} className="flex-1 bg-[#c9a84c] text-[#0c1e3c] hover:bg-[#d4b85c] rounded-xl h-11 text-sm font-semibold">Sign Up to Continue</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Bot honeypot — visually hidden, never filled by humans */}
      <input
        type="text"
        name="website"
        aria-hidden="true"
        tabIndex={-1}
        autoComplete="off"
        value={honeypot}
        onChange={e => setHoneypot(e.target.value)}
        style={{ position: 'absolute', left: '-9999px', width: '1px', height: '1px', opacity: 0, pointerEvents: 'none' }}
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="intake-name" className="text-[12px] font-medium text-slate-700">Full Name *</Label>
          <Input id="intake-name" value={name} onChange={e => setName(e.target.value)} placeholder="John Doe" className="mt-1.5 h-10 bg-white/70" />
        </div>
        <div>
          <Label htmlFor="intake-email" className="text-[12px] font-medium text-slate-700">Email *</Label>
          <Input id="intake-email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@email.com" className="mt-1.5 h-10 bg-white/70" />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="intake-phone" className="text-[12px] font-medium text-slate-700">Phone (optional)</Label>
          <Input id="intake-phone" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+27 82 000 0000" className="mt-1.5 h-10 bg-white/70" />
        </div>
        <div>
          <Label htmlFor="intake-case-type" className="text-[12px] font-medium text-slate-700">Case Type *</Label>
          <div className="relative mt-1.5">
            <select id="intake-case-type" value={caseType} onChange={e => setCaseType(e.target.value)} className="w-full h-10 rounded-md border border-input bg-white/70 px-3 py-2 text-sm shadow-xs focus:outline-none focus:ring-1 focus:ring-ring appearance-none">
              <option value="">Select type...</option>
              {caseTypes.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
            <ChevronDownPlaceholder />
          </div>
        </div>
      </div>
      <div>
        <Label className="text-[12px] font-medium text-slate-700">Urgency *</Label>
        <div role="radiogroup" aria-label="Urgency level" className="flex gap-2 mt-2">
          {['low', 'medium', 'high', 'critical'].map(level => (
            <button key={level} role="radio" aria-checked={urgency === level} onClick={() => setUrgency(level)} className={`px-3 py-1.5 rounded-lg text-[11px] font-medium border transition-all ${
              urgency === level
                ? level === 'critical' ? 'bg-red-50 border-red-200 text-red-700'
                  : level === 'high' ? 'bg-orange-50 border-orange-200 text-orange-700'
                  : level === 'medium' ? 'bg-amber-50 border-amber-200 text-amber-700'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-white/50 border-slate-200 text-slate-500 hover:bg-white'
            }`}>
              {level.charAt(0).toUpperCase() + level.slice(1)}
            </button>
          ))}
        </div>
      </div>
      <div>
        <Label htmlFor="intake-description" className="text-[12px] font-medium text-slate-700">Describe Your Legal Matter *</Label>
        <textarea id="intake-description" value={description} onChange={e => setDescription(e.target.value)} placeholder="Tell us about your situation. The more detail you provide, the better our AI can assess your matter..." rows={4} className="mt-1.5 w-full rounded-md border border-input bg-white/70 px-3 py-2.5 text-sm shadow-xs placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring resize-none" />
      </div>
      <div className="space-y-2.5">
        <label className="flex items-start gap-2.5 cursor-pointer">
          <input type="checkbox" checked={consentGiven} onChange={e => setConsentGiven(e.target.checked)} className="mt-0.5 rounded border-slate-300" />
          <span className="text-[11px] text-slate-600 leading-relaxed">I consent to sharing my information with Infinity Legal SA for the purpose of legal intake assessment.</span>
        </label>
        <label className="flex items-start gap-2.5 cursor-pointer">
          <input type="checkbox" checked={popiaConsent} onChange={e => setPopiaConsent(e.target.checked)} className="mt-0.5 rounded border-slate-300" />
          <span className="text-[11px] text-slate-600 leading-relaxed">I consent to the processing of my personal information in accordance with POPIA.</span>
        </label>
      </div>
      {error && <p className="text-[12px] text-red-500 flex items-center gap-1.5"><AlertTriangle className="w-3.5 h-3.5" />{error}</p>}
      <Button onClick={handleSubmit} disabled={loading || !name || !email || !caseType || !description || !urgency || !consentGiven || !popiaConsent} className="w-full bg-[#0c1e3c] text-white hover:bg-[#1a3358] rounded-xl h-11 text-sm font-semibold transition-all">
        {loading ? <><RefreshCw className="w-4 h-4 animate-spin mr-2" />Analysing...</> : <><Sparkles className="w-4 h-4 mr-2" />Get Free AI Analysis</>}
      </Button>
    </div>
  );
}

// Small helper to avoid importing ChevronDown (kept inline for minimal diff)
function ChevronDownPlaceholder() {
  return (
    <svg className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
    </svg>
  );
}

// ============================================
// AI CHAT WIDGET (live /api/ai/chat — preserved API logic)
// ============================================
export function AIChatWidget() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: 'welcome', role: 'assistant', content: 'Welcome to Infinity Legal SA. I\'m your AI legal assistant — I can help you understand your rights, explain legal processes, and guide you on next steps. What legal matter can I help you with today?' },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [sessionId] = useState(() => `session-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async () => {
    if (!input.trim() || loading) return;
    const userMessage = input.trim();
    setInput('');
    setMessages(prev => [...prev, { id: `user-${Date.now()}`, role: 'user', content: userMessage }]);
    setLoading(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userMessage, sessionId }),
      });
      const data = await res.json();
      if (data.success) {
        setMessages(prev => [...prev, { id: `ai-${Date.now()}`, role: 'assistant', content: data.data }]);
      } else {
        setMessages(prev => [...prev, { id: `ai-${Date.now()}`, role: 'assistant', content: 'I\'m having trouble connecting right now. Please try again in a moment.' }]);
      }
    } catch {
      setMessages(prev => [...prev, { id: `ai-${Date.now()}`, role: 'assistant', content: 'Network error. Please check your connection and try again.' }]);
    }
    setLoading(false);
  };

  return (
    <div className="max-w-3xl mx-auto">
      <div className="spatial-glass-dark spatial-depth-3 overflow-hidden">
        {/* Chat header */}
        <div className="flex items-center gap-3 px-5 py-3.5 border-b border-white/10">
          <div className="w-8 h-8 rounded-full bg-[#c9a84c]/20 flex items-center justify-center">
            <Bot className="w-4 h-4 text-[#c9a84c]" aria-hidden="true" />
          </div>
          <div>
            <p className="text-[13px] font-semibold text-white">Infinity Legal AI</p>
            <div className="flex items-center gap-1.5">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
              <span className="text-[10px] text-[#8fa4c4]">Online · Confidential</span>
            </div>
          </div>
        </div>

        {/* Messages — announced to screen readers as new replies arrive */}
        <div
          className="h-[400px] overflow-y-auto p-5 space-y-4"
          role="log"
          aria-live="polite"
          aria-label="Chat conversation with Infinity Legal AI"
        >
          {messages.map((msg) => (
            <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] ${msg.role === 'user'
                ? 'bg-[#c9a84c] text-[#0c1e3c] rounded-2xl rounded-br-md'
                : 'bg-white/10 text-white rounded-2xl rounded-bl-md border border-white/10'
              } px-4 py-3`}>
                <p className="text-[13px] leading-relaxed whitespace-pre-wrap">{msg.content}</p>
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="bg-white/10 border border-white/10 rounded-2xl rounded-bl-md px-4 py-3">
                <div className="flex items-center gap-1.5" role="status" aria-label="AI is typing">
                  <div className="w-1.5 h-1.5 rounded-full bg-[#c9a84c] animate-bounce" style={{ animationDelay: '0ms' }} />
                  <div className="w-1.5 h-1.5 rounded-full bg-[#c9a84c] animate-bounce" style={{ animationDelay: '150ms' }} />
                  <div className="w-1.5 h-1.5 rounded-full bg-[#c9a84c] animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Input */}
        <div className="flex items-center gap-2 px-4 py-3.5 border-t border-white/10">
          <input
            type="text"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
            placeholder="Ask about your legal matter..."
            aria-label="Ask the AI legal assistant about your legal matter"
            className="flex-1 bg-white/10 text-white placeholder:text-[#8fa4c4] rounded-xl px-4 py-2.5 text-[13px] focus:outline-none focus:ring-1 focus:ring-[#c9a84c]/40 border border-white/10"
          />
          <button
            onClick={sendMessage}
            disabled={!input.trim() || loading}
            className="w-10 h-10 rounded-xl bg-[#c9a84c] text-[#0c1e3c] hover:bg-[#dfc475] disabled:opacity-40 flex items-center justify-center transition-all spatial-depth-1"
            aria-label="Send message"
          >
            {loading ? <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Send className="w-4 h-4" aria-hidden="true" />}
          </button>
        </div>
      </div>
    </div>
  );
}
