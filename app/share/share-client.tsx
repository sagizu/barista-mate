'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { signInWithGoogle, signInAsGuest } from '@/lib/auth';
import { auth } from '@/firebase-config';
import { addBean } from '@/lib/firestore';
import { trackEvent } from '@/lib/analytics';
import type { RoastLevel } from '@/lib/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { RoastRatingInput } from '@/components/roast-rating-input';
import { Coffee, PlusCircle, Check, ArrowRight, Compass, Share2 } from 'lucide-react';
import { showToast } from '@/lib/toast';
import { roasterToSlug } from '@/lib/roaster-slug';

export function SharedBeanContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();

  const roasterName = (searchParams.get('roaster')?.trim() || '').slice(0, 150);
  const beanName = (searchParams.get('bean')?.trim() || '').slice(0, 150);
  const roastParam = Number(searchParams.get('roast'));
  const roastLevel =
    Number.isInteger(roastParam) && roastParam >= 1 && roastParam <= 5
      ? (roastParam as RoastLevel)
      : null;
  const grindSetting = (searchParams.get('grind')?.trim() || '').slice(0, 100) || null;
  const grinderName = (searchParams.get('grinder')?.trim() || '').slice(0, 100) || null;
  const doseParam = Number(searchParams.get('dose'));
  const dose = !Number.isNaN(doseParam) && doseParam > 0 && doseParam <= 50 ? doseParam : undefined;
  const yieldParam = Number(searchParams.get('yield'));
  const yieldGrams = !Number.isNaN(yieldParam) && yieldParam > 0 && yieldParam <= 200 ? yieldParam : undefined;
  const timeParam = Number(searchParams.get('time'));
  const time = !Number.isNaN(timeParam) && timeParam > 0 && timeParam <= 180 ? timeParam : undefined;
  const flavorTags = (searchParams.get('flavors') || '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 15);

  const [isAdding, setIsAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (roasterName && beanName) {
      trackEvent('share_landing_view', { roaster: roasterName });
    }
  }, [roasterName, beanName]);

  const handleImportBean = async (mode: 'google' | 'guest') => {
    if (!roasterName || !beanName) return;
    setError(null);
    setIsAdding(true);

    try {
      if (!user) {
        if (mode === 'google') {
          await signInWithGoogle();
        } else {
          await signInAsGuest();
        }
        // If the user closed the sign-in popup, stop quietly without showing an error
        if (!auth.currentUser) {
          return;
        }
      }
      await addBean({
        roasterName,
        beanName,
        roastLevel,
        grindSetting,
        ...(grinderName ? { grinderName } : {}),
        ...(dose ? { dose } : {}),
        flavorTags,
      });
      trackEvent('share_import_completed', { mode });
      setAdded(true);
    } catch (err) {
      console.error('Error importing shared bean:', err);
      setError('לא ניתן להוסיף את הפול כרגע. נסה שוב.');
    } finally {
      setIsAdding(false);
    }
  };

  const handleWhatsAppShare = () => {
    if (!roasterName || !beanName || typeof window === 'undefined') return;
    trackEvent('share_whatsapp_clicked', { roaster: roasterName });
    const shareUrl = window.location.href;
    const text = `☕ המלצת קפה: ${beanName} של ${roasterName}${grindSetting ? ` (טחינה ${grindSetting})` : ''}\n${shareUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  const handleCopyLink = async () => {
    if (typeof window === 'undefined') return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('הקישור הועתק ללוח!', 'success');
    } catch {
      showToast('לא ניתן להעתיק את הקישור כרגע.', 'error');
    }
  };

  if (!roasterName || !beanName) {
    return (
      <Card className="max-w-md w-full bg-[#1F1712] border-[#3E2C22] text-center">
        <CardContent className="p-8 space-y-4">
          <Coffee className="h-12 w-12 text-[#C67C4E] mx-auto" />
          <h1 className="text-xl font-bold text-[#E6D2B5]">מתכון קפה לא נמצא</h1>
          <p className="text-sm text-[#EAE0D5]/70">נראה שהקישור שקיבלת חסר פרטים.</p>
          <Button onClick={() => router.push('/')} className="bg-[#C67C4E] text-white hover:bg-[#C67C4E]/90">
            מעבר ל-Barista Mate
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="max-w-lg w-full bg-[#1F1712] border-[#C67C4E]/60 shadow-[0_0_24px_rgba(198,124,78,0.18)]">
      <CardHeader className="text-right space-y-1">
        <div className="flex items-center justify-between">
          <Badge variant="outline" className="border-[#C67C4E]/40 bg-[#C67C4E]/10 text-[#E6D2B5]">
            המלצת קפה משותפת
          </Badge>
          <Coffee className="h-5 w-5 text-[#C67C4E]" />
        </div>
        <p className="text-sm text-[#C67C4E] font-medium pt-2">{roasterName}</p>
        <CardTitle className="text-2xl text-[#E6D2B5]">{beanName}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5 text-right">
        <div className="flex flex-wrap items-center gap-3">
          {grindSetting && (
            <Badge className="bg-[#C67C4E]/20 text-[#E6D2B5] border-[#C67C4E]/40">
              דרגת טחינה: {grindSetting}{grinderName ? ` · ${grinderName}` : ''}
            </Badge>
          )}
          {(dose || yieldGrams || time) && (
            <Badge variant="outline" className="border-[#3E2C22] bg-[#0f0a08]/60 text-[#E6D2B5]">
              {dose && yieldGrams ? <span dir="ltr">{dose}g → {yieldGrams}g</span> : dose ? <span dir="ltr">{dose}g</span> : null}
              {time ? <span dir="ltr">{dose || yieldGrams ? ' · ' : ''}{time}s</span> : null}
            </Badge>
          )}
          {roastLevel && (
            <div className="flex items-center gap-2">
              <span className="text-sm text-[#EAE0D5]/80">קלייה:</span>
              <RoastRatingInput rating={roastLevel} onRatingChange={() => {}} disabled />
            </div>
          )}
        </div>

        {flavorTags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {flavorTags.map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-[#C67C4E]/40 bg-[#C67C4E]/10 px-2.5 py-1 text-xs text-[#E6D2B5]"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {error && <p className="text-sm text-red-400">{error}</p>}

        <div className="flex flex-col gap-2.5 pt-2">
          {added ? (
            <Button onClick={() => router.push('/')} className="w-full bg-emerald-700 text-white hover:bg-emerald-600">
              <Check className="h-4 w-4 ml-2" />
              נוסף לספרייה! פתח אפליקציה
            </Button>
          ) : (
            <>
              <Button
                onClick={() => handleImportBean('google')}
                disabled={isAdding}
                className="w-full bg-[#C67C4E] text-white hover:bg-[#C67C4E]/90"
              >
                <PlusCircle className="h-4 w-4 ml-2" />
                {isAdding ? 'מוסיף...' : user ? 'הוסף לספרייה שלי' : 'התחבר עם Google והוסף לספרייה'}
              </Button>
              {!user && (
                <Button
                  variant="outline"
                  onClick={() => handleImportBean('guest')}
                  disabled={isAdding}
                  className="w-full border-[#C67C4E]/40 text-[#E6D2B5] hover:bg-[#C67C4E]/15"
                >
                  הוסף ונסה כאורח
                </Button>
              )}
            </>
          )}
          <div className="flex items-center justify-between gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={handleWhatsAppShare}
              className="flex-1 border-emerald-700/50 bg-emerald-950/30 text-emerald-200 hover:bg-emerald-900/40"
            >
              <Share2 className="h-4 w-4 ml-2" />
              שתף ב-WhatsApp
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleCopyLink}
              className="border-[#3E2C22] text-[#EAE0D5] hover:bg-[#3E2C22]/50"
            >
              העתק קישור
            </Button>
          </div>
          <div className="flex items-center justify-between gap-2">
            <Button
              variant="outline"
              onClick={() => router.push('/')}
              className="flex-1 border-[#3E2C22] text-[#EAE0D5]"
            >
              <ArrowRight className="h-4 w-4 ml-2" />
              לדף הבית
            </Button>
            <Link href={roasterToSlug(roasterName) ? `/explore/${encodeURIComponent(roasterToSlug(roasterName))}` : '/explore'} className="flex-1">
              <Button variant="ghost" className="w-full text-[#EAE0D5]/80 hover:text-[#E6D2B5]">
                <Compass className="h-4 w-4 ml-2 text-[#C67C4E]" />
                עוד פולים של {roasterName}
              </Button>
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
