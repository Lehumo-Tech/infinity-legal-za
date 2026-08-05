/**
 * Infinity Legal ZA - Seed Showcase Slides
 * Populate the landing-page hero carousel with the 3 live-site slides
 * (attorney / technology / clients), matching infinitylegal.org exactly.
 *
 * Idempotent: uses upserts keyed by `slug`. Re-running will refresh all
 * fields without creating duplicates. Existing slides whose slugs are no
 * longer in the seed list are deactivated (is_active = false) rather than
 * deleted, so admin edits to those rows are preserved.
 *
 * Run with:  bunx tsx scripts/seed-showcase-slides.ts
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

interface ShowcaseSlideSeed {
  slug: string;
  title: string;
  title_highlight: string | null;
  subtitle: string;
  badge: string | null;
  badge_icon: string | null;
  image_url: string;
  image_alt: string | null;
  image_type: 'portrait' | 'landscape';
  cta_label: string | null;
  cta_href: string | null;
  sort_order: number;
}

// Exact copy + assets from the live hero carousel at infinitylegal.org
const SLIDES: ShowcaseSlideSeed[] = [
  {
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
    sort_order: 0,
  },
  {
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
    sort_order: 1,
  },
  {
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
    sort_order: 2,
  },
];

async function main() {
  console.log('Seeding showcase slides...\n');

  let created = 0;
  let updated = 0;

  for (const slide of SLIDES) {
    const result = await prisma.showcaseSlide.upsert({
      where: { slug: slide.slug },
      create: {
        slug: slide.slug,
        title: slide.title,
        title_highlight: slide.title_highlight,
        subtitle: slide.subtitle,
        badge: slide.badge,
        badge_icon: slide.badge_icon,
        image_url: slide.image_url,
        image_alt: slide.image_alt,
        image_type: slide.image_type,
        cta_label: slide.cta_label,
        cta_href: slide.cta_href,
        sort_order: slide.sort_order,
        is_active: true,
      },
      update: {
        title: slide.title,
        title_highlight: slide.title_highlight,
        subtitle: slide.subtitle,
        badge: slide.badge,
        badge_icon: slide.badge_icon,
        image_url: slide.image_url,
        image_alt: slide.image_alt,
        image_type: slide.image_type,
        cta_label: slide.cta_label,
        cta_href: slide.cta_href,
        sort_order: slide.sort_order,
        is_active: true,
      },
    });

    // Distinguish first-run creates from subsequent updates by checking
    // whether updated_at is within ~2s of created_at (Prisma sets both on create).
    const isCreate =
      result.updated_at.getTime() - result.created_at.getTime() < 2000;
    if (isCreate) {
      created++;
      console.log(`  + created  [${slide.sort_order}] ${slide.slug}`);
    } else {
      updated++;
      console.log(`  ~ updated  [${slide.sort_order}] ${slide.slug}`);
    }
  }

  // Deactivate any slides not in the seed list (preserves admin edits without
  // orphaning old rows). Only touches active rows to keep the query cheap.
  const seededSlugs = SLIDES.map((s) => s.slug);
  const deactivated = await prisma.showcaseSlide.updateMany({
    where: { slug: { notIn: seededSlugs }, is_active: true },
    data: { is_active: false },
  });
  if (deactivated.count > 0) {
    console.log(`\n  \u2012 deactivated ${deactivated.count} stale slide(s) not in seed list`);
  }

  console.log(
    `\nDone. ${created} created, ${updated} updated, ${SLIDES.length} total.`
  );
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
