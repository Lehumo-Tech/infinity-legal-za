'use client';

/**
 * ThemeToggle — small icon button that flips between light and dark themes
 * via next-themes. Renders a stable placeholder until mounted to avoid SSR
 * hydration mismatch (the resolved theme is only known client-side).
 *
 * Brand-aligned: navy/gold, ~36px touch target, ghost-style hover.
 */
import React, { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { Sun, Moon } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ThemeToggleProps {
  /** Optional className override for the button. */
  className?: string;
}

export function ThemeToggle({ className }: ThemeToggleProps) {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  // next-themes resolves the theme on the client only. Render a placeholder
  // until mounted so server and client markup match (suppressHydrationWarning
  // on <html> already covers the class attribute; this covers the icon).
  // This is the canonical next-themes SSR-safe pattern — setState in an effect
  // is intentional here (no external system to subscribe to).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);

  const current = mounted ? (resolvedTheme || theme || 'light') : 'light';
  const isDark = current === 'dark';

  const handleClick = () => {
    // Toggle deterministically between the two named themes (do not toggle
    // through "system" — that would make the icon ambiguous on click).
    setTheme(isDark ? 'light' : 'dark');
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label="Toggle theme"
      aria-pressed={isDark}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      tabIndex={0}
      className={cn(
        'inline-flex items-center justify-center h-9 w-9 rounded-lg',
        'text-slate-600 hover:text-[#0c1e3c] hover:bg-slate-100',
        'dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10',
        'transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a84c] focus-visible:ring-offset-1',
        className,
      )}
    >
      {mounted ? (
        isDark ? (
          <Sun className="h-[18px] w-[18px]" aria-hidden="true" />
        ) : (
          <Moon className="h-[18px] w-[18px]" aria-hidden="true" />
        )
      ) : (
        // Placeholder keeps layout stable pre-hydration (same footprint).
        <span className="h-[18px] w-[18px] block" aria-hidden="true" />
      )}
    </button>
  );
}

export default ThemeToggle;
