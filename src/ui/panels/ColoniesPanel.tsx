import {
  COLONIZABLE_BODIES,
  COLONY_PROFILES,
  COLONY_SPECIALIZATIONS,
  MAX_COLONY_LEVEL,
  MAX_ROUTE_FREIGHTERS,
  RESOURCE_TYPES,
  getColonyProductionRates,
  getColonyStorageCap,
  getColonyStoredTotal,
  getColonyUpgradeBlocker,
  getColonyUpgradeCost,
  getColonyUpgradeDuration,
  getColonyUpgradeProgress,
  getRouteConvoyFuelCost,
  hasAnyResources,
  isOutpostActive,
  scaleResources,
  type ColonizableBodyId,
  type Colony,
  type GameState,
} from '../../simulation/index.ts';
import { useState } from 'react';
import { useGameStore } from '../../store/gameStore.ts';
import { useUiStore } from '../../store/uiStore.ts';
import { t } from '../../i18n/index.ts';
import { bodyName, errorMessage, specHint, specName } from '../../i18n/names.ts';
import { BODY_ACCENTS } from '../../theme.ts';
import { formatAmount, formatDuration, formatRatePerMinute } from '../../utils/format.ts';
import { HudButton, Stepper } from '../components/HudButton.tsx';
import { Panel, SectionTitle } from '../components/Panel.tsx';
import { ProgressBar } from '../components/ProgressBar.tsx';
import { CostList, ResourceIcon } from '../components/ResourceIcon.tsx';
import { formatResourceList } from '../eventText.ts';
import { notifyCommandError } from '../uiHelpers.ts';

/** Phase 3 panel: manage planetary colonies and automated freighter convoy routes. */
export function ColoniesPanel() {
  const game = useGameStore((s) => s.game);
  const owned = COLONIZABLE_BODIES.filter((id) => Boolean(game.colonies[id]));
  const uncolonized = COLONIZABLE_BODIES.filter((id) => !game.colonies[id]);

  return (
    <Panel
      title={t('colonies.title')}
      className="max-h-[42vh]"
      actions={
        <span className="font-mono text-[10px] text-slate-400">
          {t('colonies.summary', {
            owned: owned.length,
            total: COLONIZABLE_BODIES.length,
            freighters: game.hangar.freighter,
          })}
        </span>
      }
    >
      <SectionTitle>{t('colonies.established')}</SectionTitle>
      {owned.length === 0 ? (
        <p className="text-xs text-slate-400">{t('colonies.none')}</p>
      ) : (
        <div className="space-y-2.5">
          {owned.map((bodyId) => (
            <ColonyCard key={bodyId} game={game} colony={game.colonies[bodyId]!} />
          ))}
        </div>
      )}

      {uncolonized.length > 0 && (
        <>
          <SectionTitle>{t('colonies.candidates')}</SectionTitle>
          <div className="grid grid-cols-2 gap-2">
            {uncolonized.map((bodyId) => (
              <CandidateCard key={bodyId} game={game} bodyId={bodyId} />
            ))}
          </div>
        </>
      )}
    </Panel>
  );
}

function ColonyCard({ game, colony }: { game: GameState; colony: Colony }) {
  const { upgradeColony, setColonySpecialization, configureTradeRoute, dispatchTradeRouteNow, removeTradeRoute } =
    useGameStore.getState();
  const route = game.tradeRoutes.find((r) => r.colonyBodyId === colony.bodyId);
  const activeConvoy = route ? game.fleets.find((f) => f.routeId === route.id) : undefined;
  const maxAssignable = Math.min(
    MAX_ROUTE_FREIGHTERS,
    (route ? route.freighters : 0) + game.hangar.freighter,
  );
  const [desiredFreighters, setDesiredFreighters] = useState<number>(() => route?.freighters ?? 1);
  const clampedFreighters = Math.max(1, Math.min(desiredFreighters, Math.max(1, maxAssignable)));

  const rates = getColonyProductionRates(colony, game.research);
  const cap = getColonyStorageCap(colony);
  const used = getColonyStoredTotal(colony.storage);
  const upgradeBlocker = getColonyUpgradeBlocker(game, colony.bodyId);
  const maxed = colony.level >= MAX_COLONY_LEVEL;
  const fuelPerTrip = getRouteConvoyFuelCost(game, colony.bodyId, route ? route.freighters : clampedFreighters);

  const run = (error: ReturnType<typeof upgradeColony>) => {
    if (error) notifyCommandError(error);
  };

  return (
    <div className="rounded-lg border border-accent-green/25 bg-white/[0.02] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => useUiStore.getState().selectBody(colony.bodyId)}
          className="flex items-center gap-2 whitespace-nowrap text-left hover:opacity-85"
        >
          <span className="h-2 w-2 rounded-full" style={{ background: BODY_ACCENTS[colony.bodyId] }} />
          <span className="text-sm font-bold tracking-wider text-slate-100">{bodyName(colony.bodyId)}</span>
          <span className="font-mono text-[10px] text-accent-green">
            ◈ Lv.{colony.level}/{MAX_COLONY_LEVEL}
          </span>
        </button>

        <div className="flex gap-1">
          {COLONY_SPECIALIZATIONS.map((spec) => (
            <HudButton
              key={spec}
              size="sm"
              variant="ghost"
              active={colony.specialization === spec}
              title={specHint(spec)}
              onClick={() => run(setColonySpecialization(colony.bodyId, spec))}
            >
              {specName(spec)}
            </HudButton>
          ))}
        </div>
      </div>

      {/* Extraction rates */}
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] text-accent-green/90">
        {RESOURCE_TYPES.filter((type) => rates[type] > 0.001).map((type) => (
          <span key={type} className="flex items-center gap-1">
            <ResourceIcon type={type} className="h-3 w-3" />
            {formatRatePerMinute(rates[type])}/m
          </span>
        ))}
      </div>

      {/* Local orbital depot */}
      <div className="mt-2 space-y-1">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-mono text-slate-400">
            {t('colonies.depot', { used: formatAmount(used), cap: formatAmount(cap) })}
          </span>
          <CostList cost={scaleResources(colony.storage, 1, 'floor')} />
        </div>
        <ProgressBar value={cap > 0 ? used / cap : 0} tone={used >= cap * 0.9 ? 'amber' : 'cyan'} />
      </div>

      {/* Colony upgrade */}
      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/5 pt-2">
        {colony.upgradeJob ? (
          <div className="w-full space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-accent-cyan">
                {t('colonies.upgrade', { level: colony.upgradeJob.targetLevel })}
              </span>
              <span className="font-mono text-slate-400">
                {formatDuration(
                  colony.upgradeJob.duration * (1 - getColonyUpgradeProgress(colony, game.simTime)),
                )}
              </span>
            </div>
            <ProgressBar value={getColonyUpgradeProgress(colony, game.simTime)} tone="cyan" />
          </div>
        ) : maxed ? (
          <span className="font-mono text-[10px] uppercase tracking-wider text-accent-green">
            ✓ {t('colonies.maxed')}
          </span>
        ) : (
          <>
            <div className="flex items-center gap-3">
              <CostList cost={getColonyUpgradeCost(colony)} available={game.resources} />
              <span className="font-mono text-[10px] text-slate-500">
                ⏱ {formatDuration(getColonyUpgradeDuration(colony))}
              </span>
            </div>
            <HudButton
              size="sm"
              disabled={upgradeBlocker !== null}
              title={upgradeBlocker ? errorMessage(upgradeBlocker) : undefined}
              onClick={() => run(upgradeColony(colony.bodyId))}
            >
              {t('colonies.upgrade', { level: colony.level + 1 })}
            </HudButton>
          </>
        )}
      </div>

      {/* Automated Freighter Convoy Route */}
      <div className="mt-2.5 rounded-md border border-white/8 bg-black/25 p-2">
        <div className="flex items-center justify-between gap-2">
          <span className="hud-label !text-[9px]">{t('colonies.routeTitle')}</span>
          {route && (
            <span className="font-mono text-[10px] text-slate-300">
              {activeConvoy
                ? activeConvoy.phase === 'outbound'
                  ? t('colonies.routeOut', { time: formatDuration(activeConvoy.arrivalTime - game.simTime) })
                  : t('colonies.routeReturn', { time: formatDuration(activeConvoy.arrivalTime - game.simTime) })
                : route.enabled
                  ? t('colonies.routeStandby', { fuel: fuelPerTrip })
                  : t('colonies.routePaused')}
            </span>
          )}
        </div>

        {!route ? (
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400">
              {t('colonies.routeNone', { available: game.hangar.freighter })}
            </span>
            <div className="flex items-center gap-1.5">
              <Stepper
                value={clampedFreighters}
                min={1}
                max={Math.max(1, game.hangar.freighter)}
                onChange={setDesiredFreighters}
              />
              <HudButton
                size="sm"
                disabled={game.hangar.freighter < 1}
                onClick={() => run(configureTradeRoute(colony.bodyId, clampedFreighters, true))}
              >
                ⇄ {t('colonies.routeEstablish')}
              </HudButton>
            </div>
          </div>
        ) : (
          <div className="mt-1.5 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-slate-400">{t('colonies.routeAssign')}:</span>
                <Stepper
                  value={clampedFreighters}
                  min={1}
                  max={Math.max(1, maxAssignable)}
                  onChange={setDesiredFreighters}
                />
                {clampedFreighters !== route.freighters && (
                  <HudButton
                    size="sm"
                    disabled={Boolean(activeConvoy)}
                    onClick={() => run(configureTradeRoute(colony.bodyId, clampedFreighters, route.enabled))}
                  >
                    {t('colonies.routeUpdate')}
                  </HudButton>
                )}
              </div>

              <div className="flex items-center gap-1">
                {!activeConvoy && (
                  <HudButton size="sm" variant="amber" onClick={() => run(dispatchTradeRouteNow(colony.bodyId))}>
                    {t('colonies.routeNow')}
                  </HudButton>
                )}
                {activeConvoy && (
                  <HudButton
                    size="sm"
                    variant="ghost"
                    onClick={() => useUiStore.getState().focusFleet(activeConvoy.id)}
                  >
                    {t('fleet.track')}
                  </HudButton>
                )}
                <HudButton
                  size="sm"
                  variant="ghost"
                  onClick={() => run(configureTradeRoute(colony.bodyId, route.freighters, !route.enabled))}
                >
                  {route.enabled ? t('colonies.routePause') : t('colonies.routeResume')}
                </HudButton>
                <HudButton size="sm" variant="ghost" onClick={() => run(removeTradeRoute(colony.bodyId))}>
                  {t('colonies.routeRemove')}
                </HudButton>
              </div>
            </div>

            {hasAnyResources(route.totalDelivered) && (
              <div className="font-mono text-[10px] text-slate-400">
                {t('colonies.delivered', { cargo: formatResourceList(route.totalDelivered) })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function CandidateCard({ game, bodyId }: { game: GameState; bodyId: ColonizableBodyId }) {
  const profile = COLONY_PROFILES[bodyId];
  const outpost = game.outposts[bodyId];
  const blocked = isOutpostActive(outpost);
  const ui = useUiStore.getState();

  return (
    <div className="flex flex-col gap-1.5 rounded-lg border border-white/8 bg-white/[0.02] p-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-100">
          <span className="h-2 w-2 rounded-full" style={{ background: BODY_ACCENTS[bodyId] }} />
          {bodyName(bodyId)}
        </span>
        <span className={`font-mono text-[10px] ${blocked ? 'text-accent-red' : 'text-accent-green'}`}>
          {blocked ? `⚔ T${outpost.level}` : '✓'}
        </span>
      </div>

      <div className="text-[10px] text-slate-400">
        {blocked ? t('colonies.candidateBlocked', { tier: outpost.level }) : t('colonies.candidateReady')}
      </div>

      <div className="flex flex-wrap gap-x-2.5 gap-y-0.5 font-mono text-[10px] text-slate-300">
        {RESOURCE_TYPES.filter((type) => profile.baseProduction[type] > 0.02).map((type) => (
          <span key={type} className="flex items-center gap-1">
            <ResourceIcon type={type} className="h-3 w-3" />
            {formatRatePerMinute(profile.baseProduction[type])}/m
          </span>
        ))}
      </div>

      <div className="mt-auto flex justify-end pt-1">
        {blocked ? (
          <HudButton size="sm" variant="amber" onClick={() => ui.openFleetDispatch(bodyId, 'attack')}>
            ⚔ {t('inspector.strike')}
          </HudButton>
        ) : (
          <HudButton size="sm" onClick={() => ui.openFleetDispatch(bodyId, 'colonize')}>
            ◈ {t('inspector.colonize')}
          </HudButton>
        )}
      </div>
    </div>
  );
}
