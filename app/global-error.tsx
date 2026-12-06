'use client';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  console.error('Global app error:', error);

  return (
    <html lang="he" dir="rtl">
      <body className="min-h-screen flex items-center justify-center bg-[#0f0a08] text-[#EAE0D5] p-6 font-sans">
        <div className="max-w-md w-full rounded-xl border border-[#3E2C22] bg-[#1F1712] p-6 text-center space-y-4">
          <h2 className="text-xl font-bold text-[#C67C4E]">שגיאה מערכתית</h2>
          <p className="text-sm text-[#EAE0D5]/80">
            אירעה תקלה כללית באפליקציה. לחץ על הכפתור כדי לטעון מחדש.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            className="px-4 py-2 rounded-md bg-[#C67C4E] text-white font-medium hover:opacity-90"
          >
            טען מחדש
          </button>
        </div>
      </body>
    </html>
  );
}
