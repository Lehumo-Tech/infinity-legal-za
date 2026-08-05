/**
 * Infinity Legal ZA - Seed Showcase Slides
 * Task 6-a: Populate the landing-page product carousel with the 5 campaign images.
 *
 * Idempotent: uses upserts keyed by `slug`. Re-running will refresh title,
 * subtitle, image_url, image_type, sort_order, and is_active without
 * creating duplicates.
 *
 * Run with:  bunx tsx scripts/seed-showcase-slides.ts
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

interface ShowcaseSlideSeed {
  slug: string;
  title: string;
  subtitle: string;
  image_url: string;
  image_type: 'portrait' | 'landscape';
  sort_order: number;
}

const SLIDES: ShowcaseSlideSeed[] = [
  {
    slug: 'attorney-dashboard',
    title: 'Command center for your firm',
    subtitle:
      'Real-time caseload, revenue, and team performance — all on one screen.',
    image_url: '/images/campaign/dashboard.svg',
    image_type: 'landscape',
    sort_order: 0,
  },
  {
    slug: 'ai-assistant-app',
    title: 'AI legal guidance in your pocket',
    subtitle:
      'Describe your matter and get an instant, POPIA-compliant assessment.',
    image_url: '/images/campaign/app-1.png',
    image_type: 'portrait',
    sort_order: 1,
  },
  {
    slug: 'case-timeline-app',
    title: 'Track every matter, end to end',
    subtitle:
      'From intake to resolution — full timeline, documents, and team notes.',
    image_url: '/images/campaign/app-2.png',
    image_type: 'portrait',
    sort_order: 2,
  },
  {
    slug: 'document-vault-app',
    title: 'Your document vault, secured',
    subtitle:
      'Encrypted storage with version control, e-signatures, and audit trails.',
    image_url: '/images/campaign/app-3.png',
    image_type: 'portrait',
    sort_order: 3,
  },
  {
    slug: 'communications-app',
    title: 'Communications & billing, unified',
    subtitle:
      'Secure messaging, SMS, and email — all logged and POPIA-compliant.',
    image_url: '/images/campaign/app-4.png',
    image_type: 'portrait',
    sort_order: 4,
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
        subtitle: slide.subtitle,
        image_url: slide.image_url,
        image_type: slide.image_type,
        cta_label: null,
        cta_href: null,
        sort_order: slide.sort_order,
        is_active: true,
      },
      update: {
        title: slide.title,
        subtitle: slide.subtitle,
        image_url: slide.image_url,
        image_type: slide.image_type,
        cta_label: null,
        cta_href: null,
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
