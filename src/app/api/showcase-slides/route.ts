/**
 * GET /api/showcase-slides - Public: list active landing-page showcase slides
 *
 * Returns slides ordered by sort_order ascending, then created_at ascending.
 * Used by the landing-page product carousel (ShowcaseCarouselSection).
 */

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

// Always fetch fresh data — landing-page content is admin-editable.
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const slides = await db.showcaseSlide.findMany({
      where: { is_active: true },
      orderBy: [{ sort_order: 'asc' }, { created_at: 'asc' }],
      select: {
        id: true,
        slug: true,
        title: true,
        title_highlight: true,
        subtitle: true,
        badge: true,
        badge_icon: true,
        image_url: true,
        image_alt: true,
        image_type: true,
        cta_label: true,
        cta_href: true,
        sort_order: true,
        is_active: true,
      },
    });

    return NextResponse.json({ success: true, data: slides });
  } catch (error: any) {
    console.error('Showcase slides list error:', error);
    const detail =
      error && typeof error === 'object' && 'message' in error
        ? String(error.message)
        : String(error);
    return NextResponse.json(
      {
        success: false,
        error: { message: 'Failed to load showcase slides.', detail },
      },
      { status: 500 }
    );
  }
}
