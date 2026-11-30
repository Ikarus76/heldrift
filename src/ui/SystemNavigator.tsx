import { Fragment, type ReactNode } from 'react';
import { BODY_IDS, getBodyDistance } from '../simulation/index.ts';
import { useGameStore } from '../store/gameStore.ts';
import { useUiStore } from '../store/uiStore.ts';
import { t } from '../i18n/index.ts';
import { bodyName } from '../i18n/names.ts';
import { BODY_ACCENTS } from '../theme.ts';
import { formatDistance } from '../utils/format.ts';
import { Panel } from './components/Panel.tsx';

interface NavItemProps {
  label: string;
  sub?: ReactNode;
  color: string;
  active: boolean;
  indent?: boolean;
  onClick: () => void;
}

function NavItem({ label, sub, color, active, indent = false, onClick }: NavItemProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left transition-colors ${
        indent ? 'pl-6' : ''
      } ${active ? 'bg-accent-cyan/10' : 'hover:bg-white/[0.04]'}`}
    >
      <span
        className={`${indent ? 'h-1.5 w-1.5 rotate-45 rounded-[1px]' : 'h-2 w-2 rounded-full'} shrink-0`}
        style={{ background: color, boxShadow: active ? `0 0 8px ${color}` : undefined }}
      />
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-xs tracking-wider ${active ? 'text-accent-cyan' : 'text-slate-200'}`}>
          {label}
        </span>
      </span>
      {sub && <span className="font-mono text-[10px] text-slate-500 group-hover:text-slate-400">{sub}</span>}
    </button>
  );
}

/** Left-hand navigator: quick camera focus on every body, the station and the overview. */
export function SystemNavigator() {
  const simTime = useGameStore((s) => s.game.simTime);
  const homeBodyId = useGameStore((s) => s.game.homeBodyId);
  const selectedBodyId = useUiStore((s) => s.selectedBodyId);
  const focusKind = useUiStore((s) => s.cameraFocus.kind);
  const { selectBody, focusSystem, focusStation } = useUiStore.getState();

  return (
    <Panel title={t('nav.title')} className="w-60" bodyClassName="!px-2 !py-2">
      <NavItem label={t('nav.overview')} color="#ffd08a" active={focusKind === 'system'} onClick={focusSystem} />
      {BODY_IDS.map((id) => (
        <Fragment key={id}>
          <NavItem
            label={bodyName(id)}
            color={BODY_ACCENTS[id]}
            active={focusKind === 'body' && selectedBodyId === id}
            sub={id === homeBodyId ? '⌂' : t('units.distance', { value: formatDistance(getBodyDistance(homeBodyId, id, simTime)) })}
            onClick={() => selectBody(id)}
          />
          {id === homeBodyId && (
            <NavItem label={t('nav.station')} color="#ffb547" indent active={focusKind === 'station'} onClick={focusStation} />
          )}
        </Fragment>
      ))}
    </Panel>
  );
}
