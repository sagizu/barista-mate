import { Suspense } from 'react';
import type { Metadata } from 'next';
import { SharedBeanContent } from './share-client';

interface SharePageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

function getParam(val: string | string[] | undefined): string {
  if (typeof val === 'string') return val.trim();
  if (Array.isArray(val) && typeof val[0] === 'string') return val[0].trim();
  return '';
}

export async function generateMetadata({ searchParams }: SharePageProps): Promise<Metadata> {
  const params = await searchParams;
  const roaster = getParam(params.roaster).slice(0, 80);
  const bean = getParam(params.bean).slice(0, 80);
  const grind = getParam(params.grind).slice(0, 40);
  const grinder = getParam(params.grinder).slice(0, 60);
  const dose = getParam(params.dose).slice(0, 10);
  const yieldGrams = getParam(params.yield).slice(0, 10);
  const time = getParam(params.time).slice(0, 10);
  const roast = getParam(params.roast).slice(0, 4);
  const flavors = getParam(params.flavors).slice(0, 120);

  if (!roaster || !bean) {
    return {
      title: 'מתכון קפה משותף | Barista Mate',
      description: 'ייבא מתכון אספרסו ודרגת טחינה ישירות לספריית הפולים שלך ב-Barista Mate.',
      robots: {
        index: false,
        follow: true,
      },
    };
  }

  const title = `המלצת קפה: ${bean} של ${roaster} | Barista Mate`;
  const parts = [
    grind ? `דרגת טחינה: ${grind}${grinder ? ` (${grinder})` : ''}` : null,
    dose && yieldGrams ? `מתכון: ${dose}g→${yieldGrams}g${time ? ` ב-${time}s` : ''}` : null,
    flavors ? `טעמים: ${flavors}` : null,
    'לחץ להוסיף ישירות לספריית הפולים שלך ב-Barista Mate ☕',
  ].filter(Boolean);
  const description = parts.join(' · ');

  const ogParams = new URLSearchParams({ roaster, bean });
  if (grind) ogParams.set('grind', grind);
  if (grinder) ogParams.set('grinder', grinder);
  if (dose) ogParams.set('dose', dose);
  if (yieldGrams) ogParams.set('yield', yieldGrams);
  if (time) ogParams.set('time', time);
  if (roast) ogParams.set('roast', roast);
  if (flavors) ogParams.set('flavors', flavors);
  const ogImageUrl = `/api/og/share?${ogParams.toString()}`;

  return {
    title,
    description,
    robots: {
      index: false,
      follow: true,
    },
    openGraph: {
      title,
      description,
      type: 'website',
      locale: 'he_IL',
      siteName: 'Barista Mate',
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImageUrl],
    },
  };
}

export default function ShareBeanPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#2a1d18] via-[#1a110e] to-[#0f0a08]">
      <Suspense fallback={<div className="text-[#E6D2B5]">טוען מתכון...</div>}>
        <SharedBeanContent />
      </Suspense>
    </div>
  );
}
