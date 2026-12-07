import {
  TECHS,
  getResearchBlocker,
  getResearchProgress,
  getTechCost,
  getTechDuration,
  type GameState,
  type TechId,
} from '../../simulation/index.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { t } from '../../i18n/index.ts';
import { errorMessage, moduleName, techDescription, techEffect, techName } from '../../i18n/names.ts';
import { formatDuration } from '../../utils/format.ts';
import { HudButton } from '../components/HudButton.tsx';
import { Panel, SectionTitle } from '../components/Panel.tsx';
import { ProgressBar } from '../components/ProgressBar.tsx';
import { CostList } from '../components/ResourceIcon.tsx';
import { notifyCommandError } from '../uiHelpers.ts';
import { TECH_LAYERS, type TechLayer } from '../treeLayout.ts';

/** Research tree panel: active research progress + technologies grouped into three dependency layers. */
export function ResearchPanel() {
  const game = useGameStore((s) => s.game);
  const cancelResearch = useGameStore((s) => s.cancelResearch);
  const labs = game.modules.filter((m) => m.type === 'quantumLab').length;
  const speedFactor = (1 + labs * 0.2).toFixed(1);
  const activeJob = game.researchQueue;

  const handleCancel = () => {
    const error = cancelResearch();
    if (error) notifyCommandError(error);
  };

  return (
    <Panel
      title={t('research.title')}
      className="max-h-[40vh]"
      actions={
        <span className="font-mono text-[10px] text-slate-400">
          {t('research.labSpeed', { value: speedFactor })}
        </span>
      }
    >
      <SectionTitle>{t('research.active')}</SectionTitle>
      {!activeJob ? (
        <p className="text-xs text-slate-500">{t('research.idle')}</p>
      ) : (
        <div className="space-y-1.5 rounded-md border border-accent-cyan/25 bg-accent-cyan/[0.04] p-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-accent-cyan">
              {techName(activeJob.techId)} · Lv.{activeJob.targetLevel}
            </span>
            <span className="flex items-center gap-2">
              <span className="font-mono text-slate-300">
                {formatDuration(activeJob.duration * (1 - getResearchProgress(activeJob, game.simTime)))}
              </span>
              <HudButton size="sm" variant="ghost" onClick={handleCancel}>
                {t('research.cancel')}
              </HudButton>
            </span>
          </div>
          <ProgressBar value={getResearchProgress(activeJob, game.simTime)} tone="cyan" />
        </div>
      )}

      <SectionTitle>{t('research.title')}</SectionTitle>
      {/*
       * Layered tree: every tier renders as its own band; a subtle elbow
       * connector (vertical stub + fading rail, pure CSS borders) links each
       * band to the one above, mirroring the prerequisiteTech edges that the
       * cards themselves spell out ("↳ …"). No graph library involved.
       */}
      {TECH_LAYERS.map((layer, index) => (
        <div key={layer.id}>
          {index > 0 && <LayerConnector />}
          <div className="mb-1.5 flex items-center gap-1.5">
            <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-slate-500">
              {t(layer.labelKey)}
            </span>
            <span className="h-px flex-1 bg-white/8" />
            <LayerOrdinal ordinal={index + 1} />
          </div>
          <div className="mb-2 grid grid-cols-2 gap-2">
            {layer.techIds.map((id) => (
              <TechCard key={id} game={game} techId={id} layer={layer} layerOrdinal={index + 1} />
            ))}
          </div>
        </div>
      ))}
    </Panel>
  );
}

/** Roman-styled tier marker at the right end of each layer heading. */
function LayerOrdinal({ ordinal }: { ordinal: number }) {
  return (
    <span
      className="rounded border border-white/10 bg-black/30 px-1.5 py-px font-mono text-[9px] leading-tight text-slate-400"
      title={t('research.layerHint', { layer: ordinal })}
    >
      T{ordinal}
    </span>
  );
}

/** Vertical stub + horizontal rail drawn with borders — connects two layer bands. */
function LayerConnector() {
  return (
    <div aria-hidden className="-my-1 ml-3 mr-6 flex h-3 items-start">
      <span className="h-3 w-px border-l border-dashed border-white/20" />
      <span className="h-px flex-1 border-t border-dashed border-white/20" />
    </div>
  );
}

/** Layer meta passed to cards so prerequisite chips can name their downstream tier. */
interface TechCardProps {
  game: GameState;
  techId: TechId;
  layer: TechLayer;
  /** 1-based ordinal of the layer, for tooltips only. */
  layerOrdinal: number;
}

function TechCard({ game, techId, layer, layerOrdinal }: TechCardProps) {
  const startResearch = useGameStore((s) => s.startResearch);
  const definition = TECHS[techId];
  const level = game.research[techId];
  const maxed = level >= definition.maxLevel;
  const blocker = getResearchBlocker(game, techId);

  const missingModule =
    definition.requiredModule && !game.modules.some((m) => m.type === definition.requiredModule)
      ? definition.requiredModule
      : null;
  const missingTech =
    definition.prerequisiteTech && game.research[definition.prerequisiteTech.techId] < definition.prerequisiteTech.level
      ? definition.prerequisiteTech
      : null;

  const handleStart = () => {
    const error = startResearch(techId);
    if (error) notifyCommandError(error);
  };

  return (
    <div
      className={`flex flex-col gap-1.5 rounded-lg border p-2.5 transition-colors ${
        maxed
          ? 'border-accent-green/25 bg-accent-green/[0.03]'
          : 'border-white/8 bg-white/[0.02] hover:border-accent-cyan/30'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold tracking-wider text-slate-100">{techName(techId)}</span>
        <span className="font-mono text-[10px] text-accent-cyan">
          Lv.{level}/{definition.maxLevel}
        </span>
      </div>
      <p className="text-[11px] leading-snug text-slate-400">{techDescription(techId)}</p>
      <div className="font-mono text-[10px] text-accent-green/85">{techEffect(techId)}</div>

      {/*
       * Prerequisite chain across cards: whenever the tech HAS a prerequisite
       * the chain is spelled out — amber + lock while missing, muted green
       * "chain unlocked" once satisfied, so progression lanes stay readable.
       */}
      {definition.prerequisiteTech && (
        <div className="font-mono text-[10px]">
          {missingTech ? (
            <span className="text-accent-amber">
              🔒 {t('research.requiresTech', { tech: techName(missingTech.techId), level: missingTech.level })}
            </span>
          ) : (
            <span className="text-accent-green/60">
              ↳{' '}
              {t('research.chainMet', {
                tech: techName(definition.prerequisiteTech.techId),
                level: definition.prerequisiteTech.level,
              })}
            </span>
          )}
          <span className="ml-1 text-slate-600" title={t('research.layerHint', { layer: layerOrdinal })}>
            → {t(layer.labelKey)}
          </span>
        </div>
      )}
      {missingModule && (
        <div className="font-mono text-[10px] text-accent-amber">
          🔒 {t('research.requiresModule', { module: moduleName(missingModule) })}
        </div>
      )}

      {!maxed ? (
        <div className="mt-auto flex items-end justify-between gap-2 pt-1">
          <div className="space-y-1">
            <CostList cost={getTechCost(game.research, techId)} available={game.resources} />
            <div className="font-mono text-[10px] text-slate-500">⏱ {formatDuration(getTechDuration(game, techId))}</div>
          </div>
          <HudButton
            size="sm"
            disabled={blocker !== null}
            title={blocker ? errorMessage(blocker) : undefined}
            onClick={handleStart}
          >
            {t('research.button')}
          </HudButton>
        </div>
      ) : (
        <div className="mt-auto pt-1 font-mono text-[10px] uppercase tracking-wider text-accent-green">
          ✓ {t('research.maxed')}
        </div>
      )}
    </div>
  );
}
