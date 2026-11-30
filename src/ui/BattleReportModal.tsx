import { SHIP_TYPES, hasAnyResources, type BattleReport, type CombatSideSummary } from '../simulation/index.ts';
import { useGameStore } from '../store/gameStore.ts';
import { useUiStore } from '../store/uiStore.ts';
import { t } from '../i18n/index.ts';
import { bodyName, outcomeName, shipName } from '../i18n/names.ts';
import { formatClock } from '../utils/format.ts';
import { Panel, SectionTitle } from './components/Panel.tsx';
import { CostList } from './components/ResourceIcon.tsx';

function SideTable({ title, summary, accent }: { title: string; summary: CombatSideSummary; accent: string }) {
  const activeTypes = SHIP_TYPES.filter((type) => summary.shipsInitial[type] > 0);
  return (
    <div className="rounded-lg border border-white/8 bg-white/[0.02] p-2.5">
      <div className="mb-1.5 flex items-center justify-between">
        <span className={`text-xs font-semibold uppercase tracking-wider ${accent}`}>{title}</span>
        {summary.shieldInitial > 0 && (
          <span className="font-mono text-[10px] text-accent-cyan">
            {t('battle.fortShield', { value: summary.shieldInitial })}
          </span>
        )}
      </div>
      {activeTypes.length === 0 ? (
        <p className="font-mono text-[11px] text-slate-500">—</p>
      ) : (
        <table className="w-full font-mono text-[11px]">
          <thead>
            <tr className="text-left text-[10px] text-slate-500">
              <th className="pb-1 font-normal">{t('battle.colShip')}</th>
              <th className="pb-1 text-right font-normal">{t('battle.colInitial')}</th>
              <th className="pb-1 text-right font-normal">{t('battle.colLost')}</th>
              <th className="pb-1 text-right font-normal">{t('battle.colSurvived')}</th>
            </tr>
          </thead>
          <tbody>
            {activeTypes.map((type) => (
              <tr key={type} className="border-t border-white/5">
                <td className="py-0.5 font-sans text-slate-200">{shipName(type)}</td>
                <td className="py-0.5 text-right text-slate-300">{summary.shipsInitial[type]}</td>
                <td className="py-0.5 text-right text-accent-red">
                  {summary.shipsLost[type] > 0 ? `−${summary.shipsLost[type]}` : '0'}
                </td>
                <td className="py-0.5 text-right text-accent-green">{summary.shipsSurvived[type]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

/** Modal displaying a detailed round-by-round tactical battle report. */
export function BattleReportModal() {
  const reportId = useUiStore((s) => s.selectedReportId);
  const reports = useGameStore((s) => s.game.battleReports);
  const close = () => useUiStore.getState().openBattleReport(null);

  if (!reportId) return null;
  const report: BattleReport | undefined = reports.find((r) => r.id === reportId);
  if (!report) return null;

  const outcomeTone =
    report.outcome === 'victory'
      ? 'text-accent-green border-accent-green/40 bg-accent-green/10'
      : report.outcome === 'defeat'
        ? 'text-accent-red border-accent-red/40 bg-accent-red/10'
        : 'text-accent-amber border-accent-amber/40 bg-accent-amber/10';

  const subtitle =
    report.kind === 'assault'
      ? t('battle.assault', { body: bodyName(report.bodyId) })
      : t('battle.defense', { body: bodyName(report.bodyId) });

  const playerWasAttacker = report.kind === 'assault';

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onClick={close}
    >
      <div className="w-full max-w-xl" onClick={(e) => e.stopPropagation()}>
        <Panel
          title={`${t('battle.title')} · ${formatClock(report.simTime)}`}
          className="max-h-[75vh]"
          actions={
            <button
              type="button"
              aria-label={t('inspector.close')}
              className="text-slate-400 transition-colors hover:text-accent-cyan"
              onClick={close}
            >
              ✕
            </button>
          }
        >
          <div className="mb-3 flex items-center justify-between gap-3">
            <h3 className="text-sm font-bold tracking-[0.2em] text-slate-100">{subtitle.toUpperCase()}</h3>
            <span className={`rounded-md border px-2.5 py-0.5 text-xs font-bold uppercase tracking-widest ${outcomeTone}`}>
              {outcomeName(report.outcome)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <SideTable title={t('battle.playerSide')} summary={report.player} accent="text-accent-cyan" />
            <SideTable title={t('battle.hostileSide')} summary={report.hostile} accent="text-accent-red" />
          </div>

          <SectionTitle>
            {report.kind === 'defense' && report.outcome === 'defeat' ? t('battle.lootLost') : t('battle.lootGained')}
          </SectionTitle>
          {hasAnyResources(report.loot) ? (
            <CostList cost={report.loot} />
          ) : (
            <p className="text-xs text-slate-500">{t('battle.noLoot')}</p>
          )}

          <SectionTitle>{t('battle.rounds', { count: report.rounds.length })}</SectionTitle>
          <ul className="space-y-1 font-mono text-[11px] text-slate-300">
            {report.rounds.map((r) => {
              const dealt = playerWasAttacker ? r.attackerDamage : r.defenderDamage;
              const oppAbs = playerWasAttacker ? r.defenderShieldAbsorbed : r.attackerShieldAbsorbed;
              const took = playerWasAttacker ? r.defenderDamage : r.attackerDamage;
              const ownAbs = playerWasAttacker ? r.attackerShieldAbsorbed : r.defenderShieldAbsorbed;
              return (
                <li key={r.round} className="rounded bg-white/[0.02] px-2 py-1">
                  {t('battle.roundLine', {
                    round: r.round,
                    atkDmg: dealt,
                    defAbs: oppAbs,
                    defDmg: took,
                    atkAbs: ownAbs,
                  })}
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
