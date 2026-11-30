import { useUiStore, type ToastTone } from '../store/uiStore.ts';

const TONE_CLASS: Record<ToastTone, string> = {
  info: 'border-accent-cyan/40 text-slate-100',
  success: 'border-accent-green/40 text-slate-100',
  error: 'border-accent-red/50 text-accent-red',
};
const TONE_DOT: Record<ToastTone, string> = {
  info: 'bg-accent-cyan',
  success: 'bg-accent-green',
  error: 'bg-accent-red',
};

export function Toasts() {
  const toasts = useUiStore((s) => s.toasts);
  const dismiss = useUiStore((s) => s.dismissToast);

  return (
    <div className="pointer-events-none absolute left-1/2 top-24 flex w-[min(460px,90vw)] -translate-x-1/2 flex-col items-center gap-2">
      {toasts.map((toast) => (
        <button
          key={toast.id}
          type="button"
          onClick={() => dismiss(toast.id)}
          className={`glass-panel hud-toast pointer-events-auto flex items-center gap-2.5 px-4 py-2 text-xs ${TONE_CLASS[toast.tone]}`}
        >
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${TONE_DOT[toast.tone]}`} />
          {toast.message}
        </button>
      ))}
    </div>
  );
}
