import {
  BODIES,
  SHIPS,
  SHIP_TYPES,
  STATION_SLOT_COUNT,
  createInitialResearch,
  estimateCombatPower,
  getBodyDistance,
  getColonyStorageCap,
  getColonyStoredTotal,
  getDistanceToSun,
  getEnergyBalance,
  getHarvestMultiplier,
  getShieldStrength,
  getSpeedMultiplier,
  getSurveyMultiplier,
  isOutpostActive,
  scaleResources,
  type BodyId,
} from '../simulation/index.ts';
import { useGameStore } from '../store/gameStore.ts';
import { useUiStore } from '../store/uiStore.ts';
import { t } from '../i18n/index.ts';
import { bodyClass, bodyDescription, bodyName, shipName, specName } from '../i18n/names.ts';
import { BODY_ACCENTS } from '../theme.ts';
import { formatAmount, formatDistance, formatDuration } from '../utils/format.ts';
import { HudButton } from './components/HudButton.tsx';
import { Panel, SectionTitle, StatRow } from './components/Panel.tsx';
import { CostList } from './components/ResourceIcon.tsx';
import { formatShipList } from './eventText.ts';

const toDegrees = (radians: number) => ((radians * 180) / Math.PI).toFixed(1);

/** Right-hand inspector for the selected body. */
export function PlanetInspector() {
  const bodyId = useUiStore((s) => s.selectedBodyId);
  if (!bodyId) return null;
  return <InspectorContent bodyId={bodyId} />;
}

function InspectorContent({ bodyId }: { bodyId: BodyId }) {
  const game = useGameStore((s) => s.game);
  const { simTime, homeBodyId, modules, hangar, research, outposts, colonies, tradeRoutes } = game;
  const ui = useUiStore.getState();

  const body = BODIES[bodyId];
  const isHome = bodyId === homeBodyId;
  const accent = BODY_ACCENTS[bodyId];
  const homeDistance = getBodyDistance(homeBodyId, bodyId, simTime);
  const energy = getEnergyBalance(modules, research);
  const speedMult = getSpeedMultiplier(research);
  const outpost = outposts[bodyId];
  const outpostActive = isOutpostActive(outpost);
  const colony = colonies[bodyId];
  const route = tradeRoutes.find((r) => r.colonyBodyId === bodyId);
  const stationShield = getShieldStrength(modules, research);

  return (
    <Panel
      title={bodyClass(bodyId)}
      className="max-h-full w-80"
      actions={
        <button
          type="button"
          aria-label={t('inspector.close')}
          className="text-slate-500 transition-colors hover:text-accent-cyan"
          onClick={() => ui.selectBody(null)}
        >
          ✕
        </button>
      }
    >
      <h3 className="text-xl font-bold tracking-[0.25em]" style={{ color: accent, textShadow: `0 0 12px ${accent}66` }}>
        {bodyName(bodyId).toUpperCase()}
      </h3>
      <p className="mt-1 text-xs leading-relaxed text-slate-400">{bodyDescription(bodyId)}</p>

      <SectionTitle>{t('inspector.orbit')}</SectionTitle>
      <StatRow label={t('inspector.semiMajorAxis')} value={t('units.distance', { value: body.orbit.semiMajorAxis })} />
      <StatRow label={t('inspector.eccentricity')} value={body.orbit.eccentricity.toFixed(2)} />
      <StatRow label={t('inspector.inclination')} value={t('units.degrees', { value: toDegrees(body.orbit.inclination) })} />
      <StatRow label={t('inspector.period')} value={formatDuration(body.orbit.period)} />
      <StatRow
        label={t('inspector.sunDistance')}
        value={t('units.distance', { value: formatDistance(getDistanceToSun(bodyId, simTime)) })}
      />

      {!isHome && (
        <>
          {colony ? (
            <>
              <SectionTitle>{t('inspector.colony')}</SectionTitle>
              <div className="space-y-1 rounded-md border border-accent-green/30 bg-accent-green/[0.04] p-2">
                <StatRow
                  label={t('inspector.colonyLevel')}
                  value={`Lv.${colony.level} · ${specName(colony.specialization)}`}
                  tone="good"
                />
                <StatRow
                  label={t('inspector.colonyDepot')}
                  value={`${formatAmount(getColonyStoredTotal(colony.storage))} / ${formatAmount(getColonyStorageCap(colony))}`}
                />
                <StatRow
                  label={t('inspector.colonyConvoy')}
                  value={route ? `${route.freighters}× ${shipName('freighter')} (${route.enabled ? 'Auto' : 'Paused'})` : '—'}
                />
              </div>
            </>
          ) : (
            <>
              <SectionTitle>{t('inspector.outpost')}</SectionTitle>
              {outpostActive ? (
                <div className="space-y-1 rounded-md border border-accent-red/25 bg-accent-red/[0.04] p-2">
                  <StatRow label={t('inspector.outpostTier')} value={`Tier ${outpost.level}`} tone="warn" />
                  <StatRow
                    label={t('inspector.outpostPower')}
                    value={estimateCombatPower(outpost.ships, createInitialResearch(), outpost.shield)}
                    tone="warn"
                  />
                  <StatRow label={t('inspector.outpostShield')} value={outpost.shield} />
                  <div className="flex items-baseline justify-between gap-2 py-0.5 text-xs">
                    <span className="text-slate-400">{t('inspector.outpostGarrison')}</span>
                    <span className="text-right font-mono text-[11px] text-slate-200">{formatShipList(outpost.ships)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-0.5 text-xs">
                    <span className="text-slate-400">{t('inspector.outpostBounty')}</span>
                    <CostList cost={outpost.loot} />
                  </div>
                </div>
              ) : (
                <p className="rounded-md border border-accent-green/25 bg-accent-green/[0.04] px-2.5 py-1.5 font-mono text-[11px] text-accent-green">
                  {t('inspector.outpostPacified', {
                    time: formatDuration((outpost?.rebuildAt ?? simTime) - simTime),
                  })}
                </p>
              )}
            </>
          )}

          <SectionTitle>{t('inspector.logistics')}</SectionTitle>
          <StatRow label={t('inspector.homeDistance')} value={t('units.distance', { value: formatDistance(homeDistance) })} />
          {SHIP_TYPES.map((type) => (
            <StatRow
              key={type}
              label={t('inspector.flightTime', { ship: shipName(type) })}
              value={formatDuration(homeDistance / (SHIPS[type].speed * speedMult))}
            />
          ))}

          <SectionTitle>{t('inspector.yields')}</SectionTitle>
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">{t('inspector.harvestYield')}</span>
              <CostList
                cost={scaleResources(
                  body.harvestYield,
                  100 * getHarvestMultiplier(research) * (outpostActive ? 0.65 : 1),
                  'floor',
                )}
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">{t('inspector.surveyReward')}</span>
              <CostList cost={scaleResources(body.surveyReward, getSurveyMultiplier(research), 'floor')} />
            </div>
          </div>
        </>
      )}

      {isHome && (
        <>
          <SectionTitle>{t('inspector.station')}</SectionTitle>
          <StatRow label={t('inspector.modules')} value={`${modules.length}/${STATION_SLOT_COUNT}`} />
          <StatRow label={t('inspector.shield')} value={stationShield} />
          <StatRow
            label={t('inspector.defensePower')}
            value={estimateCombatPower(hangar, research, stationShield)}
            tone="good"
          />
          <StatRow
            label={t('resource.energy')}
            value={`${energy.produced}/${energy.consumed}`}
            tone={energy.efficiency < 1 ? 'warn' : 'good'}
          />
          <StatRow label={t('inspector.hangar')} value={formatShipList(hangar) || '0'} />
        </>
      )}

      <div className="mt-4 mb-1 flex flex-wrap gap-1.5">
        <HudButton variant="ghost" onClick={() => ui.selectBody(bodyId)}>
          {t('inspector.focus')}
        </HudButton>
        {isHome ? (
          <HudButton
            variant="amber"
            className="flex-1"
            onClick={() => {
              ui.focusStation();
              ui.setActivePanel('station');
            }}
          >
            {t('inspector.viewStation')}
          </HudButton>
        ) : colony ? (
          <HudButton className="flex-1" onClick={() => ui.setActivePanel('colonies')}>
            ◈ {t('inspector.manageColony')}
          </HudButton>
        ) : (
          <>
            <HudButton className="flex-1" onClick={() => ui.openFleetDispatch(bodyId, 'survey')}>
              {t('inspector.sendFleet')}
            </HudButton>
            {outpostActive ? (
              <HudButton variant="amber" onClick={() => ui.openFleetDispatch(bodyId, 'attack')}>
                ⚔ {t('inspector.strike')}
              </HudButton>
            ) : (
              <HudButton variant="amber" onClick={() => ui.openFleetDispatch(bodyId, 'colonize')}>
                ◈ {t('inspector.colonize')}
              </HudButton>
            )}
          </>
        )}
      </div>
    </Panel>
  );
}
