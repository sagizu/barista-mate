'use client';

import { useEffect, useState } from 'react';
import { subscribeToToasts, type ToastMessage } from '@/lib/toast';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { cn } from '@/lib/utils';

const variantStyles: Record<ToastMessage['variant'], string> = {
  success: 'border-emerald-700/60 bg-[#1F1712] text-emerald-200',
  error: 'border-red-700/60 bg-[#1F1712] text-red-200',
  info: 'border-[#C67C4E]/60 bg-[#1F1712] text-[#E6D2B5]',
};

export function Toaster() {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    return subscribeToToasts((toast) => {
      setToasts((prev) => [...prev.slice(-2), toast]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== toast.id));
      }, 3500);
    });
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      role="status"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 z-[60] flex flex-col gap-2 max-w-sm sm:w-full pointer-events-none"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={cn(
            'pointer-events-auto flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm shadow-xl backdrop-blur',
            variantStyles[toast.variant]
          )}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {toast.variant === 'success' && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />}
            {toast.variant === 'error' && <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />}
            {toast.variant === 'info' && <Info className="h-4 w-4 shrink-0 text-[#C67C4E]" />}
            <span className="truncate">{toast.message}</span>
          </div>
          <button
            type="button"
            aria-label="סגור הודעה"
            onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
            className="p-1 opacity-70 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
