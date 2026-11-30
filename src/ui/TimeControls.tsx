import { TIME_SCALES, useGameStore, type SaveStatus } from '../store/gameStore.ts';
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

/** Sim clock, speed controls, save indicator and reset. */
export function TimeControls() {
  const simTime = useGameStore((s) => s.game.simTime);
  const timeScale = useGameStore((s) => s.timeScale);
  const saveStatus = useGameStore((s) => s.saveStatus);
  const setTimeScale = useGameStore((s) => s.setTimeScale);

  const handleReset = async () => {
    if (!window.confirm(t('settings.resetConfirm'))) return;
    await resetGameSession();
    const ui = useUiStore.getState();
    ui.selectBody(null);
    ui.setActivePanel(null);
    ui.focusSystem();
  };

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
      <span className="flex items-center gap-1.5" title={t(`save.${saveStatus}` as const)}>
        <span className={`h-2 w-2 rounded-full ${SAVE_DOT[saveStatus]}`} />
      </span>
      <HudButton size="sm" variant="ghost" onClick={() => void handleReset()}>
        {t('settings.reset')}
      </HudButton>
    </div>
  );
}
