import { Check, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'error' | 'info';
}

export function Toast({ toast, onDismiss }: { toast: ToastMessage | null; onDismiss: () => void }) {
  if (!toast) return null;
  const styles =
    toast.tone === 'error'
      ? 'bg-[#2B2420] text-white border-[#964555]'
      : toast.tone === 'info'
      ? 'bg-white text-[#2B2420] border-[#D9CFC3]'
      : 'bg-[#2B2420] text-white border-[#4E6E5B]';

  return (
    <div
      className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 animate-fade-in no-print"
      role="status"
      aria-live="polite"
    >
      <div className={`flex items-center gap-3 px-4 py-2.5 rounded-xl border text-sm shadow-sm ${styles}`}>
        {toast.tone === 'success' && <Check className="w-4 h-4 text-[#8BB59A] shrink-0" />}
        {toast.tone === 'info' && <Info className="w-4 h-4 text-[#6B5F56] shrink-0" />}
        <span className="whitespace-nowrap">{toast.text}</span>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="p-0.5 opacity-70 hover:opacity-100 transition-opacity"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
