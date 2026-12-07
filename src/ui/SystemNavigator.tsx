/**
 * Left-hand system navigator (stage 3A hierarchy).
 *
 * SCALING CONTRACT: the DOM only ever contains
 *   - the head row of EVERY unlocked system (symbol + name + body count), and
 *   - the full body listing of the FOCUSED system (plus any system the player
 *     manually expanded via its expander toggle).
 *
 * Locked ("uncharted") systems are additionally gated to the UNCHARTED_WINDOW
 * nearest neighbours, so even with hundreds/thousands of systems fed in later
 * via a data-gen script or the authoritative server (extending
 * data/systems.ts STAR_SYSTEMS + save migration) the listing stays O(window).
 * No virtualisation needed at that scale.
 */

import { Fragment, type ReactNode } from 'react';
import {
  canAfford,
  getBodyDistance,
  getSystemUnlockRequirement,
  HOME_STAR_SYSTEM,
  isOutpostActive,
  listUnlockedSystems,
  STAR_SYSTEMS,
  type StarKind,
  type StarSystem,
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
  /** Hierarchy depth: 0 = flush, 1 = body under its system, 2 = station under its body. */
  depth?: 0 | 1 | 2;
  onClick: () => void;
}

const DEPTH_PADDING: Record<NonNullable<NavItemProps['depth']>, string> = {
  0: '',
  1: 'pl-6',
  2: 'pl-10',
};

function NavItem({
  label,
  badge,
  sub,
  subTitle,
  interstellarSub = false,
  color,
  active,
  depth = 0,
  onClick,
}: NavItemProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors ${
        DEPTH_PADDING[depth]
      } ${active ? 'bg-accent-cyan/10' : 'hover:bg-white/[0.04]'}`}
    >
      <span
        className={`${
          depth > 0 ? 'h-1.5 w-1.5 rotate-45 rounded-[1px]' : 'h-2 w-2 rounded-full'
        } shrink-0`}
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

/**
 * Galactic-distance heuristic (documented O(1) choice): straight-line euclidean
 * distance between galactic chart positions, measured against the HOME system
 * (0,0,0). Independent of orbital motion and cheap enough to recompute per
 * render for arbitrarily many systems.
 */
function galacticDistance(from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }): number {
  return Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
}

/**
 * How many locked systems the uncharted section advertises at once. Everything
 * farther out collapses into a readonly "… and X more systems" counter, keeping
 * the growth lane visible without flooding the panel.
 */
const UNCHARTED_WINDOW = 4;

interface HeadRowProps {
  system: StarSystem;
  bodyCount: number;
  expanded: boolean;
  onFocus: () => void;
  onToggle: () => void;
}

/** Mono uppercase system head row (ROOT of the hierarchy) with expander toggle. */
function SystemHeadRow({ system, bodyCount, expanded, onFocus, onToggle }: HeadRowProps) {
  const tone = STAR_KIND_TONES[system.starKind];
  return (
    <div
      className={`group mt-1 flex w-full cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 transition-colors first:mt-0 hover:bg-white/[0.06] ${
        expanded ? 'bg-white/[0.03]' : ''
      }`}
      onClick={onFocus}
      title={system.description}
    >
      <span
        className="font-mono text-[10px] leading-none"
        style={{ color: tone, textShadow: expanded ? `0 0 8px ${tone}` : undefined }}
      >
        {STAR_GLYPHS[system.starKind]}
      </span>
      <span
        className="truncate font-mono text-[9px] uppercase tracking-[0.22em]"
        style={{ color: expanded ? tone : undefined }}
      >
        <span className={expanded ? '' : 'text-slate-400'}>{systemName(system.id as StarSystemId)}</span>
      </span>
      <span className="shrink-0 font-mono text-[9px] text-slate-500">· {t('nav.bodyCount', { count: bodyCount })}</span>
      <button
        type="button"
        title={expanded ? t('nav.collapse') : t('nav.expand')}
        onClick={(event) => {
          event.stopPropagation();
          onToggle();
        }}
        className="ml-auto shrink-0 rounded px-1 font-mono text-[10px] text-slate-500 transition-colors hover:text-accent-cyan"
      >
        {expanded ? '▾' : '▸'}
      </button>
    </div>
  );
}

/** Left-hand navigator: hierarchical quick focus on every body of the focused system. */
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
  const focusedSystemId = useUiStore((s) => s.focusedSystemId);
  const collapsedSystems = useUiStore((s) => s.collapsedSystems);
  const focusKind = useUiStore((s) => s.cameraFocus.kind);
  const newSystemNotice = useUiStore((s) => s.newSystemNotice);
  const {
    selectBody,
    focusSystem,
    focusStation,
    focusStarSystem,
    toggleSystemCollapsed,
    dismissNewSystemNotice,
  } = useUiStore.getState();

  const unlocked = listUnlockedSystems(game);
  const unlockedIds = new Set(unlocked.map((system) => system.id));
  const lockedSystems = STAR_SYSTEMS.filter((system) => system.tier > 0 && !unlockedIds.has(system.id));

  /*
   * Uncharted shortlist: nearest UNCHARTED_WINDOW systems by galactic distance
   * to the home system (anti-frustration: this is the player's progression
   * lane), displayed tier-ascending first so out-of-reach systems tease at the
   * bottom of the window. Surplus systems collapse into a readonly counter.
   */
  const lockedWithDistance = lockedSystems
    .map((system) => ({ system, distance: galacticDistance(HOME_STAR_SYSTEM.position, system.position) }))
    .sort((a, b) => a.distance - b.distance);
  const unchartedWindow = lockedWithDistance.slice(0, UNCHARTED_WINDOW);
  const hiddenUnchartedCount = Math.max(0, lockedWithDistance.length - UNCHARTED_WINDOW);
  const unchartedDisplay = [...unchartedWindow].sort(
    (a, b) => a.system.tier - b.system.tier || a.distance - b.distance,
  );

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
        /*
         * Hierarchy: head row always, body listing only when expanded. Default
         * expansion follows the focused system; the expander overrides it so
         * several systems can stay open in parallel (multi-view).
         */
        const isFocused = system.id === focusedSystemId;
        const manuallyCollapsed = collapsedSystems[system.id as StarSystemId] === true;
        const manuallyExpanded = collapsedSystems[system.id as StarSystemId] === false;
        const expanded = isFocused ? !manuallyCollapsed : manuallyExpanded;
        return (
          <Fragment key={system.id}>
            <SystemHeadRow
              system={system}
              bodyCount={system.bodyIds.length}
              expanded={expanded}
              onFocus={() => focusStarSystem(system.id as StarSystemId)}
              onToggle={() => toggleSystemCollapsed(system.id as StarSystemId)}
            />
            {expanded &&
              system.bodyIds.map((id) => {
                const colony = colonies[id];
                const outpost = outposts[id];
                const hostile = isOutpostActive(outpost);
                const pacified = outpost && !hostile && !colony;
                const otherSystem = system.id !== HOME_STAR_SYSTEM.id;
                return (
                  <Fragment key={id}>
                    <NavItem
                      label={bodyName(id)}
                      color={BODY_ACCENTS[id]}
                      depth={1}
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
                          : otherSystem
                            ? t('units.distance', {
                                value: formatDistance(getBodyDistance(homeBodyId, id, simTime)),
                              })
                            : undefined
                      }
                      subTitle={otherSystem && id !== homeBodyId ? t('nav.interstellarTooltip') : undefined}
                      interstellarSub={otherSystem && id !== homeBodyId}
                      onClick={() => selectBody(id)}
                    />
                    {id === homeBodyId && (
                      <NavItem
                        label={t('nav.station')}
                        color="#ffb547"
                        depth={2}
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
      {unchartedDisplay.length > 0 && (
        <>
          <SectionTitle>{t('nav.groupUncharted')}</SectionTitle>
          {unchartedDisplay.map(({ system, distance }) => {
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
                <span
                  className="font-mono text-[9px] text-slate-500"
                  title={`${system.description} · ${t('nav.galacticDistance')}: ${formatDistance(distance)}`}
                >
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
          {hiddenUnchartedCount > 0 && (
            <div className="px-2 py-1 font-mono text-[9px] uppercase tracking-wider text-slate-600">
              … {t('nav.moreSystems', { count: hiddenUnchartedCount })}
            </div>
          )}
        </>
      )}
    </Panel>
  );
}
