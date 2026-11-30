import { useEffect } from 'react';
import { GameCanvas } from './scene/GameCanvas.tsx';
import { Hud } from './ui/Hud.tsx';
import { startGameSession } from './store/gameSession.ts';
import { useUiStore } from './store/uiStore.ts';
import { t } from './i18n/index.ts';
import { formatDuration } from './utils/format.ts';

const MIN_OFFLINE_NOTICE_SECONDS = 30;

/**
 * Root component: the 3D scene fills the viewport, the HUD is layered on top.
 * Both read from the stores but never talk to each other directly.
 */
export default function App() {
  useEffect(() => {
    void startGameSession().then(({ source, offlineSeconds }) => {
      const ui = useUiStore.getState();
      if (source === 'new') ui.pushToast('info', t('toast.newGame'));
      else if (offlineSeconds >= MIN_OFFLINE_NOTICE_SECONDS)
        ui.pushToast('info', t('toast.welcomeBack', { time: formatDuration(offlineSeconds) }));
    });
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden bg-space-950">
      <GameCanvas />
      <Hud />
    </div>
  );
}
