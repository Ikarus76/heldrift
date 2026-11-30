import { useGameStore } from '../store/gameStore.ts';
import { useUiStore } from '../store/uiStore.ts';
import { t } from '../i18n/index.ts';
import { formatClock } from '../utils/format.ts';
import { Panel } from './components/Panel.tsx';
import { formatEvent } from './eventText.ts';

const VISIBLE_EVENTS = 7;

export function EventLog() {
  const events = useGameStore((s) => s.game.events);
  const reports = useGameStore((s) => s.game.battleReports);

  return (
    <Panel
      title={t('log.title')}
      className="max-h-56 w-full self-end"
      bodyClassName="!py-2"
      actions={
        reports[0] ? (
          <button
            type="button"
            onClick={() => useUiStore.getState().openBattleReport(reports[0].id)}
            className="font-mono text-[10px] uppercase tracking-wider text-accent-amber hover:text-accent-cyan"
          >
            ⚔ {t('battle.view')}
          </button>
        ) : undefined
      }
    >
      {events.length === 0 ? (
        <p className="text-xs text-slate-500">{t('log.empty')}</p>
      ) : (
        <ul className="space-y-1">
          {events.slice(0, VISIBLE_EVENTS).map((event, index) => (
            <li
              key={event.id}
              className={`flex items-baseline justify-between gap-2 text-[11px] leading-snug ${
                index === 0 ? 'text-slate-100' : 'text-slate-400'
              }`}
            >
              <span className="flex gap-2 min-w-0">
                <span className="shrink-0 font-mono text-[10px] text-accent-cyan/60">{formatClock(event.simTime)}</span>
                <span className="truncate">{formatEvent(event)}</span>
              </span>
              {event.type === 'battleResolved' && (
                <button
                  type="button"
                  onClick={() => useUiStore.getState().openBattleReport(event.reportId)}
                  className="shrink-0 font-mono text-[10px] text-accent-cyan hover:underline"
                >
                  {t('battle.view')}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
