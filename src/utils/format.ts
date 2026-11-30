/** Display formatting helpers (locale-neutral, English digits). */

export function formatAmount(value: number): string {
  const abs = Math.abs(value);
  if (abs < 10_000) return Math.floor(value).toLocaleString('en-US');
  if (abs < 1_000_000) return `${(value / 1000).toFixed(1)}k`;
  return `${(value / 1_000_000).toFixed(2)}M`;
}

/** Converts a per-second rate into a signed per-minute string, e.g. "+150". */
export function formatRatePerMinute(perSecond: number): string {
  const perMinute = perSecond * 60;
  const abs = Math.abs(perMinute);
  const sign = perMinute >= 0 ? '+' : '−';
  return `${sign}${abs < 10 ? abs.toFixed(1) : Math.round(abs).toLocaleString('en-US')}`;
}

export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.ceil(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hours > 0) return `${hours}h ${String(minutes).padStart(2, '0')}m`;
  if (minutes > 0) return `${minutes}m ${String(secs).padStart(2, '0')}s`;
  return `${secs}s`;
}

export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
}

export const formatDistance = (distance: number): string => distance.toFixed(1);
export const formatPercent = (ratio: number): string => Math.round(ratio * 100).toString();
