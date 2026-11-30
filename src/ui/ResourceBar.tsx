import { useMemo } from 'react';
import { RESOURCE_TYPES, getProductionReport } from '../simulation/index.ts';
import { useGameStore } from '../store/gameStore.ts';
import { t } from '../i18n/index.ts';
import { resourceName } from '../i18n/names.ts';
import { formatAmount, formatPercent, formatRatePerMinute } from '../utils/format.ts';
import { ResourceIcon } from './components/ResourceIcon.tsx';

/** Top resource bar: stockpiles, per-minute production and energy balance. */
export function ResourceBar() {
  const resources = useGameStore((s) => s.game.resources);
  const modules = useGameStore((s) => s.game.modules);
  const research = useGameStore((s) => s.game.research);
  const report = useMemo(() => getProductionReport(modules, research), [modules, research]);
  const { energy } = report;
  const shortage = energy.efficiency < 1;

  return (
    <div className="glass-panel pointer-events-auto flex items-stretch divide-x divide-white/5">
      {RESOURCE_TYPES.map((type) => (
        <div key={type} className="flex min-w-28 items-center gap-2.5 px-3 py-2" title={resourceName(type)}>
          <ResourceIcon type={type} className="h-5 w-5" />
          <div className="leading-tight">
            <div className="hud-label !text-[9px] !text-slate-400">{resourceName(type)}</div>
            <div className="font-mono text-base text-slate-50">{formatAmount(resources[type])}</div>
            <div className="font-mono text-[10px] text-accent-green/80">
              {t('resource.rate', { value: formatRatePerMinute(report.rates[type]) })}
            </div>
          </div>
        </div>
      ))}
      <div
        className="flex min-w-28 items-center gap-2.5 px-3 py-2"
        title={t('resource.energyDetail', { produced: energy.produced, consumed: energy.consumed })}
      >
        <ResourceIcon type="energy" className="h-5 w-5" />
        <div className="leading-tight">
          <div className="hud-label !text-[9px] !text-slate-400">{t('resource.energy')}</div>
          <div className={`font-mono text-base ${shortage ? 'text-accent-red' : 'text-slate-50'}`}>
            {energy.produced - energy.consumed >= 0 ? '+' : ''}
            {energy.produced - energy.consumed}
          </div>
          <div className={`font-mono text-[10px] ${shortage ? 'text-accent-red' : 'text-accent-amber/80'}`}>
            {t('resource.efficiency', { value: formatPercent(energy.efficiency) })}
          </div>
        </div>
      </div>
    </div>
  );
}
