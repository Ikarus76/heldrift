import { create } from 'zustand';
import { HOME_BODY_ID, HOME_SYSTEM_ID, type BodyId, type MissionType, type StarSystemId } from '../simulation/index.ts';

export type CameraFocus =
  | { kind: 'system' }
  | { kind: 'body'; bodyId: BodyId }
  | { kind: 'station' }
  | { kind: 'fleet'; fleetId: string }
  | { kind: 'hostileFleet'; fleetId: string };

export type DockPanel = 'station' | 'shipyard' | 'research' | 'colonies' | 'fleets' | 'intel';
export type ToastTone = 'info' | 'success' | 'error';

export interface Toast {
  id: number;
  tone: ToastTone;
  message: string;
}

const TOAST_LIFETIME_MS = 4500;
const MAX_TOASTS = 4;
let toastCounter = 0;

interface UiStore {
  selectedBodyId: BodyId | null;
  hoveredBodyId: BodyId | null;
  cameraFocus: CameraFocus;
  /** Incremented on every explicit focus request so the camera rig can start a transition. */
  focusVersion: number;
  activePanel: DockPanel | null;
  fleetTarget: BodyId | null;
  preferredMission: MissionType | null;
  selectedReportId: string | null;
  /**
   * Navigator hierarchy state (stage 3A): which star system currently owns the
   * navigator's full body listing. Mirrors the cameraFocus concept, but on the
   * system axis: every unlocked system renders only a head row unless it is
   * focused (or explicitly expanded via its expander toggle).
   */
  focusedSystemId: StarSystemId;
  /** Per-system manual expansion override for parallel multi-system view. */
  collapsedSystems: Partial<Record<StarSystemId, boolean>>;
  toasts: Toast[];
  /** Decent HUD hint: a hyperlane unlock happened since the last dismissal. */
  newSystemNotice: boolean;

  selectBody: (bodyId: BodyId | null) => void;
  focusSystem: () => void;
  focusStation: () => void;
  focusFleet: (fleetId: string) => void;
  focusHostileFleet: (fleetId: string) => void;
  /** Navigator: focus a star system (expands it, collapses the previous focus). */
  focusStarSystem: (systemId: StarSystemId) => void;
  /** Navigator: toggle one system's expander for parallel multi-system view. */
  toggleSystemCollapsed: (systemId: StarSystemId) => void;
  setHoveredBody: (bodyId: BodyId | null) => void;
  setActivePanel: (panel: DockPanel | null) => void;
  togglePanel: (panel: DockPanel) => void;
  setFleetTarget: (bodyId: BodyId | null) => void;
  openFleetDispatch: (bodyId: BodyId, mission?: MissionType) => void;
  openBattleReport: (reportId: string | null) => void;
  pushToast: (tone: ToastTone, message: string) => void;
  dismissToast: (id: number) => void;
  flagNewSystemNotice: () => void;
  dismissNewSystemNotice: () => void;
}

/** Pure view state. Never contains game rules or simulation data. */
export const useUiStore = create<UiStore>()((set, get) => ({
  selectedBodyId: null,
  hoveredBodyId: null,
  cameraFocus: { kind: 'system' },
  focusVersion: 0,
  activePanel: null,
  fleetTarget: null,
  preferredMission: null,
  selectedReportId: null,
  focusedSystemId: HOME_SYSTEM_ID,
  collapsedSystems: {},
  toasts: [],
  newSystemNotice: false,

  selectBody: (bodyId) => {
    if (bodyId === null) {
      set({ selectedBodyId: null });
      return;
    }
    set((s) => ({
      selectedBodyId: bodyId,
      cameraFocus: { kind: 'body', bodyId },
      focusVersion: s.focusVersion + 1,
    }));
  },
  focusSystem: () => set((s) => ({ cameraFocus: { kind: 'system' }, focusVersion: s.focusVersion + 1 })),
  focusStation: () =>
    set((s) => ({
      selectedBodyId: HOME_BODY_ID,
      cameraFocus: { kind: 'station' },
      focusVersion: s.focusVersion + 1,
    })),
  focusFleet: (fleetId) =>
    set((s) => ({ cameraFocus: { kind: 'fleet', fleetId }, focusVersion: s.focusVersion + 1 })),
  focusHostileFleet: (fleetId) =>
    set((s) => ({ cameraFocus: { kind: 'hostileFleet', fleetId }, focusVersion: s.focusVersion + 1 })),
  focusStarSystem: (systemId) =>
    set((s) => ({
      // Expand the newly focused system and collapse the previous focus so the
      // navigator always shows exactly one full body listing by default.
      focusedSystemId: systemId,
      collapsedSystems: { ...s.collapsedSystems, [s.focusedSystemId]: true, [systemId]: false },
    })),
  toggleSystemCollapsed: (systemId) =>
    set((s) => ({ collapsedSystems: { ...s.collapsedSystems, [systemId]: !s.collapsedSystems[systemId] } })),
  setHoveredBody: (bodyId) => set({ hoveredBodyId: bodyId }),
  setActivePanel: (panel) => set({ activePanel: panel }),
  togglePanel: (panel) => set((s) => ({ activePanel: s.activePanel === panel ? null : panel })),
  setFleetTarget: (bodyId) => set({ fleetTarget: bodyId }),
  openFleetDispatch: (bodyId, mission) =>
    set({ fleetTarget: bodyId, preferredMission: mission ?? null, activePanel: 'fleets' }),
  openBattleReport: (reportId) => set({ selectedReportId: reportId }),

  pushToast: (tone, message) => {
    const id = ++toastCounter;
    set((s) => ({ toasts: [...s.toasts, { id, tone, message }].slice(-MAX_TOASTS) }));
    setTimeout(() => get().dismissToast(id), TOAST_LIFETIME_MS);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((toast) => toast.id !== id) })),
  flagNewSystemNotice: () => set({ newSystemNotice: true }),
  dismissNewSystemNotice: () => set({ newSystemNotice: false }),
}));
