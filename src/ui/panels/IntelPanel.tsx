import { useState } from 'react';
import { isReportStale } from '../../simulation/index.ts';
import type { IntelCertainty, IntelFact, IntelReport, SpyGrade } from '../../simulation/index.ts';
import type { TranslationKey } from '../../i18n/index.ts';
import { t } from '../../i18n/index.ts';
import { bodyName } from '../../i18n/names.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { formatDuration } from '../../utils/format.ts';
import { Panel } from '../components/Panel.tsx';

/*
 * INTEL dossier panel (Etappe 6B). Renders GameState.reports antichronologi-
 * cally (the sim unshifts, so array order IS newest-first). Every row expands
 * into its per-fact dossier; each fact carries a certainty bar derived from
 * the report's powerScore (see certaintyForScore in fleets.ts: low ≤33 /
 * medium ≤66 / high). Grade color coding: contact = red (thin intelligence),
 * defenses = amber, resources = green (deep scan).
 */

const GRADE_COLOR: Record<SpyGrade, string> = {
  contact: 'text-accent-red',
  defenses: 'text-accent-amber',
  resources: 'text-accent-green',
};

const CERTAINTY_WIDTH: Record<IntelCertainty, string> = {
  low: 'w-1/3',
  medium: 'w-2/3',
  high: 'w-full',
};

const CERTAINTY_COLOR: Record<IntelCertainty, string> = {
  low: 'bg-accent-red/70',
  medium: 'bg-accent-amber/80',
  high: 'bg-accent-green/80',
};

function gradeColor(report: IntelReport): string {
  if (report.mission === 'survey') return 'text-accent-cyan';
  return report.payload.mission === 'spy' ? GRADE_COLOR[report.payload.grade] : 'text-slate-300';
}

function gradeLabel(report: IntelReport): string {
  return report.payload.mission === 'spy' ? t(`intel.grade.${report.payload.grade}` as TranslationKey) : t('intel.scan');
}

function factLabel(fact: IntelFact): string {
  // Every fact kind the sim emits has an explicit key; unknown kinds degrade
  // to the raw kind token instead of leaking a translation key.
  const label = t(`intel.fact.${fact.kind}` as TranslationKey, { value: fact.value });
  return label.startsWith('intel.fact.') ? fact.kind : label;
}

function FactRow({ fact }: { fact: IntelFact }) {
  return (
    <div className="flex items-center gap-2 py-0.5 text-[11px]">
      <span className="w-36 shrink-0 truncate text-slate-400">{factLabel(fact)}</span>
      <span className="font-mono text-slate-200">{fact.value}</span>
      <span className="ml-auto h-1 w-14 shrink-0 rounded-full bg-white/5"
        title={t(`intel.certainty.${fact.certainty}` as TranslationKey)}
      >
        <span
          className={`block h-full rounded-full ${CERTAINTY_WIDTH[fact.certainty]} ${CERTAINTY_COLOR[fact.certainty]}`}
        />
      </span>
    </div>
  );
}

function ReportRow({ report, simTime }: { report: IntelReport; simTime: number }) {
  const [expanded, setExpanded] = useState(false);
  const icon = report.mission === 'spy' ? '🔎' : '📡';
  const tag = report.mission === 'spy' ? t('intel.spyTag') : t('intel.scanTag');
  // Balance hook (Etappe 6C): past REPORT_STALE_SECS the snapshot decays —
  // outposts regroup and depots drift. Advisory marker only.
  const stale = isReportStale(report, simTime);

  return (
    <li className={`rounded-md border bg-white/[0.02] px-2.5 py-2 text-xs ${stale ? 'border-accent-amber/25' : 'border-white/5'}`}>
      <button type="button" className="block w-full text-left" onClick={() => setExpanded((prev) => !prev)}>
        <div className="flex items-center justify-between gap-2">
          <span className="truncate">
            <span aria-hidden>{icon}</span>{' '}
            <span className={stale ? 'text-slate-400' : 'text-slate-300'}>
              {tag} · {bodyName(report.bodyId)}
            </span>
            {stale && <span className="ml-1.5 text-accent-amber/80" title={t('intel.stale')}>◌</span>}
          </span>
          <span className={`shrink-0 font-mono ${gradeColor(report)}`}>
            {t('intel.score', { score: report.powerScore })}
          </span>
        </div>
        <div className="mt-0.5 flex items-center justify-between gap-2 font-mono text-[10px] text-slate-500">
          <span>{gradeLabel(report)}</span>
          <span>
            {t('intel.age', { time: formatDuration(simTime - report.createdAt) })}
            {stale ? ` · ${t('intel.stale')}` : ''}
          </span>
        </div>
      </button>
      {expanded && (
        <div className="mt-1.5 border-t border-white/5 pt-1.5">
          {report.payload.facts.length === 0 ? (
            <p className="text-[11px] text-slate-500">{t('intel.noFacts')}</p>
          ) : (
            report.payload.facts.map((fact, index) => <FactRow key={`${fact.kind}-${index}`} fact={fact} />)
          )}
        </div>
      )}
    </li>
  );
}

/** Intel dossier: graded spy debriefings & survey scan snippets, newest first. */
export function IntelPanel() {
  const game = useGameStore((s) => s.game);

  return (
    <Panel
      title={t('dock.intel')}
      className="max-h-[38vh]"
      actions={
        <span className="font-mono text-[10px] text-slate-400">
          {t('intel.count', { count: game.reports.length })}
        </span>
      }
    >
      {game.reports.length === 0 ? (
        <p className="text-xs text-slate-500">{t('intel.empty')}</p>
      ) : (
        <ul className="space-y-1.5">
          {game.reports.map((report) => (
            <ReportRow key={report.id} report={report} simTime={game.simTime} />
          ))}
        </ul>
      )}
    </Panel>
  );
}
