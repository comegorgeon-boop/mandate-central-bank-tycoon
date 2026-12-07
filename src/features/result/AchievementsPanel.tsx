import { useEffect, useMemo, useState } from 'react'
import { theScore, type RunSession, type ScoreBreakdown } from '../../simulation/index.ts'
import { ACHIEVEMENTS, earnedBy } from '../records/achievements.ts'
import {
  readAchievements,
  recordAchievements,
  scenariosCompleted,
} from '../records/storage.ts'

/**
 * What this mandate was remembered for.
 *
 * Shown on the result screen, below the written account, and deliberately
 * small: a row of what this run earned, with the ones it earned *for the first
 * time* marked. A grid of grey locked boxes listing everything not yet done
 * would turn the end of a mandate into a checklist, which is the opposite of
 * what the report is for.
 *
 * The full list, earned and not, lives on the records page.
 *
 * ## Why `beatTheStandard` is computed here
 *
 * Because this is where the historical comparison already exists. The provider
 * records achievements when the mandate ends, before any replay has been run,
 * so it passes `false` for that one; this panel knows the answer and records
 * the difference. A player who only ever sees the result screen — which is
 * everybody, since it is where the game sends them — gets it either way.
 */
export function AchievementsPanel({
  session,
  score,
  beatTheStandard,
}: {
  readonly session: RunSession
  readonly score: ScoreBreakdown
  /** Whether this mandate scored above the path history took. */
  readonly beatTheStandard: boolean
}) {
  // What this device knew before this mandate was scored, snapshotted once.
  // A lazy initialiser rather than a read inside the memo: the memo also
  // writes, and a read that re-ran after its own write would find everything
  // already earned and mark nothing as new.
  const [before] = useState(readAchievements)

  const earned = useMemo(
    () =>
      earnedBy({
        state: session.state,
        decisions: session.decisions,
        score,
        banked: theScore(session.state).total,
        outcome: session.outcome.triggered ?? 'mandate_completed',
        beatTheStandard,
        scenariosCompleted: scenariosCompleted(),
      }),
    [session, score, beatTheStandard],
  )

  // The write is an effect, not part of the memo. Memoised values are
  // recomputed whenever React feels like it — twice per render under
  // StrictMode — and a store that is written from inside one is a store
  // written an unpredictable number of times.
  useEffect(() => {
    recordAchievements(earned)
  }, [earned])

  const fresh = new Set(earned.filter((id) => before[id] === undefined))

  if (earned.length === 0) return null

  // The lid's state, in words (phone figure cap): what is new leads.
  const shown = ACHIEVEMENTS.filter((achievement) => earned.includes(achievement.id))
  const state = fresh.size > 0 ? `${countWord(fresh.size)} new` : `${countWord(shown.length)} earned`

  return (
    <details data-fold="earned" className="ck-fold" aria-labelledby="earned-heading">
      <summary>
        <h2 id="earned-heading" className="ck-fold-title">
          What this one is remembered for
        </h2>
        <span className="ck-fold-state">{state}</span>
      </summary>
      <ul className="ck-fold-body space-y-2">
        {shown.map((achievement) => (
          <li key={achievement.id} className="border-t border-edge pt-2 text-sm first:border-t-0 first:pt-0">
            <span className="font-semibold text-ink">{achievement.name}</span>
            {fresh.has(achievement.id) && <span className="ml-2 text-xs font-bold text-good">first time</span>}
            <span className="mt-0.5 block text-xs text-ink-soft">{achievement.note}</span>
          </li>
        ))}
      </ul>
    </details>
  )
}

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']

/** A small count in words, so a folded lid adds no figure to the screen. */
function countWord(count: number): string {
  return WORDS[count] ?? 'many'
}
