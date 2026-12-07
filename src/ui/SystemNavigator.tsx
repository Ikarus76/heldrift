import { Fragment, type ReactNode } from 'react';
import {
  canAfford,
  getBodyDistance,
  getSystemUnlockRequirement,
  isOutpostActive,
  listUnlockedSystems,
  STAR_SYSTEMS,
  type StarKind,
  type StarSystemId,
} from '../simulation/index.ts';
import { useGameStore } from '../store/gameStore.ts';
import { useUiStore } from '../store/uiStore.ts';
import { t } from '../i18n/index.ts';
import { bodyName, systemName } from '../i18n/names.ts';
import { notifyCommandError } from './uiHelpers.ts';
import { formatResourceList } from './eventText.ts';
import { BODY_ACCENTS } from '../theme.ts';
import { formatDistance } from '../utils/format.ts';
import { Panel, SectionTitle } from './components/Panel.tsx';

interface NavItemProps {
  label: string;
  badge?: ReactNode;
  sub?: ReactNode;
  /** Tooltip for the trailing distance/status cell (e.g. interstellar hint). */
  subTitle?: string;
  /** Alternate tone for the trailing cell: other-system distances glow cyan. */
  interstellarSub?: boolean;
  color: string;
  active: boolean;
  indent?: boolean;
  onClick: () => void;
}

function NavItem({
  label,
  badge,
  sub,
  subTitle,
  interstellarSub = false,
  color,
  active,
  indent = false,
  onClick,
}: NavItemProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors ${
        indent ? 'pl-6' : ''
      } ${active ? 'bg-accent-cyan/10' : 'hover:bg-white/[0.04]'}`}
    >
      <span
        className={`${indent ? 'h-1.5 w-1.5 rotate-45 rounded-[1px]' : 'h-2 w-2 rounded-full'} shrink-0`}
        style={{ background: color, boxShadow: active ? `0 0 8px ${color}` : undefined }}
      />
      <span className="min-w-0 flex-1 flex items-center gap-1.5">
        <span className={`truncate text-xs tracking-wider ${active ? 'text-accent-cyan' : 'text-slate-200'}`}>
          {label}
        </span>
        {badge}
      </span>
      {sub && (
        <span
          title={subTitle}
          className={`shrink-0 font-mono text-[10px] group-hover:text-slate-400 ${
            interstellarSub ? 'text-accent-cyan/70' : 'text-slate-500'
          }`}
        >
          {sub}
        </span>
      )}
    </button>
  );
}

/** Star symbol + tone per star kind (yellow dwarf / red dwarf / binary pair). */
const STAR_GLYPHS: Record<StarKind, string> = { yellow: '◉', red: '△', binary: '♁' };
const STAR_KIND_TONES: Record<StarKind, string> = {
  yellow: '#ffd08a',
  red: '#ff5a2e',
  binary: '#c78bff',
};

/** Small mono uppercase group heading for one star system. */
function SystemHeading({ systemId, starKind }: { systemId: string; starKind: StarKind }) {
  return (
    <div className="flex items-center gap-1.5 px-2 pb-1 pt-2.5 first:pt-0">
      <span className="font-mono text-[10px] leading-none" style={{ color: STAR_KIND_TONES[starKind] }}>
        {STAR_GLYPHS[starKind]}
      </span>
      <span className="truncate font-mono text-[9px] uppercase tracking-[0.22em] text-slate-500">
        {systemName(systemId as StarSystemId)}
      </span>
    </div>
  );
}

/** Left-hand navigator: quick camera focus on every body, the station and the overview. */
export function SystemNavigator() {
  const game = useGameStore((s) => s.game);
  const simTime = game.simTime;
  const homeBodyId = game.homeBodyId;
  const colonies = game.colonies;
  const outposts = game.outposts;
  const resources = game.resources;
  const astroLevel = game.research.astrocartography;
  const unlockSystem = useGameStore((s) => s.unlockSystem);
  const selectedBodyId = useUiStore((s) => s.selectedBodyId);
  const focusKind = useUiStore((s) => s.cameraFocus.kind);
  const newSystemNotice = useUiStore((s) => s.newSystemNotice);
  const { selectBody, focusSystem, focusStation, dismissNewSystemNotice } = useUiStore.getState();

  const unlocked = listUnlockedSystems(game);
  const unlockedIds = new Set(unlocked.map((system) => system.id));
  const lockedSystems = STAR_SYSTEMS.filter((system) => system.tier > 0 && !unlockedIds.has(system.id));

  return (
    <Panel title={t('nav.title')} className="w-60" bodyClassName="!px-2 !py-2">
      {newSystemNotice && (
        <button
          type="button"
          onClick={dismissNewSystemNotice}
          title={t('nav.newSystemNotice')}
          className="mb-1.5 flex w-full items-center gap-1.5 rounded-md border border-accent-cyan/30 bg-accent-cyan/10 px-2 py-1 text-[10px] tracking-wide text-accent-cyan transition-opacity hover:opacity-70"
        >
          <span className="h-1 w-1 shrink-0 animate-pulse rounded-full bg-accent-cyan" />
          <span className="truncate">✦ {t('nav.newSystemNotice')}</span>
        </button>
      )}
      <NavItem label={t('nav.overview')} color="#ffd08a" active={focusKind === 'system'} onClick={focusSystem} />
      {unlocked.map((system) => {
        const interstellar = system.tier > 0;
        return (
          <Fragment key={system.id}>
            <SystemHeading systemId={system.id} starKind={system.starKind} />
            {system.bodyIds.map((id) => {
              const colony = colonies[id];
              const outpost = outposts[id];
              const hostile = isOutpostActive(outpost);
              const pacified = outpost && !hostile && !colony;
              return (
                <Fragment key={id}>
                  <NavItem
                    label={bodyName(id)}
                    color={BODY_ACCENTS[id]}
                    active={focusKind === 'body' && selectedBodyId === id}
                    badge={
                      colony ? (
                        <span className="font-mono text-[9px] text-accent-green" title={`Colony Lv.${colony.level}`}>
                          ◈{colony.level}
                        </span>
                      ) : hostile ? (
                        <span className="font-mono text-[9px] text-accent-red" title={`Tier ${outpost.level}`}>
                          ⚔{outpost.level}
                        </span>
                      ) : pacified ? (
                        <span className="font-mono text-[9px] text-accent-cyan">✓</span>
                      ) : undefined
                    }
                    sub={
                      id === homeBodyId
                        ? '⌂'
                        : t('units.distance', { value: formatDistance(getBodyDistance(homeBodyId, id, simTime)) })
                    }
                    subTitle={interstellar && id !== homeBodyId ? t('nav.interstellarTooltip') : undefined}
                    interstellarSub={interstellar && id !== homeBodyId}
                    onClick={() => selectBody(id)}
                  />
                  {id === homeBodyId && (
                    <NavItem
                      label={t('nav.station')}
                      color="#ffb547"
                      indent
                      active={focusKind === 'station'}
                      onClick={focusStation}
                    />
                  )}
                </Fragment>
              );
            })}
          </Fragment>
        );
      })}
      {lockedSystems.length > 0 && (
        <>
          <SectionTitle>{t('nav.groupUncharted')}</SectionTitle>
          {lockedSystems.map((system) => {
            const requirement = getSystemUnlockRequirement(system.tier);
            const astroOk = astroLevel >= requirement.astrocartographyLevel;
            const affordable = canAfford(resources, requirement.cost);
            return (
              <div
                key={system.id}
                className="flex w-full flex-wrap items-center gap-1.5 rounded-md px-2 py-1 text-left"
              >
                <span
                  className="font-mono text-[10px] leading-none opacity-60"
                  style={{ color: STAR_KIND_TONES[system.starKind] }}
                >
                  {STAR_GLYPHS[system.starKind]}
                </span>
                <span className="min-w-0 flex-1 truncate text-xs tracking-wider text-slate-400">
                  {systemName(system.id as StarSystemId)}
                </span>
                <span className="font-mono text-[9px] text-slate-500" title={system.description}>
                  T{system.tier}
                </span>
                {!astroOk ? (
                  <span
                    className="font-mono text-[9px] text-slate-500"
                    title={t('nav.lockedByAstro', { level: requirement.astrocartographyLevel })}
                  >
                    🔒 {t('nav.lockedByAstro', { level: requirement.astrocartographyLevel })}
                  </span>
                ) : (
                  <>
                    <span
                      className="font-mono text-[9px] text-slate-500"
                      title={formatResourceList(requirement.cost)}
                    >
                      {requirement.cost.quantumCores} QC · {requirement.cost.navData} ND
                    </span>
                    <button
                      type="button"
                      disabled={!affordable}
                      title={affordable ? undefined : t('error.insufficientResources')}
                      onClick={() => {
                        const error = unlockSystem(system.id as StarSystemId);
                        if (error) notifyCommandError(error);
                      }}
                      className="ml-auto shrink-0 rounded border border-white/10 bg-black/30 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-slate-300 transition-colors hover:border-white/20 hover:bg-black/50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {t('nav.unlock')}
                    </button>
                  </>
                )}
              </div>
            );
          })}
        </>
      )}
    </Panel>
  );
}
