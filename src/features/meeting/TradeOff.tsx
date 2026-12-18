import { useMemo } from 'react'
import { forecastDrift, getDifficulty, projectSeries, type PolicyPackage, type RunSession } from '../../simulation/index.ts'

/**
 * What this move buys and costs, in figures, bending live under the dial
 * (BRIEF, PHASE 2bis, points 5 and 6).
 *
 * > « une réaction IMMÉDIATE et visible à chaque décision : […] la projection
 * > qui se plie tout de suite » — « je dois sentir l'arbitrage : monter fort
 * > fait baisser l'inflation plus vite mais coûte des emplois »
 *
 * Inflation and unemployment four meetings out, on this move against
 * holding, from `projectSeries` — the engine run twice from copies, events
 * off, so the difference is the move alone. Figures only where the
 * difficulty is omniscient (easy and medium): printing a projection reads
 * the true economy, which is exactly what those rungs show and what hard
 * withholds. Hard keeps the words (`consequence.ts`).
 */

// Eight, not four (QUESTIONS #52): a rate peaks quarters after it is made, and
// at four meetings (half a year) +100 bp read as −0.1 — a tester saw "+350 bp: −0.3" and
// concluded the rate did nothing. At eight it is −0.3 per 100 bp.
const HORIZON = 8

export function projectsInFigures(session: RunSession): boolean {
  return getDifficulty(session.state.config.difficulty).observationNoiseScale === 0
}

export function TradeOff({ session, move }: { readonly session: RunSession; readonly move: number }) {
  const series = useMemo(() => {
    const pkg: PolicyPackage = {
      actions: move === 0 ? [] : [{ instrument: 'policy_rate', magnitude: move }],
      communication: null,
    }
    return projectSeries(session.state, pkg, ['core_inflation', 'unemployment'], HORIZON)
  }, [session, move])
  if (series === null) return null

  return (
    <div data-tradeoff="" className="px-2 py-1.5">
      <p className="font-mono text-2xs uppercase tracking-[0.16em] text-ink-faint">
        {/* In words: "8" was a figure on a phone screen capped at 13. */}
        A year out{move === 0 ? '' : ', against holding'}
      </p>
      <ul className="mt-1 space-y-1">
        {series.map((entry) => {
          const delta = entry.withPackage - entry.holding
          const shown = Math.abs(delta) >= 0.05
          // Lower is better for both readings here, so a fall is good news.
          const tone = !shown ? 'text-ink-faint' : delta < 0 ? 'text-good' : 'text-bad'
          const name = entry.seriesId === 'core_inflation' ? 'Inflation without energy' : 'Unemployment'
          return (
            <li key={entry.seriesId} className="flex items-baseline justify-between gap-2 font-mono text-xs">
              <span className="text-ink-soft">{name}</span>
              <span className="tabular-nums text-ink">
                {/* The events' mean drift, as on the cockpit's lanes (QUESTIONS #70). */}
                {(entry.withPackage + forecastDrift(session.state.config.difficulty, entry.seriesId === 'core_inflation' ? 'core' : 'jobs', HORIZON, session.state.config.scenario !== null)).toFixed(1)} %
                {move !== 0 && (
                  <span className={`ml-1.5 ${tone}`}>
                    {shown ? `${delta > 0 ? '+' : '−'}${Math.abs(delta).toFixed(1)}` : 'same'}
                  </span>
                )}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
