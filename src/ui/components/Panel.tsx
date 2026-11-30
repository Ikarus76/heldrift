import type { ReactNode } from 'react';

interface PanelProps {
  title?: ReactNode;
  actions?: ReactNode;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}

/** Glassmorphism window used by every HUD panel. */
export function Panel({ title, actions, className = '', bodyClassName = '', children }: PanelProps) {
  return (
    <section className={`glass-panel pointer-events-auto flex min-h-0 flex-col ${className}`}>
      {(title || actions) && (
        <header className="flex items-center justify-between gap-2 border-b border-white/5 px-4 py-2.5">
          <h2 className="hud-label">{title}</h2>
          {actions}
        </header>
      )}
      <div className={`hud-scroll min-h-0 flex-1 overflow-y-auto px-4 py-3 ${bodyClassName}`}>{children}</div>
    </section>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h3 className="hud-label mb-1.5 mt-3 first:mt-0">{children}</h3>;
}

export function StatRow({ label, value, tone }: { label: ReactNode; value: ReactNode; tone?: 'warn' | 'good' }) {
  const toneClass = tone === 'warn' ? 'text-accent-red' : tone === 'good' ? 'text-accent-green' : 'text-slate-100';
  return (
    <div className="flex items-baseline justify-between gap-3 py-0.5 text-xs">
      <span className="text-slate-400">{label}</span>
      <span className={`font-mono ${toneClass}`}>{value}</span>
    </div>
  );
}
