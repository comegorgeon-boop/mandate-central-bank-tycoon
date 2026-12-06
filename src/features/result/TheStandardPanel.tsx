import { useMemo } from 'react'
import type { RunSession, ScoreBreakdown } from '../../simulation/index.ts'
import { LineChart } from '../../components/LineChart.tsx'
import { buildTheStandard } from './theStandard.ts'

/** "tighter at 12 meetings", "tighter at 1 meeting", "never tighter". */
function meetingsWord(word: string, count: number): string {
  if (count === 0) return `never ${word}`
  return `${word} at ${count} ${count === 1 ? 'meeting' : 'meetings'}`
}

/**
 * Your mandate against what actually happened.
 *
 * The thing a historical scenario is for. The chart puts the two rate paths on
 * one axis, meeting by meeting, and underneath it the same seed is replayed
 * with the historical path in the chair so that "what if I had done what they
 * did" has a number rather than an opinion.
 *
 * Two honesty rules govern the copy, and both are load-bearing rather than
 * decorative.
 *
 * **The benchmark is what prevailed, not what was voted.** Between October
 * 1979 and October 1982 the Committee voted reserve paths, and the funds rate
 * was an outcome of those votes. A reader who took this column for a sequence
 * of decisions would have learned the opposite of the period's central fact.
 *
 * **The replay is on your seed, not on 1979's.** The shocks are the ones your
 * mandate drew, so the history's own policy meets a different world. When it
 * does worse than it did, that is the answer to a real question — whether the
 * policy worked or the weather did — and not a defect in the comparison.
 */
export function TheStandardPanel({
  session,
  score,
}: {
  readonly session: RunSession
  readonly score: ScoreBreakdown
}) {
  /**
   * The comparison, or nothing.
   *
   * Wrapped, and the wrapping is not defensive programming for its own sake.
   * This computation replays a whole alternative mandate inside a `useMemo` on
   * the result screen, so anything it throws takes the *entire report* down
   * with it — and one did: a replay rule that reached for the discount window
   * in a currency area that has none blanked the result page of every
   * euro-area scenario, silently, with no console error the harness caught and
   * 952 tests green.
   *
   * A panel that cannot build itself is a missing panel. It is never a missing
   * screen, and the thing that stops it being one is six lines.
   */
  const standard = useMemo(() => {
    try {
      return buildTheStandard(session, score)
    } catch (error) {
      console.error('The standard could not be built for this mandate', error)
      return null
    }
  }, [session, score])
  if (standard === null) return null

  const { meetings, replay, yours, meanGap, playerBanked, playerPerMeeting } = standard
  const played = meetings.filter((meeting) => meeting.yours !== null)
  const ahead = playerBanked - replay.banked

  return (
    <section className="mt-10" aria-labelledby="standard-heading">
      <h2
        id="standard-heading"
        className="text-sm font-semibold uppercase tracking-wide text-ink-soft"
      >
        The standard
      </h2>
      <p className="mt-1 text-sm text-ink-soft">
        What you did, against what was actually done — and then the same seed
        played again with the historical path in the chair.
      </p>

      <LineChart
        title="Your rate and theirs"
        unit="%"
        series={[
          {
            // Only the meetings actually served. A mandate that ended early
            // stops here, which is itself information, and padding it would
            // draw a line through a period nobody governed.
            label: 'You',
            values: played.map((meeting) => meeting.yours as number),
            className: 'stroke-ink',
          },
          {
            label: 'What prevailed',
            values: meetings.map((meeting) => meeting.actual),
            className: 'stroke-accent-strong',
            dash: '5 3',
          },
        ]}
      />

      <p className="mt-2 text-sm text-ink">
        {/* No count: the history's calendar can stop a meeting before the
            mandate does (2008: 19 served, 18 to compare), and "18 meetings you
            served" under a header of 19 read as an error. */}
        Meeting for meeting, your rate sat an average of{' '}
        {meanGap.toFixed(2)} points from the one that actually
        prevailed — {meetingsWord('tighter', standard.tighter)} and{' '}
        {meetingsWord('easier', standard.easier)}.
      </p>

      <div className="mt-4 overflow-x-auto">
        {/* No minimum width: at 24rem it overflowed a phone and cut the history column. */}
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">
            Your mandate compared with the same seed played on the historical
            policy path.
          </caption>
          <thead>
            <tr className="border-b border-edge text-xs uppercase tracking-wide text-ink-faint">
              <th scope="col" className="py-2 pr-2 font-medium" />
              <th scope="col" className="py-2 pr-2 text-right font-medium">
                You
              </th>
              <th scope="col" className="py-2 text-right font-medium">
                History
              </th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-edge">
              <th scope="row" className="py-2 pr-2 font-medium text-ink">
                Banked
                <span className="block text-xs font-normal text-ink-faint">
                  and per meeting served
                </span>
              </th>
              <td className="py-2 pr-2 text-right font-semibold tabular-nums text-ink">
                {playerBanked.toLocaleString('en-US')}
                <span className="block text-xs font-normal tabular-nums text-ink-faint">
                  {playerPerMeeting} a meeting
                </span>
              </td>
              <td
                className={`py-2 text-right tabular-nums ${
                  ahead < 0 ? 'font-semibold text-accent-strong' : 'text-ink'
                }`}
              >
                {replay.banked.toLocaleString('en-US')}
                <span className="block text-xs font-normal tabular-nums text-ink-faint">
                  {replay.perMeeting} a meeting
                </span>
              </td>
            </tr>
            <tr className="border-b border-edge">
              <th scope="row" className="py-2 pr-2 font-medium text-ink">
                Inflation at the end
              </th>
              <td className="py-2 pr-2 text-right tabular-nums text-ink">
                {yours.finalInflation.toFixed(1)} %
              </td>
              <td className="py-2 text-right tabular-nums text-ink">
                {replay.finalInflation.toFixed(1)} %
              </td>
            </tr>
            <tr className="border-b border-edge">
              <th scope="row" className="py-2 pr-2 font-medium text-ink">
                Worst unemployment
              </th>
              <td className="py-2 pr-2 text-right tabular-nums text-ink">
                {yours.peakUnemployment.toFixed(1)} %
              </td>
              <td className="py-2 text-right tabular-nums text-ink">
                {replay.peakUnemployment.toFixed(1)} %
              </td>
            </tr>
            <tr className="border-b border-edge">
              <th scope="row" className="py-2 pr-2 font-medium text-ink">
                How it ended
              </th>
              <td className="py-2 pr-2 text-right text-xs text-ink-soft">
                {session.outcome.status === 'completed'
                  ? `${session.state.meetingIndex} meetings`
                  : (session.outcome.label ??
                    `ended at ${session.state.meetingIndex}`)}
              </td>
              <td className="py-2 text-right text-xs text-ink-soft">
                {replay.completed
                  ? `${replay.meetings} meetings`
                  : (replay.endedAs ?? `ended at ${replay.meetings}`)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Said of every historical mandate, so it must hold for each: it used to
          name the federal funds rate and October 1979 under the ECB's and
          1929's results too. And no repository path: a player has no docs/. */}
      <p className="mt-3 text-xs text-ink-faint">
        The benchmark is the policy rate that actually prevailed. The
        replay meets <em>your</em> shocks rather than history&rsquo;s, so where
        it does worse than history did, the question is whether the policy
        worked or the weather did.
        {session.state.config.scenario === 'volcker_1979' && (
          <>
            {' '}Between October 1979 and October 1982 the FOMC voted paths for
            bank reserves, not a rate: the rate was an outcome of those votes.
          </>
        )}
      </p>
    </section>
  )
}
