import { useEffect, useRef } from 'react';
import type { TranslationKey } from '../i18n/index.ts';
import { t } from '../i18n/index.ts';
import { useGameStore } from '../store/gameStore.ts';
import { useUiStore, type DockPanel } from '../store/uiStore.ts';
import { BuildMenu } from './panels/BuildMenu.tsx';
import { ColoniesPanel } from './panels/ColoniesPanel.tsx';
import { FleetMenu } from './panels/FleetMenu.tsx';
import { IntelPanel } from './panels/IntelPanel.tsx';
import { ResearchPanel } from './panels/ResearchPanel.tsx';
import { ShipyardPanel } from './panels/ShipyardPanel.tsx';

const TABS: { id: DockPanel; label: TranslationKey; hotkey: string }[] = [
  { id: 'station', label: 'dock.station', hotkey: 'B' },
  { id: 'shipyard', label: 'dock.shipyard', hotkey: 'Y' },
  { id: 'research', label: 'dock.research', hotkey: 'R' },
  { id: 'colonies', label: 'dock.colonies', hotkey: 'C' },
  { id: 'fleets', label: 'dock.fleets', hotkey: 'F' },
  { id: 'intel', label: 'dock.intel', hotkey: 'I' },
];

/** Bottom command dock: tab bar plus the active management panel. */
export function CommandDock() {
  const activePanel = useUiStore((s) => s.activePanel);
  const setActivePanel = useUiStore((s) => s.setActivePanel);
  const dockRef = useRef<HTMLDivElement>(null);

  // Click anywhere outside the dock (e.g. the 3D scene or side panels)
  // closes the open management panel.
  useEffect(() => {
    if (!activePanel) return;
    const onPointerDown = (event: PointerEvent) => {
      if (dockRef.current && !dockRef.current.contains(event.target as Node)) {
        setActivePanel(null);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [activePanel, setActivePanel]);

  const togglePanel = useUiStore((s) => s.togglePanel);
  const badges: Record<DockPanel, number> = {
    station: useGameStore((s) => s.game.constructionQueue.length),
    shipyard: useGameStore((s) => s.game.shipyardQueue.length),
    research: useGameStore((s) => (s.game.researchQueue ? 1 : 0)),
    colonies: useGameStore((s) => Object.keys(s.game.colonies).length),
    fleets: useGameStore((s) => s.game.fleets.length),
    intel: useGameStore((s) => s.game.reports.length),
  };

  return (
    <div ref={dockRef} className="pointer-events-none flex w-full max-w-[820px] flex-col gap-2 justify-self-center">
      {activePanel === 'station' && <BuildMenu />}
      {activePanel === 'shipyard' && <ShipyardPanel />}
      {activePanel === 'research' && <ResearchPanel />}
      {activePanel === 'colonies' && <ColoniesPanel />}
      {activePanel === 'fleets' && <FleetMenu />}
      {activePanel === 'intel' && <IntelPanel />}

      <nav className="glass-panel pointer-events-auto flex gap-1 self-center p-1">
        {TABS.map((tab) => {
          const active = activePanel === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => togglePanel(tab.id)}
              className={`relative flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] outline-none transition-colors focus-visible:ring-1 focus-visible:ring-accent-cyan/50 ${
                active ? 'bg-accent-cyan/15 text-accent-cyan' : 'text-slate-300 hover:bg-white/5 hover:text-accent-cyan'
              }`}
            >
              {t(tab.label)}
              <kbd className="hud-kbd">{tab.hotkey}</kbd>
              {badges[tab.id] > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-amber px-1 font-mono text-[9px] text-space-950">
                  {badges[tab.id]}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
