import {
  MODULES,
  MODULE_TYPES,
  STATION_SLOT_COUNT,
  countModules,
  getConstructionProgress,
  getModuleBuildBlocker,
  getModuleBuildTime,
  getModuleCost,
  type GameState,
  type ModuleType,
} from '../../simulation/index.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { useUiStore } from '../../store/uiStore.ts';
import { t } from '../../i18n/index.ts';
import { errorMessage, moduleDescription, moduleUnlockHint, moduleName, techName } from '../../i18n/names.ts';
import { formatDuration } from '../../utils/format.ts';
import { HudButton } from '../components/HudButton.tsx';
import { Panel, SectionTitle } from '../components/Panel.tsx';
import { ProgressBar } from '../components/ProgressBar.tsx';
import { CostList } from '../components/ResourceIcon.tsx';
import { describeModuleEffects, notifyCommandError } from '../uiHelpers.ts';
import { techsUnlockedByModule } from '../treeLayout.ts';

/** Station construction menu: queue + one card per module type. */
export function BuildMenu() {
  const game = useGameStore((s) => s.game);
  const usedSlots = game.modules.length + game.constructionQueue.length;

  return (
    <Panel
      title={t('build.title')}
      className="max-h-[40vh]"
      actions={
        <span className="font-mono text-[10px] text-slate-400">
          {t('build.slots', { used: usedSlots, total: STATION_SLOT_COUNT })}
        </span>
      }
    >
      <SectionTitle>{t('build.queue')}</SectionTitle>
      {game.constructionQueue.length === 0 ? (
        <p className="text-xs text-slate-500">{t('build.queueEmpty')}</p>
      ) : (
        <ul className="space-y-2">
          {game.constructionQueue.map((job, index) => {
            const progress = getConstructionProgress(job, game.simTime);
            const remaining = job.startTime === null ? job.duration : job.duration * (1 - progress);
            return (
              <li key={job.id} className="text-xs">
                <div className="mb-1 flex justify-between">
                  <span className={index === 0 ? 'text-accent-cyan' : 'text-slate-400'}>{moduleName(job.moduleType)}</span>
                  <span className="font-mono text-slate-400">
                    {index === 0 ? formatDuration(remaining) : t('build.queued')}
                  </span>
                </div>
                <ProgressBar value={progress} tone={index === 0 ? 'cyan' : 'amber'} />
              </li>
            );
          })}
        </ul>
      )}

      <SectionTitle>{t('build.title')}</SectionTitle>
      <div className="grid grid-cols-2 gap-2">
        {MODULE_TYPES.map((type) => (
          <ModuleCard key={type} game={game} type={type} />
        ))}
      </div>
    </Panel>
  );
}

function ModuleCard({ game, type }: { game: GameState; type: ModuleType }) {
  const buildModule = useGameStore((s) => s.buildModule);
  const count = countModules(game, type);
  const max = MODULES[type].maxCount;
  const blocker = getModuleBuildBlocker(game, type);
  const maxed = count >= max;

  const handleBuild = () => {
    const error = buildModule(type);
    if (error) notifyCommandError(error);
    else useUiStore.getState().focusStation();
  };

  return (
    <div
      className={`flex flex-col gap-1.5 rounded-lg border p-2.5 transition-colors ${
        maxed ? 'border-white/5 opacity-50' : 'border-white/8 bg-white/[0.02] hover:border-accent-cyan/30'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold tracking-wider text-slate-100">{moduleName(type)}</span>
        <span className="font-mono text-[10px] text-slate-500">
          {count}/{max}
        </span>
      </div>
      <p className="text-[11px] leading-snug text-slate-400">{moduleDescription(type)}</p>
      {/*
       * Research-facing unlock info, one line per card: the visible list is
       * derived from TECHS[*].requiredModule (inverse map in treeLayout.ts),
       * the tooltip carries the hand-written i18n unlockHint for nachlesen.
       */}
      <div
        className="font-mono text-[10px] text-slate-500"
        title={moduleUnlockHint(type)}
      >
        {(() => {
          const unlockedTechs = techsUnlockedByModule(type);
          return unlockedTechs.length > 0
            ? t('build.requiredFor', { techs: unlockedTechs.map(techName).join(', ') })
            : t('build.requiredForNone');
        })()}
      </div>
      <ul className="font-mono text-[10px] text-accent-green/80">
        {describeModuleEffects(type).map((line) => (
          <li key={line} className={line.includes('−') ? 'text-accent-amber/80' : ''}>
            {line}
          </li>
        ))}
      </ul>
      {!maxed && (
        <div className="mt-auto flex items-end justify-between gap-2 pt-1">
          <div className="space-y-1">
            <CostList cost={getModuleCost(game, type)} available={game.resources} />
            <div className="font-mono text-[10px] text-slate-500">⏱ {formatDuration(getModuleBuildTime(game, type))}</div>
          </div>
          <HudButton size="sm" disabled={blocker !== null} title={blocker ? errorMessage(blocker) : undefined} onClick={handleBuild}>
            {t('build.button')}
          </HudButton>
        </div>
      )}
    </div>
  );
}
