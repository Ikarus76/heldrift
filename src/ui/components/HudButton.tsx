import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'ghost' | 'amber';
type Size = 'sm' | 'md';

interface HudButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  active?: boolean;
}

const VARIANTS: Record<Variant, string> = {
  primary:
    'border-accent-cyan/40 bg-accent-cyan/10 text-accent-cyan hover:bg-accent-cyan/20 hover:shadow-[0_0_14px_rgb(62_232_255/0.35)]',
  amber:
    'border-accent-amber/40 bg-accent-amber/10 text-accent-amber hover:bg-accent-amber/20 hover:shadow-[0_0_14px_rgb(255_181_71/0.35)]',
  ghost: 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-accent-cyan/30 hover:text-accent-cyan',
};

const SIZES: Record<Size, string> = {
  sm: 'px-2 py-1 text-[10px]',
  md: 'px-3 py-1.5 text-xs',
};

export function HudButton({ variant = 'primary', size = 'md', active = false, className = '', ...rest }: HudButtonProps) {
  const activeClass = active ? 'border-accent-cyan/60 bg-accent-cyan/15 text-accent-cyan' : '';
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-1.5 rounded-md border font-semibold uppercase tracking-[0.15em] transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-35 disabled:shadow-none ${VARIANTS[variant]} ${SIZES[size]} ${activeClass} ${className}`}
      {...rest}
    />
  );
}

interface StepperProps {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}

/** Compact −/+ number control. */
export function Stepper({ value, min, max, onChange }: StepperProps) {
  const set = (next: number) => onChange(Math.min(max, Math.max(min, next)));
  return (
    <div className="inline-flex items-center overflow-hidden rounded-md border border-white/10">
      <button
        type="button"
        className="px-2 py-0.5 text-slate-300 hover:bg-white/5 disabled:opacity-30"
        disabled={value <= min}
        onClick={(e) => set(value - (e.shiftKey ? 5 : 1))}
      >
        −
      </button>
      <span className="min-w-8 px-1 text-center font-mono text-xs text-slate-100">{value}</span>
      <button
        type="button"
        className="px-2 py-0.5 text-slate-300 hover:bg-white/5 disabled:opacity-30"
        disabled={value >= max}
        onClick={(e) => set(value + (e.shiftKey ? 5 : 1))}
      >
        +
      </button>
    </div>
  );
}
