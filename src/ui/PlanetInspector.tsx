import {
  BODIES,
  SHIP_TYPES,
  STATION_SLOT_COUNT,
  getBodyDistance,
  getDistanceToSun,
  getEnergyBalance,
  getShieldStrength,
  scaleResources,
  SHIPS,
  type BodyId,
} from '../simulation/index.ts';
import { useGameStore } from '../store/gameStore.ts';
import { useUiStore } from '../store/uiStore.ts';
import { t } from '../i18n/index.ts';
import { bodyClass, bodyDescription, bodyName, shipName } from '../i18n/names.ts';
import { BODY_ACCENTS } from '../theme.ts';
import { formatDistance, formatDuration } from '../utils/format.ts';
import { HudButton } from './components/HudButton.tsx';
import { Panel, SectionTitle, StatRow } from './components/Panel.tsx';
import { CostList } from './components/ResourceIcon.tsx';

const toDegrees = (radians: number) => ((radians * 180) / Math.PI).toFixed(1);

/** Right-hand inspector for the selected body. */
export function PlanetInspector() {
  const bodyId = useUiStore((s) => s.selectedBodyId);
  if (!bodyId) return null;
  return <InspectorContent bodyId={bodyId} />;
}

function InspectorContent({ bodyId }: { bodyId: BodyId }) {
  const simTime = useGameStore((s) => s.game.simTime);
  const homeBodyId = useGameStore((s) => s.game.homeBodyId);
  const modules = useGameStore((s) => s.game.modules);
  const hangar = useGameStore((s) => s.game.hangar);
  const ui = useUiStore.getState();

  const body = BODIES[bodyId];
  const isHome = bodyId === homeBodyId;
  const accent = BODY_ACCENTS[bodyId];
  const homeDistance = getBodyDistance(homeBodyId, bodyId, simTime);
  const energy = getEnergyBalance(modules);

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
          <SectionTitle>{t('inspector.logistics')}</SectionTitle>
          <StatRow label={t('inspector.homeDistance')} value={t('units.distance', { value: formatDistance(homeDistance) })} />
          {SHIP_TYPES.map((type) => (
            <StatRow
              key={type}
              label={t('inspector.flightTime', { ship: shipName(type) })}
              value={formatDuration(homeDistance / SHIPS[type].speed)}
            />
          ))}

          <SectionTitle>{t('inspector.yields')}</SectionTitle>
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">{t('inspector.harvestYield')}</span>
              <CostList cost={scaleResources(body.harvestYield, 100, 'floor')} />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">{t('inspector.surveyReward')}</span>
              <CostList cost={body.surveyReward} />
            </div>
          </div>
        </>
      )}

      {isHome && (
        <>
          <SectionTitle>{t('inspector.station')}</SectionTitle>
          <StatRow label={t('inspector.modules')} value={`${modules.length}/${STATION_SLOT_COUNT}`} />
          <StatRow label={t('inspector.shield')} value={getShieldStrength(modules)} />
          <StatRow
            label={t('resource.energy')}
            value={`${energy.produced}/${energy.consumed}`}
            tone={energy.efficiency < 1 ? 'warn' : 'good'}
          />
          <StatRow
            label={t('inspector.hangar')}
            value={SHIP_TYPES.map((type) => `${hangar[type]} ${shipName(type)}`).join(' · ')}
          />
        </>
      )}

      <div className="mt-4 mb-1 flex gap-2">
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
        ) : (
          <HudButton className="flex-1" onClick={() => ui.openFleetDispatch(bodyId)}>
            {t('inspector.sendFleet')}
          </HudButton>
        )}
      </div>
    </Panel>
  );
}
