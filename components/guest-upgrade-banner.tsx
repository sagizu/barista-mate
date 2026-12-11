'use client';

import { useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth-context';
import { upgradeGuestToGoogle } from '@/lib/auth';
import { trackEvent } from '@/lib/analytics';

const SESSION_DISMISS_KEY = 'guest_upgrade_banner_dismissed';

interface GuestUpgradeBannerProps {
  beanCount: number;
}

export function GuestUpgradeBanner({ beanCount }: GuestUpgradeBannerProps) {
  const { user } = useAuth();
  const [dismissed, setDismissed] = useState(false);
  const [isLinking, setIsLinking] = useState(false);

  useEffect(() => {
    try {
      if (typeof window !== 'undefined' && window.sessionStorage?.getItem(SESSION_DISMISS_KEY) === 'true') {
        setDismissed(true);
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  if (!user?.isAnonymous || dismissed) return null;

  const handleUpgrade = async () => {
    setIsLinking(true);
    try {
      await upgradeGuestToGoogle();
    } finally {
      setIsLinking(false);
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    trackEvent('guest_banner_dismissed');
    try {
      if (typeof window !== 'undefined') {
        window.sessionStorage?.setItem(SESSION_DISMISS_KEY, 'true');
      }
    } catch {
      // Ignore storage access errors
    }
  };

  const message =
    beanCount > 0
      ? `שמרת כבר ${beanCount === 1 ? 'פול אחד' : `${beanCount} פולים`} במצב אורח — חבר חשבון Google כדי לא לאבד אותם ולסנכרן בין מכשירים.`
      : 'אתה גולש במצב אורח — חבר חשבון Google בכל רגע כדי לשמור את הספרייה והכיולים שלך.';

  return (
    <div
      role="status"
      className="mb-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 rounded-xl border border-[#C67C4E]/45 bg-[#1F1712]/90 px-4 py-3 text-right shadow-sm"
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <ShieldCheck className="h-5 w-5 text-[#C67C4E] shrink-0 mt-0.5" />
        <p className="text-sm text-[#EAE0D5]/90 leading-snug">{message}</p>
      </div>
      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
        <Button
          type="button"
          size="sm"
          onClick={handleUpgrade}
          disabled={isLinking}
          className="bg-[#C67C4E] text-white hover:bg-[#C67C4E]/90 text-xs font-semibold"
        >
          {isLinking ? 'מתחבר...' : 'שדרג עם Google'}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={handleDismiss}
          aria-label="סגור הודעת אורח"
          className="h-8 w-8 text-[#EAE0D5]/60 hover:text-[#EAE0D5] hover:bg-[#3E2C22]/50"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
