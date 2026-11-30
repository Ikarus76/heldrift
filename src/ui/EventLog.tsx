import { useGameStore } from '../store/gameStore.ts';
import { t } from '../i18n/index.ts';
import { formatClock } from '../utils/format.ts';
import { Panel } from './components/Panel.tsx';
import { formatEvent } from './eventText.ts';

const VISIBLE_EVENTS = 6;

export function EventLog() {
  const events = useGameStore((s) => s.game.events);

  return (
    <Panel title={t('log.title')} className="max-h-56 w-full self-end" bodyClassName="!py-2">
      {events.length === 0 ? (
        <p className="text-xs text-slate-500">{t('log.empty')}</p>
      ) : (
        <ul className="space-y-1">
          {events.slice(0, VISIBLE_EVENTS).map((event, index) => (
            <li key={event.id} className={`flex gap-2 text-[11px] leading-snug ${index === 0 ? 'text-slate-100' : 'text-slate-400'}`}>
              <span className="shrink-0 font-mono text-[10px] text-accent-cyan/60">{formatClock(event.simTime)}</span>
              <span>{formatEvent(event)}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
