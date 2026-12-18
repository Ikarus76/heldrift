import { useState } from 'react';
import {
  SHIPS,
  SHIP_TYPES,
  createShipCounts,
  getAttackMultiplier,
  getHullShieldMultiplier,
  getMaxShipsPerOrder,
  getShipJobProgress,
  getShipOrderBlocker,
  getShipOrderCost,
  getSpeedMultiplier,
  hasShipyard,
  isShipUnlocked,
  type ShipCounts,
  type ShipType,
} from '../../simulation/index.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { t } from '../../i18n/index.ts';
import { errorMessage, shipDescription, shipName, techName } from '../../i18n/names.ts';
import { formatDuration } from '../../utils/format.ts';
import { HudButton, Stepper } from '../components/HudButton.tsx';
import { Panel, SectionTitle, StatRow } from '../components/Panel.tsx';
import { ProgressBar } from '../components/ProgressBar.tsx';
import { CostList } from '../components/ResourceIcon.tsx';
import { notifyCommandError } from '../uiHelpers.ts';

/** Higgsfield concept art per ship class (probe/freighter/corvette generated
 *  2026-12; frigate reuses the corvette silhouette, scout/colonyArk have none
 *  yet — cards fall back to text-only). */
const SHIP_ART: Partial<Record<ShipType, string>> = {
  probe: '/art/ships/probe.webp',
  freighter: '/art/ships/freighter.webp',
  corvette: '/art/ships/corvette.webp',
  frigate: '/art/ships/corvette.webp',
};

/** Ship production: order ships, watch the slipway queue and the hangar. */
export function ShipyardPanel() {
  const game = useGameStore((s) => s.game);
  const buildShips = useGameStore((s) => s.buildShips);
  const [amounts, setAmounts] = useState<ShipCounts>(() =>
    createShipCounts({ scout: 1, freighter: 1, corvette: 1, frigate: 1 }),
  );

  if (!hasShipyard(game)) {
    return (
      <Panel title={t('shipyard.title')}>
        <p className="py-4 text-center text-xs text-slate-400">{t('shipyard.locked')}</p>
      </Panel>
    );
  }

  const order = (type: ShipType) => {
    const error = buildShips(type, amounts[type]);
    if (error) notifyCommandError(error);
  };

  const atkMult = getAttackMultiplier(game.research);
  const defMult = getHullShieldMultiplier(game.research);
  const spdMult = getSpeedMultiplier(game.research);

  return (
    <Panel
      title={t('shipyard.title')}
      className="max-h-[40vh]"
      actions={
        <span className="font-mono text-[10px] text-slate-400">
          {t('shipyard.hangar')}: {SHIP_TYPES.map((type) => `${game.hangar[type]} ${shipName(type)}`).join(' · ')}
        </span>
      }
    >
      <SectionTitle>{t('shipyard.queue')}</SectionTitle>
      {game.shipyardQueue.length === 0 ? (
        <p className="text-xs text-slate-500">{t('shipyard.queueEmpty')}</p>
      ) : (
        <ul className="space-y-2">
          {game.shipyardQueue.map((job, index) => (
            <li key={job.id} className="text-xs">
              <div className="mb-1 flex justify-between">
                <span className={index === 0 ? 'text-accent-cyan' : 'text-slate-400'}>
                  {shipName(job.shipType)} ×{job.remaining}
                </span>
                <span className="font-mono text-slate-400">
                  {index === 0
                    ? formatDuration(job.durationPerShip * (1 - getShipJobProgress(job, game.simTime)))
                    : t('build.queued')}
                </span>
              </div>
              <ProgressBar value={getShipJobProgress(job, game.simTime)} tone={index === 0 ? 'cyan' : 'amber'} />
            </li>
          ))}
        </ul>
      )}

      <SectionTitle>{t('shipyard.title')}</SectionTitle>
      <div className="grid grid-cols-2 gap-2">
        {SHIP_TYPES.map((type) => {
          const ship = SHIPS[type];
          const count = amounts[type];
          const unlocked = isShipUnlocked(game, type);
          const blocker = getShipOrderBlocker(game, type, count);
          return (
            <div
              key={type}
              className={`flex flex-col gap-1.5 rounded-lg border p-2.5 ${
                unlocked ? 'border-white/8 bg-white/[0.02]' : 'border-white/5 bg-white/[0.01] opacity-75'
              }`}
            >
              {SHIP_ART[type] && (
                <img
                  src={SHIP_ART[type]}
                  alt=""
                  loading="lazy"
                  className="h-20 w-full rounded-md object-cover object-right opacity-90"
                />
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold tracking-wider text-slate-100">{shipName(type)}</span>
                {!unlocked && ship.requiredTech && (
                  <span className="font-mono text-[10px] text-accent-amber">
                    🔒 {t('shipyard.techLocked', { tech: techName(ship.requiredTech.techId), level: ship.requiredTech.level })}
                  </span>
                )}
              </div>
              <p className="text-[11px] leading-snug text-slate-400">{shipDescription(type)}</p>
              <div>
                <StatRow label={t('stat.speed')} value={t('units.speed', { value: (ship.speed * spdMult).toFixed(1) })} />
                <StatRow label={t('stat.cargo')} value={ship.cargoCapacity} />
                {ship.intelPower > 0 && <StatRow label={t('stat.intel')} value={ship.intelPower} tone="good" />}
                <StatRow label={t('stat.attack')} value={Math.round(ship.attack * atkMult)} />
                <StatRow
                  label={t('stat.shield')}
                  value={`${Math.round(ship.shield * defMult)} / ${Math.round(ship.hull * defMult)}`}
                />
                <StatRow label={t('stat.buildTime')} value={formatDuration(ship.buildTime)} />
              </div>
              {type === 'probe' && (
                <p className="text-[10px] leading-snug text-accent-cyan/80">{t('shipyard.probeNote')}</p>
              )}
              <CostList cost={getShipOrderCost(type, count)} available={game.resources} />
              <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                <Stepper
                  value={count}
                  min={1}
                  max={getMaxShipsPerOrder(type)}
                  onChange={(value) => setAmounts((prev) => ({ ...prev, [type]: value }))}
                />
                <HudButton
                  size="sm"
                  disabled={blocker !== null}
                  title={blocker ? errorMessage(blocker) : undefined}
                  onClick={() => order(type)}
                >
                  {t('shipyard.build', { count })}
                </HudButton>
              </div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}
