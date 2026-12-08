import { SANDBOX_BOOST_STEPS, TIME_SCALES, useGameStore, type SaveStatus } from '../store/gameStore.ts';
import { resetGameSession } from '../store/gameSession.ts';
import { useUiStore } from '../store/uiStore.ts';
import { t } from '../i18n/index.ts';
import { formatClock } from '../utils/format.ts';
import { HudButton } from './components/HudButton.tsx';

const SAVE_DOT: Record<SaveStatus, string> = {
  idle: 'bg-slate-500',
  saving: 'bg-accent-amber animate-pulse',
  remote: 'bg-accent-green',
  local: 'bg-accent-amber',
  error: 'bg-accent-red',
};

/** Sim clock, speed controls, sandbox boost toggle, save indicator and reset. */
export function TimeControls() {
  const simTime = useGameStore((s) => s.game.simTime);
  const timeScale = useGameStore((s) => s.timeScale);
  const sandboxMultiplier = useGameStore((s) => s.game.sandbox?.multiplier ?? 1);
  const saveStatus = useGameStore((s) => s.saveStatus);
  const setTimeScale = useGameStore((s) => s.setTimeScale);
  const setSandboxMultiplier = useGameStore((s) => s.setSandboxMultiplier);

  const handleReset = async () => {
    if (!window.confirm(t('settings.resetConfirm'))) return;
    await resetGameSession();
    const ui = useUiStore.getState();
    ui.selectBody(null);
    ui.setActivePanel(null);
    ui.focusSystem();
  };

  // Cycle through SANDBOX_BOOST_STEPS (1→3→10→1); first activation lands on 3×.
  const handleSandboxCycle = () => {
    const index = (SANDBOX_BOOST_STEPS as readonly number[]).indexOf(sandboxMultiplier);
    const next = SANDBOX_BOOST_STEPS[(index + 1) % SANDBOX_BOOST_STEPS.length] ?? 1;
    setSandboxMultiplier(next);
  };

  const sandboxActive = sandboxMultiplier !== 1;

  return (
    <div className="glass-panel pointer-events-auto flex items-center gap-3 px-3 py-2">
      <div className="whitespace-nowrap font-mono text-sm tracking-wider text-accent-cyan">{t('time.clock', { time: formatClock(simTime) })}</div>
      <div className="flex gap-1">
        {TIME_SCALES.map((scale) => (
          <HudButton
            key={scale}
            size="sm"
            variant="ghost"
            active={scale === timeScale}
            title={scale === 0 ? t('time.pause') : t('time.speed', { value: scale })}
            onClick={() => setTimeScale(scale)}
          >
            {scale === 0 ? '❚❚' : `${scale}×`}
          </HudButton>
        ))}
      </div>
      {/* Sandbox boost (developer/balancing mode): amber-highlighted while ≠ 1×. */}
      <HudButton
        size="sm"
        variant="ghost"
        active={sandboxActive}
        className={sandboxActive ? '!border-accent-amber/60 !bg-accent-amber/15 !text-accent-amber' : undefined}
        title={t('time.sandboxTooltip')}
        onClick={handleSandboxCycle}
      >
        <span aria-hidden>🧪</span>
        <span className="font-mono lowercase tracking-normal">{sandboxMultiplier}×</span>
      </HudButton>
      <span className="flex items-center gap-1.5" title={t(`save.${saveStatus}` as const)}>
        <span className={`h-2 w-2 rounded-full ${SAVE_DOT[saveStatus]}`} />
      </span>
      <HudButton size="sm" variant="ghost" onClick={() => void handleReset()}>
        {t('settings.reset')}
      </HudButton>
    </div>
  );
}
