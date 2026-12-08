export type ToastVariant = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: number;
  message: string;
  variant: ToastVariant;
}

type ToastListener = (toast: ToastMessage) => void;

const listeners = new Set<ToastListener>();
let nextId = 1;

export function subscribeToToasts(listener: ToastListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function showToast(message: string, variant: ToastVariant = 'info') {
  const toast: ToastMessage = {
    id: nextId++,
    message,
    variant,
  };
  listeners.forEach((listener) => listener(toast));
}
