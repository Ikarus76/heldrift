interface ProgressBarProps {
  value: number;
  tone?: 'cyan' | 'amber';
}

/** Thin glowing progress bar; the CSS transition smooths the 4 Hz store updates. */
export function ProgressBar({ value, tone = 'cyan' }: ProgressBarProps) {
  const percent = Math.min(100, Math.max(0, value * 100));
  const color = tone === 'cyan' ? 'bg-accent-cyan shadow-[0_0_8px_rgb(62_232_255/0.7)]' : 'bg-accent-amber shadow-[0_0_8px_rgb(255_181_71/0.7)]';
  return (
    <div className="h-1 w-full overflow-hidden rounded-full bg-white/5">
      <div className={`h-full rounded-full transition-[width] duration-300 ease-linear ${color}`} style={{ width: `${percent}%` }} />
    </div>
  );
}
