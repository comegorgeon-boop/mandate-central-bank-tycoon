import { useMemo } from 'react'
import type { RunSession } from '../../simulation/index.ts'
import type { Scoreboard } from '../game/doctrineScoreboard.ts'
import { compareMandates } from './doctrineMandates.ts'
import { SCOREBOARD_HORIZON } from '../game/doctrineScoreboard.ts'

/**
 * The committee, in retrospect.
 *
 * The end of an argument that ran the whole mandate, and the two halves of it
 * in one table because they answer the same question from opposite ends.
 *
 * **Right when it differed** is the record kept meeting by meeting: every time
 * a school argued for a rate the committee did not take, that meeting was
 * replayed with its rate and judged four meetings later. It says how often the
 * school was right *about your mandate*, decision by decision.
 *
 * **Its own mandate** is the other end: the same seed, the same shocks, the
 * same opening state, played from the first meeting with that school in the
 * chair and nobody else. It says where its rule would have got you.
 *
 * The two can disagree, and that is the interesting case. A school can be
 * right more often than not on individual meetings and still finish behind,
 * because being right at the margin of someone else's policy is a different
 * thing from setting the policy.
 *
 * ## What the table does not say
 *
 * It does not crown a winner. A mandate is one draw, and a rule that loses on
 * this seed may be the rule you want facing the next one — which is the whole
 * reason to know more than one of them. The caption says so, because a player
 * who memorised a ranking instead of a regime would have learned the wrong
 * thing from an otherwise honest table.
 */

/**
 * The one thing worth knowing about how a school's mandate ended.
 *
 * Because "1,132" on its own is a lie by omission. The credibility hawk run
 * mechanically on the ECB's medium seed finishes with inflation at 1.6 % and
 * unemployment at its sustainable rate — a good economy — and scores 1,132,
 * because it got there by taking the rate from 1.75 to 7.00 to 4.25 to 5.50 to
 * 2.25 and the conduct gate charges 12.5 points of cumulative movement against
 * a 6-point allowance. A reader shown the number alone would conclude that
 * defending the anchor wrecks an economy. What it actually shows is that this
 * rule, followed without judgement, is erratic — which is a sharper lesson and
 * the opposite of the one the bare number teaches.
 */
/**
 * The one line under each school's total.
 *
 * It used to quote the two multiplicative gates from the graded score, which
 * is a sentence about a formula the player no longer sees. The banked total is
 * length × quality, so what it wants beside it is exactly those two: how long
 * the school lasted and what it banked a meeting. A school that out-totals
 * another by serving twice as long at half the rate is a different kind of
 * mandate, and the pair says so where the total alone does not.
 */
function whyThatScore(entry: {
  readonly completed: boolean
  readonly endedLabel: string | null
  readonly meetings: number
  readonly perMeeting: number
  readonly spoke: number
}): string {
  if (entry.spoke === 0) return 'never had standing'
  const rate = `${entry.perMeeting} a meeting`
  if (!entry.completed) {
    return `${entry.endedLabel ?? `ended at ${entry.meetings}`} · ${rate}`
  }
  return `${entry.meetings} meetings · ${rate}`
}

export function DoctrineMandatesPanel({
  session,
  board,
}: {
  readonly session: RunSession
  /** The meeting-by-meeting record kept while the mandate was played. */
  readonly board: Scoreboard
}) {
  // Ten complete alternative mandates, computed on the result screen. Same
  // hazard and same answer as `TheStandardPanel`: a panel that cannot build
  // itself is a missing panel, never a missing screen.
  const comparison = useMemo(() => {
    try {
      return compareMandates(session)
    } catch (error) {
      console.error('The doctrine comparison could not be built', error)
      return null
    }
  }, [session])
  if (comparison === null) return null

  // On the lid, in words: a figure there counts against the phone's cap.
  const words = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
  // Out-banking every school is not being right where they differed: a hawk
  // "25 of 25 right" sat under "you beat all" (round 5). Both halves, then.
  const rightMoreOften = comparison.mandates.filter((entry) => {
    const record = board.records[entry.doctrine.id]
    return record.tested > 0 && record.right * 2 > record.tested
  }).length
  // Once won, a school beats you only by winning sooner (doctrineMandates.ts),
  // while the table ranks by points banked, which grow with time served: the
  // round-6 novice read "two out-banked you" above four bigger totals.
  const won = session.outcome.triggered === 'objective_met'
  const beaten = won
    ? comparison.beatenBy === 0
      ? 'none won sooner'
      : `${words[comparison.beatenBy] ?? 'many'} won sooner`
    : comparison.beatenBy === 0
      ? rightMoreOften === 0
        ? 'you out-banked all'
        : `you out-banked all · ${words[rightMoreOften] ?? 'many'} right more often than not`
      : `${words[comparison.beatenBy] ?? 'many'} out-banked you`

  return (
    <details data-fold="committee" className="ck-fold" aria-labelledby="doctrines-heading">
      {/* Folded, its result on the lid (phase 4: the result page was ~5,800
          px on a phone, every section laid out at full length). */}
      <summary>
        <h2 id="doctrines-heading" className="ck-fold-title">
          The committee, in retrospect
        </h2>
        <span className="ck-fold-state">{beaten}</span>
      </summary>
      <div className="ck-fold-body">
      <p className="text-sm text-ink-soft">
        Each school played the same mandate from your opening state, with your
        seed and your shocks, every meeting decided by its own rule.
      </p>

      {/* No minimum width: on a phone the table was wider than the screen
          and its last column read "Its c" (round 5). It wraps instead. */}
      <div className="mt-4">
        <table className="w-full border-collapse text-left text-sm [overflow-wrap:anywhere]">
          <caption className="sr-only">
            For each school of thought: how often it was right when it
            disagreed with you during your mandate, and what it would have
            scored running the mandate itself.
          </caption>
          <thead>
            <tr className="border-b border-edge text-xs text-ink-faint">
              <th scope="col" className="py-2 pr-2 font-medium">
                School
              </th>
              <th scope="col" className="py-2 pr-2 text-right font-medium">
                Right when it differed
              </th>
              <th scope="col" className="py-2 text-right font-medium">
                Its own mandate
              </th>
            </tr>
          </thead>
          <tbody>
            {comparison.mandates.map((entry) => {
              const record = board.records[entry.doctrine.id]
              const ahead = entry.banked > comparison.player
              return (
                <tr
                  key={entry.doctrine.id}
                  className="border-b border-edge align-top"
                >
                  <th scope="row" className="py-2 pr-2 font-medium text-ink">
                    {entry.doctrine.name}
                    <span className="block text-xs font-normal text-ink-faint">
                      {entry.doctrine.school}
                    </span>
                  </th>
                  <td className="py-2 pr-2 text-right text-ink">
                    {record.tested > 0 ? (
                      <>
                        <span className="tabular-nums">
                          {record.right} of {record.tested}
                        </span>
                        {record.agreed > 0 && (
                          <span className="block text-xs font-normal text-ink-faint">
                            agreed with you {record.agreed}×
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="text-xs text-ink-faint">
                        {entry.spoke === 0
                          ? 'never had standing'
                          : record.agreed > 0
                            ? `agreed with you ${record.agreed}×`
                            : 'never tested'}
                      </span>
                    )}
                  </td>
                  <td
                    className={`py-2 text-right tabular-nums ${
                      ahead ? 'font-semibold text-accent-strong' : 'text-ink'
                    }`}
                  >
                    {entry.banked.toLocaleString('en-US')}
                    <span className="block text-xs font-normal tabular-nums text-ink-faint">
                      {whyThatScore(entry)}
                    </span>
                  </td>
                </tr>
              )
            })}
            <tr className="border-b-2 border-edge-accent align-top">
              <th scope="row" className="py-2 pr-2 font-semibold text-ink">
                You
                <span className="block text-xs font-normal text-ink-faint">
                  the decisions you actually took
                </span>
              </th>
              <td className="py-2 pr-2 text-right text-xs text-ink-faint">
                —
              </td>
              <td className="py-2 text-right font-semibold tabular-nums text-ink">
                {comparison.player.toLocaleString('en-US')}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <p className="mt-3 text-xs text-ink-faint">
        Right when it differed counts only the meetings where a school argued
        for a rate you did not take: that meeting replayed with its rate, the
        same shocks, judged {SCOREBOARD_HORIZON} meetings later on the mandate&rsquo;s own loss.
        Its own mandate gave each school the policy rate and nothing else — the
        balance sheet was left alone and no guidance was issued, because none of
        these is a theory about those. Each total is points banked meeting by
        meeting, so length and quality multiply: the line under it gives both
        halves, because a school that out-totals another by serving twice as
        long at half the rate ran a different kind of mandate. This is one draw. A rule that loses here may be the rule
        you want facing the next shock, which is the reason to know more than
        one of them.
      </p>
      </div>
    </details>
  )
}
