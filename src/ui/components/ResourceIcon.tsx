import type { ReactNode } from 'react';
import { RESOURCE_TYPES, type ResourceAmounts, type ResourceType } from '../../simulation/index.ts';
import { resourceName } from '../../i18n/names.ts';
import { RESOURCE_COLORS } from '../../theme.ts';
import { formatAmount } from '../../utils/format.ts';

type IconType = ResourceType | 'energy';

const ICON_PATHS: Record<IconType, ReactNode> = {
  alloys: <path d="M12 3 20 7.5v9L12 21l-8-4.5v-9z M4 7.5l8 4.5 8-4.5 M12 12v9" />,
  helium3: (
    <>
      <circle cx="12" cy="12" r="2.2" />
      <ellipse cx="12" cy="12" rx="9" ry="3.8" />
      <ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(60 12 12)" />
      <ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(120 12 12)" />
    </>
  ),
  quantumCores: <path d="M12 2 19 12 12 22 5 12z M5 12h14 M12 2l3 10-3 10-3-10z" />,
  navData: (
    <>
      <circle cx="12" cy="12" r="7.5" />
      <path d="M12 2v5 M12 17v5 M2 12h5 M17 12h5" />
      <circle cx="12" cy="12" r="1.4" />
    </>
  ),
  energy: <path d="M13 2 4 14h7l-1 8 9-12h-7z" />,
};

export function ResourceIcon({ type, className = 'h-4 w-4' }: { type: IconType; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinejoin="round"
      strokeLinecap="round"
      className={`shrink-0 ${className}`}
      style={{ color: RESOURCE_COLORS[type] }}
      aria-hidden
    >
      {ICON_PATHS[type]}
    </svg>
  );
}

interface CostListProps {
  cost: Partial<ResourceAmounts>;
  /** When given, unaffordable entries are highlighted. */
  available?: ResourceAmounts;
}

export function CostList({ cost, available }: CostListProps) {
  const entries = RESOURCE_TYPES.filter((type) => (cost[type] ?? 0) > 0);
  if (entries.length === 0) return <span className="font-mono text-[11px] text-slate-500">—</span>;
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1">
      {entries.map((type) => {
        const amount = cost[type] ?? 0;
        const lacking = available ? available[type] + 1e-9 < amount : false;
        return (
          <span
            key={type}
            title={resourceName(type)}
            className={`flex items-center gap-1 font-mono text-[11px] ${lacking ? 'text-accent-red' : 'text-slate-200'}`}
          >
            <ResourceIcon type={type} className="h-3 w-3" />
            {formatAmount(amount)}
          </span>
        );
      })}
    </div>
  );
}
