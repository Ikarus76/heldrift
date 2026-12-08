import { useEffect } from 'react';
import { useGameStore } from '../store/gameStore.ts';
import { useUiStore } from '../store/uiStore.ts';
import { eventTone, formatEvent } from './eventText.ts';

const MAX_TOASTS_PER_TICK = 3;

/** Global keyboard shortcuts for the HUD. */
export function useHotkeys(): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const ui = useUiStore.getState();
      switch (event.key.toLowerCase()) {
        case 'escape':
          if (ui.selectedReportId) {
            ui.openBattleReport(null);
            break;
          }
          ui.selectBody(null);
          ui.setActivePanel(null);
          ui.focusSystem();
          break;
        case 'b':
          ui.togglePanel('station');
          break;
        case 'y':
          ui.togglePanel('shipyard');
          break;
        case 'r':
          ui.togglePanel('research');
          break;
        case 'c':
          ui.togglePanel('colonies');
          break;
        case 'f':
          ui.togglePanel('fleets');
          break;
        case 'i':
          ui.togglePanel('intel');
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}

/** Turns new simulation events into toasts (ignores events loaded from a save). */
export function useEventToasts(): void {
  useEffect(() => {
    let lastSeenId: string | null = useGameStore.getState().game.events[0]?.id ?? null;

    return useGameStore.subscribe((state, previous) => {
      if (state.status !== 'ready') return;
      const isNewSession = previous.status !== 'ready' || state.game.createdAt !== previous.game.createdAt;
      if (isNewSession) {
        lastSeenId = state.game.events[0]?.id ?? null;
        return;
      }
      if (state.game.events === previous.game.events) return;

      const fresh = [];
      for (const event of state.game.events) {
        if (event.id === lastSeenId) break;
        fresh.push(event);
      }
      lastSeenId = state.game.events[0]?.id ?? lastSeenId;

      const ui = useUiStore.getState();
      for (const event of fresh.slice(0, MAX_TOASTS_PER_TICK).reverse()) {
        ui.pushToast(eventTone(event), formatEvent(event));
        if (event.type === 'systemUnlocked') ui.flagNewSystemNotice();
      }
    });
  }, []);
}
