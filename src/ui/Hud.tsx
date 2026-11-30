import { useGameStore } from '../store/gameStore.ts';
import { t } from '../i18n/index.ts';
import { BattleReportModal } from './BattleReportModal.tsx';
import { CommandDock } from './CommandDock.tsx';
import { EventLog } from './EventLog.tsx';
import { PlanetInspector } from './PlanetInspector.tsx';
import { RaidAlertBanner } from './RaidAlertBanner.tsx';
import { SystemNavigator } from './SystemNavigator.tsx';
import { Toasts } from './Toasts.tsx';
import { TopBar } from './TopBar.tsx';
import { useEventToasts, useHotkeys } from './hooks.ts';

/**
 * HUD overlay root. The container ignores pointer events so the 3D scene stays
 * interactive; individual panels re-enable them.
 */
export function Hud() {
  useHotkeys();
  useEventToasts();
  const status = useGameStore((s) => s.status);

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col gap-3 p-3 text-sm text-slate-200">
      <TopBar />
      <RaidAlertBanner />

      <div className="flex min-h-0 flex-1 items-start justify-between gap-3">
        <SystemNavigator />
        <PlanetInspector />
      </div>

      <div className="grid grid-cols-[18rem_minmax(0,1fr)] xl:grid-cols-[18rem_minmax(0,1fr)_18rem] items-end gap-3">
        <EventLog />
        <CommandDock />
        <div className="hidden xl:block space-y-1 text-right font-mono text-[10px] leading-relaxed text-slate-500">
          <div>{t('hud.controlsHint')}</div>
          <div>{t('hud.hotkeys')}</div>
        </div>
      </div>

      <Toasts />
      <BattleReportModal />

      {status === 'loading' && (
        <div className="pointer-events-auto absolute inset-0 flex flex-col items-center justify-center gap-4 bg-space-950/90">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-accent-cyan/20 border-t-accent-cyan" />
          <div className="hud-label">{t('hud.loading')}</div>
        </div>
      )}
    </div>
  );
}
