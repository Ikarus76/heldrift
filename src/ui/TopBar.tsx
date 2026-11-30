import { t } from '../i18n/index.ts';
import { ResourceBar } from './ResourceBar.tsx';
import { TimeControls } from './TimeControls.tsx';

export function TopBar() {
  return (
    <div className="flex items-start justify-between gap-3">
      <header className="glass-panel pointer-events-auto px-4 py-2">
        <div className="hud-label !text-[9px]">{t('hud.subtitle')}</div>
        <h1 className="text-lg font-bold tracking-[0.35em] text-accent-cyan drop-shadow-[0_0_8px_rgb(62_232_255/0.6)]">
          {t('game.title')}
        </h1>
      </header>
      <ResourceBar />
      <TimeControls />
    </div>
  );
}
