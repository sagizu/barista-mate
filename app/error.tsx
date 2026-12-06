'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('App route error:', error);
  }, [error]);

  return (
    <div
      dir="rtl"
      className="min-h-screen flex items-center justify-center bg-[#0f0a08] text-[#EAE0D5] p-6"
    >
      <div className="max-w-md w-full rounded-xl border border-[#3E2C22] bg-[#1F1712] p-6 text-center space-y-4">
        <h2 className="text-xl font-bold text-[#C67C4E]">משהו השתבש בדרך לקפה</h2>
        <p className="text-sm text-[#EAE0D5]/80">
          אירעה שגיאה בלתי צפויה בטעינת המסך. ניתן לנסות שוב או לרענן את הדף.
        </p>
        <Button
          onClick={() => reset()}
          className="bg-[#C67C4E] text-white hover:bg-[#C67C4E]/90"
        >
          נסה שוב
        </Button>
      </div>
    </div>
  );
}
