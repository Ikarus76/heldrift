import { useEffect, useState } from 'react';
import {
  BODY_IDS,
  DISPATCHABLE_MISSIONS,
  SHIP_TYPES,
  countManualFleets,
  createShipCounts,
  getFleetProgress,
  getMaxFleets,
  hasAnyResources,
  isOutpostActive,
  previewDispatch,
  totalShips,
  type BodyId,
  type DispatchableMission,
  type Fleet,
  type ShipCounts,
} from '../../simulation/index.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { useUiStore } from '../../store/uiStore.ts';
import { t } from '../../i18n/index.ts';
import { bodyName, errorMessage, missionDescription, missionName, shipName } from '../../i18n/names.ts';
import { BODY_ACCENTS } from '../../theme.ts';
import { formatDistance, formatDuration } from '../../utils/format.ts';
import { HudButton, Stepper } from '../components/HudButton.tsx';
import { Panel, SectionTitle, StatRow } from '../components/Panel.tsx';
import { ProgressBar } from '../components/ProgressBar.tsx';
import { CostList } from '../components/ResourceIcon.tsx';
import { formatResourceList } from '../eventText.ts';
import { notifyCommandError } from '../uiHelpers.ts';

function isDispatchable(value: string | null): value is DispatchableMission {
  return value === 'survey' || value === 'harvest' || value === 'attack' || value === 'colonize';
}

/** Fleet command: compose and launch fleets, monitor fleets & convoys in flight. */
export function FleetMenu() {
  const game = useGameStore((s) => s.game);
  const launchFleet = useGameStore((s) => s.launchFleet);
  const fleetTarget = useUiStore((s) => s.fleetTarget);
  const preferredMission = useUiStore((s) => s.preferredMission);
  const [mission, setMission] = useState<DispatchableMission>(() =>
    isDispatchable(preferredMission) ? preferredMission : 'survey',
  );
  const [selection, setSelection] = useState<ShipCounts>(() => createShipCounts());

  useEffect(() => {
    if (isDispatchable(preferredMission)) {
      setMission(preferredMission);
      if (preferredMission === 'colonize' && game.hangar.colonyShip > 0) {
        setSelection((prev) => ({ ...prev, colonyShip: Math.max(1, prev.colonyShip) }));
      }
      if (preferredMission === 'spy' && game.hangar.probe > 0) {
        setSelection((prev) => ({ ...prev, probe: Math.max(1, prev.probe) }));
      }
    }
  }, [preferredMission, game.hangar.colonyShip, game.hangar.probe]);

  const targets = BODY_IDS.filter((id) => id !== game.homeBodyId);
  const target: BodyId = fleetTarget && fleetTarget !== game.homeBodyId ? fleetTarget : targets[0];
  const maxFleets = getMaxFleets(game.research);

  // Never offer more ships than currently docked.
  const ships = createShipCounts();
  for (const type of SHIP_TYPES) ships[type] = Math.min(selection[type], game.hangar[type]);
  const order = { targetBodyId: target, mission, ships };
  const preview = previewDispatch(game, order);
  const hangarEmpty = totalShips(game.hangar) === 0;

  const selectMission = (next: DispatchableMission) => {
    setMission(next);
    if (next === 'colonize' && game.hangar.colonyShip > 0 && selection.colonyShip === 0) {
      setSelection((prev) => ({ ...prev, colonyShip: 1 }));
    }
    if (next === 'spy' && game.hangar.probe > 0 && selection.probe === 0) {
      setSelection((prev) => ({ ...prev, probe: 1 }));
    }
  };

  const handleLaunch = () => {
    const error = launchFleet(order);
    if (error) {
      notifyCommandError(error);
      return;
    }
    setSelection(createShipCounts());
  };

  return (
    <Panel
      title={t('fleet.dispatch')}
      className="max-h-[42vh]"
      actions={
        <span className="font-mono text-[10px] text-slate-400">
          {t('fleet.slots', { used: countManualFleets(game.fleets), max: maxFleets })}
        </span>
      }
    >
      <div className="grid grid-cols-[1.25fr_1fr] gap-4">
        <div>
          <SectionTitle>{t('fleet.target')}</SectionTitle>
          <div className="flex flex-wrap gap-1.5">
            {targets.map((id) => {
              const hostile = isOutpostActive(game.outposts[id]);
              const colonized = Boolean(game.colonies[id]);
              return (
                <HudButton
                  key={id}
                  size="sm"
                  variant="ghost"
                  active={id === target}
                  onClick={() => useUiStore.getState().setFleetTarget(id)}
                >
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: BODY_ACCENTS[id] }} />
                  {bodyName(id)}
                  {colonized ? (
                    <span className="text-accent-green">◈</span>
                  ) : hostile ? (
                    <span className="text-accent-red">⚔</span>
                  ) : null}
                </HudButton>
              );
            })}
          </div>

          <SectionTitle>{t('fleet.mission')}</SectionTitle>
          <div className="grid grid-cols-2 gap-1.5">
            {DISPATCHABLE_MISSIONS.map((type) => {
              const active = mission === type;
              const isStrike = type === 'attack';
              const isColonize = type === 'colonize';
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => selectMission(type)}
                  className={`rounded-md border px-2 py-1.5 text-left transition-colors ${
                    active
                      ? isStrike
                        ? 'border-accent-amber/60 bg-accent-amber/10'
                        : 'border-accent-cyan/50 bg-accent-cyan/10'
                      : 'border-white/8 hover:border-accent-cyan/30'
                  }`}
                >
                  <div
                    className={`text-xs font-semibold tracking-wider ${
                      active ? (isStrike ? 'text-accent-amber' : 'text-accent-cyan') : 'text-slate-200'
                    }`}
                  >
                    {isStrike ? `⚔ ${missionName(type)}` : isColonize ? `◈ ${missionName(type)}` : missionName(type)}
                  </div>
                  <div className="text-[10px] leading-snug text-slate-500">{missionDescription(type)}</div>
                </button>
              );
            })}
          </div>

          <SectionTitle>{t('fleet.ships')}</SectionTitle>
          {hangarEmpty ? (
            <p className="text-xs text-slate-500">{t('fleet.noShips')}</p>
          ) : (
            <div className="space-y-1.5">
              {SHIP_TYPES.filter((type) => game.hangar[type] > 0).map((type) => (
                <div key={type} className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-200">
                    {shipName(type)}{' '}
                    <span className="font-mono text-[10px] text-slate-500">
                      {t('fleet.available', { count: game.hangar[type] })}
                    </span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Stepper
                      value={ships[type]}
                      min={0}
                      max={game.hangar[type]}
                      onChange={(value) => setSelection((prev) => ({ ...prev, [type]: value }))}
                    />
                    <HudButton
                      size="sm"
                      variant="ghost"
                      onClick={() => setSelection((prev) => ({ ...prev, [type]: game.hangar[type] }))}
                    >
                      {t('fleet.all')}
                    </HudButton>
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col">
          <SectionTitle>{bodyName(target)}</SectionTitle>
          <StatRow label={t('fleet.distance')} value={t('units.distance', { value: formatDistance(preview.distance) })} />
          <StatRow label={t('fleet.speed')} value={preview.speed ? t('units.speed', { value: preview.speed }) : '—'} />
          <StatRow label={t('fleet.flightTime')} value={preview.speed ? formatDuration(preview.travelTime) : '—'} />
          <StatRow
            label={t('fleet.fuel')}
            value={`${preview.fuelCost} He-3`}
            tone={preview.fuelCost > game.resources.helium3 ? 'warn' : undefined}
          />
          {mission === 'attack' ? (
            <StatRow
              label={t('fleet.combatLabel')}
              value={t('fleet.combatOdds', { player: preview.playerPower, hostile: preview.hostilePower })}
              tone={preview.playerPower >= preview.hostilePower && preview.playerPower > 0 ? 'good' : 'warn'}
            />
          ) : mission === 'spy' ? (
            <StatRow
              label={t('fleet.intelScoreLabel')}
              value={t('fleet.intelScore', { score: preview.intelScore ?? 0 })}
              tone={
                (preview.intelScore ?? 0) >= 67 ? 'good' : (preview.intelScore ?? 0) >= 34 ? undefined : 'warn'
              }
            />
          ) : (
            <StatRow label={t('fleet.cargo')} value={preview.cargoCapacity} />
          )}
          {mission !== 'spy' && (
            <div className="flex items-center justify-between gap-2 py-0.5 text-xs">
              <span className="text-slate-400">{t('fleet.expected')}</span>
              {hasAnyResources(preview.expectedYield) ? (
                <CostList cost={preview.expectedYield} />
              ) : (
                <span className="text-slate-500">—</span>
              )}
            </div>
          )}
          {mission === 'harvest' && preview.blockaded && (
            <p className="mt-1 text-[10px] leading-snug text-accent-amber">{t('fleet.blockadeWarning')}</p>
          )}
          {mission === 'spy' && (
            <p className="mt-1 text-[10px] leading-snug text-accent-cyan">{t('fleet.spyNote')}</p>
          )}
          {mission === 'colonize' && (
            <p className="mt-1 text-[10px] leading-snug text-accent-green">{t('fleet.colonizeNote')}</p>
          )}
          <p className="mt-1.5 text-[10px] leading-snug text-slate-500">{t('fleet.distanceNote')}</p>
          <HudButton
            variant={mission === 'attack' ? 'amber' : 'primary'}
            className="mt-2.5"
            disabled={preview.error !== null}
            onClick={handleLaunch}
          >
            {t('fleet.launch')}
          </HudButton>
          {preview.error && preview.error !== 'noShipsSelected' && (
            <p className="mt-1 text-center text-[10px] text-accent-red">{errorMessage(preview.error)}</p>
          )}
        </div>
      </div>

      <SectionTitle>{t('fleet.active')}</SectionTitle>
      {game.fleets.length === 0 ? (
        <p className="text-xs text-slate-500">{t('fleet.noActive')}</p>
      ) : (
        <ul className="space-y-2">
          {game.fleets.map((fleet) => (
            <FleetRow key={fleet.id} fleet={fleet} simTime={game.simTime} />
          ))}
        </ul>
      )}
    </Panel>
  );
}

function FleetRow({ fleet, simTime }: { fleet: Fleet; simTime: number }) {
  const outbound = fleet.phase === 'outbound';
  const isConvoy = Boolean(fleet.routeId);
  const composition = SHIP_TYPES.filter((type) => fleet.ships[type] > 0)
    .map((type) => `${fleet.ships[type]}× ${shipName(type)}`)
    .join(', ');
  const cargo = formatResourceList(fleet.cargo);

  return (
    <li className="rounded-md border border-white/5 bg-white/[0.02] px-2.5 py-2 text-xs">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="truncate">
          <span className={isConvoy && outbound ? 'text-accent-green' : outbound ? 'text-accent-cyan' : 'text-accent-amber'}>
            {outbound ? t('fleet.outbound') : t('fleet.returning')}
          </span>{' '}
          <span className="text-slate-300">
            {isConvoy ? `⇄ ${t('fleet.convoyTag')}` : missionName(fleet.mission)} · {bodyName(fleet.targetBodyId)}
          </span>
        </span>
        <span className="flex items-center gap-2">
          <span className="font-mono text-slate-400">
            {t('fleet.eta', { time: formatDuration(fleet.arrivalTime - simTime) })}
          </span>
          <HudButton size="sm" variant="ghost" onClick={() => useUiStore.getState().focusFleet(fleet.id)}>
            {t('fleet.track')}
          </HudButton>
        </span>
      </div>
      <ProgressBar value={getFleetProgress(fleet, simTime)} tone={outbound ? 'cyan' : 'amber'} />
      <div className="mt-1 flex justify-between gap-2 font-mono text-[10px] text-slate-500">
        <span>{composition}</span>
        {cargo && <span className="text-accent-green/80">{cargo}</span>}
      </div>
    </li>
  );
}
