import { useGameStore } from '../store/gameStore.ts';
import { useUiStore } from '../store/uiStore.ts';
import { t } from '../i18n/index.ts';
import { bodyName } from '../i18n/names.ts';
import { formatDuration } from '../utils/format.ts';
import { HudButton } from './components/HudButton.tsx';
import { formatShipList } from './eventText.ts';

/** Warning banner displayed under the top bar whenever a hostile raid is in flight. */
export function RaidAlertBanner() {
  const raids = useGameStore((s) => s.game.hostileFleets);
  const simTime = useGameStore((s) => s.game.simTime);
  if (raids.length === 0) return null;

  return (
    <div className="flex flex-col items-center gap-1.5">
      {raids.map((raid) => (
        <div
          key={raid.id}
          className="glass-panel pointer-events-auto flex items-center gap-3 !border-accent-red/50 px-4 py-1.5 text-xs text-accent-red shadow-[0_0_20px_rgb(255_84_112/0.25)]"
        >
          <span className="h-2 w-2 animate-ping rounded-full bg-accent-red" />
          <span className="font-mono">
            {t('raid.banner', {
              body: bodyName(raid.originBodyId),
              ships: formatShipList(raid.ships),
              time: formatDuration(raid.arrivalTime - simTime),
            })}
          </span>
          <HudButton size="sm" variant="ghost" onClick={() => useUiStore.getState().focusHostileFleet(raid.id)}>
            {t('raid.track')}
          </HudButton>
        </div>
      ))}
    </div>
  );
}
