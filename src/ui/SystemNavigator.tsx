import { Fragment, type ReactNode } from 'react';
import { BODY_IDS, getBodyDistance, isOutpostActive } from '../simulation/index.ts';
import { useGameStore } from '../store/gameStore.ts';
import { useUiStore } from '../store/uiStore.ts';
import { t } from '../i18n/index.ts';
import { bodyName } from '../i18n/names.ts';
import { BODY_ACCENTS } from '../theme.ts';
import { formatDistance } from '../utils/format.ts';
import { Panel } from './components/Panel.tsx';

interface NavItemProps {
  label: string;
  badge?: ReactNode;
  sub?: ReactNode;
  color: string;
  active: boolean;
  indent?: boolean;
  onClick: () => void;
}

function NavItem({ label, badge, sub, color, active, indent = false, onClick }: NavItemProps) {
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
      {sub && <span className="font-mono text-[10px] text-slate-500 group-hover:text-slate-400">{sub}</span>}
    </button>
  );
}

/** Left-hand navigator: quick camera focus on every body, the station and the overview. */
export function SystemNavigator() {
  const simTime = useGameStore((s) => s.game.simTime);
  const homeBodyId = useGameStore((s) => s.game.homeBodyId);
  const colonies = useGameStore((s) => s.game.colonies);
  const outposts = useGameStore((s) => s.game.outposts);
  const selectedBodyId = useUiStore((s) => s.selectedBodyId);
  const focusKind = useUiStore((s) => s.cameraFocus.kind);
  const newSystemNotice = useUiStore((s) => s.newSystemNotice);
  const { selectBody, focusSystem, focusStation, dismissNewSystemNotice } = useUiStore.getState();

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
      {BODY_IDS.map((id) => {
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
    </Panel>
  );
}
