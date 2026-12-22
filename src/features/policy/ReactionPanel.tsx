import { useEffect, useMemo, useState } from 'react'
import type { ObservationSet } from '../../simulation/index.ts'
import type { FrontPage } from '../../simulation/index.ts'
import { FrontPagesPanel } from './FrontPagesPanel.tsx'
import type { RealisedEntry } from './instrumentLedger.ts'
import type { SettledPromise } from './settledPromise.ts'
import { callTerms, latestPublished, type CallOutcome, type CommitteeVote, type RunConfig } from '../../simulation/index.ts'
import { alsoWords, nothingPrinted, policyVerdict, printedFigure, toward, type CounterfactualLine } from '../meeting/counterfactualLine.ts'
import { Reveal } from '../meeting/Reveal.tsx'
import { meetingVerdict, type MeetingVerdict } from '../meeting/verdict.ts'
import { VotePanel } from '../meeting/VotePanel.tsx'
import { buildReaction, splitTape } from './reaction.ts'
import { verdictWords } from './verdictWords.ts'
import { biggestMoves } from './marketMoves.ts'
import { RealisedEffectPanel } from './RealisedEffectPanel.tsx'
import { Odometer, TrendArrow, Verdict, fmt } from '../../components/instrument/parts.tsx'
import { useReducedMotion } from '../../components/engraving/motion.tsx'

/**
 * The effect: a short full-screen moment at the opening of the next meeting
 * (interface sprint, part 3.4). It used to be a document — a fake newspaper
 * and a table of ten markets ("ça fait PDF"). Now it leads with what the
 * player asked for: what my policy did to the economy.
 *
 *  1. inflation without energy, rolling from last meeting's figure to now;
 *  2. where the series your policy moved most is, against where it would be
 *     had you done nothing — the exact counterfactual, the same shocks
 *     replayed without your decisions — your dot peeling off the ring;
 *  3. one concrete sentence, and what the meeting banked.
 *
 * The record (the morning papers, the markets, the vote, a promise, a call)
 * is all still here, one gesture down.
 */
export function ReactionPanel({
  before,
  onTheDay,
  headlines,
  frontPages,
  promise,
  realised,
  vote,
  call,
  config,
  current,
  fork,
  press = null,
  pledge = null,
  meeting = null,
  banked = null,
  yourMoves = [],
  landing = null,
  hearing = null,
  onContinue,
}: {
  readonly before: ObservationSet
  readonly onTheDay: ObservationSet
  readonly headlines: number
  readonly frontPages: readonly FrontPage[]
  readonly promise: SettledPromise | null
  readonly vote: CommitteeVote
  readonly call: CallOutcome | null
  readonly config: RunConfig
  /** What your policy has delivered so far, against doing nothing. */
  readonly fork: CounterfactualLine | null
  /** This meeting's published set. */
  readonly current: ObservationSet
  readonly realised: readonly RealisedEntry[]
  readonly press?: string | null
  readonly pledge?: { readonly kept: boolean; readonly line: string } | null
  /** The meeting now opening, counted from one. */
  readonly meeting?: number | null
  /** What the decision just taken banked. */
  readonly banked?: number | null
  /** What this meeting's moves did at once, each against the same meeting without it (QUESTIONS #60). */
  readonly yourMoves?: readonly string[]
  /** An earlier move landing now, named (QUESTIONS #60). */
  readonly landing?: string | null
  /** The hearing just passed, said on the meeting after it (#62). */
  readonly hearing?: { readonly label: string; readonly summary: string } | null
  readonly onContinue: () => void
}) {
  const reaction = useMemo(() => buildReaction(before, onTheDay), [before, onTheDay])
  const toneWords = useMemo(() => verdictWords(before, current, config), [before, current, config])
  // Both figures held inside their landing zones is a good meeting, not a
  // mixed one: the tag says "both on target", and an amber lamp beside it
  // would contradict it.
  const judged = useMemo(() => meetingVerdict(before, current, config), [before, current, config])
  const verdict: MeetingVerdict = judged === 'mixed' && toneWords.endsWith('on target') ? 'better' : judged
  const { moved, still } = splitTape(reaction.items)
  const coreBefore = latestPublished(before, 'core_inflation')
  const coreNow = latestPublished(current, 'core_inflation')
  // Only the mandate's two figures lead here. When the market path is all
  // that has moved, saying so in its own name read as jargon to a newcomer
  // (test round 3: "market-implied rate, 1 year 0.1 pt higher"); say what it
  // means instead.
  const leadFigure = fork?.figure ?? null
  const marketsOnly = leadFigure !== null && leadFigure.series !== 'inflation without energy' && leadFigure.series !== 'unemployment rate'
  const candidate = marketsOnly ? null : leadFigure
  const publishedLead =
    candidate === null
      ? null
      : candidate.series === 'inflation without energy'
        ? coreNow
        : (latestPublished(current, 'unemployment'))
  // The line says the gap between the two figures the plate prints, rounded
  // as they are: "0.1 pt lower" beside "with you 2.9 / doing nothing 2.9"
  // compared unrounded values (tester round 6). When both print the same,
  // nothing visible has arrived yet, and the line says the lag instead.
  // One rule with the desk's recap (`printedFigure`, QUESTIONS #66).
  const figure = printedFigure(candidate, publishedLead)
  // Judged against the objective, and said when it is an old move's residue (QUESTIONS #70).
  const helped = policyVerdict(fork, figure)

  // Held when the two figures print the same: "1.9 % up from 1.9" and
  // "3.4 % down from 3.4" compared the unrounded values (round 5).
  const held = coreNow !== null && coreBefore !== null && fmt(coreNow) === fmt(coreBefore)
  const tone = VERDICT[verdict]
  const markets = useMemo(() => biggestMoves(before, onTheDay, config.institution), [before, onTheDay, config.institution])
  const voted = vote.ballots.length > 0 && vote.headline !== null

  return (
    <section aria-labelledby="reaction-heading" className="in-effect" data-effect="" data-tone={verdict}>
      <div aria-hidden="true" className="in-effect-band" />
      <div className="in-effect-grid">
        <div className="in-effect-main">
          {/* The reappointment is the moment of the term (#65): it opens the
              screen with a stamp, not a green paragraph between "+227
              banked" and "The day after" (tester round 6). */}
          {hearing !== null && (
            <div data-hearing="" className="in-hearing">
              <span className="in-hearing-stamp">{hearing.label}</span>
              <p className="text-sm font-semibold text-ink">{hearing.summary}</p>
            </div>
          )}
          <h2 id="reaction-heading" className="in-effect-kicker">
            {meeting === null ? 'The decision lands.' : `Meeting ${meeting} opens.`} Inflation without energy, now:
          </h2>
          {coreNow !== null && (
            <div className="in-effect-big in-num">
              <Odometer from={coreBefore ?? coreNow} to={coreNow} />
              <span className="in-effect-unit">%</span>
              {coreBefore !== null && (
                <span className="in-effect-from" data-held={held ? '' : undefined}>
                  {held ? 'held' : `${coreNow > coreBefore ? 'up' : 'down'} from ${fmt(coreBefore)}`}
                </span>
              )}
            </div>
          )}
          <span className="in-effect-verdict">
            <Verdict state={tone} word={toneWords} />
          </span>

          <p className="in-effect-line">
            {fork === null
              ? 'Prices and jobs answer over the next meetings.'
              : fork.nothingEnded !== undefined
                ? `${fork.headline}.`
                : figure !== null
                ? `Your policy: ${figure.series} ${fmt(Math.abs(figure.value))} ${figure.unit} ${figure.value > 0 ? 'higher' : 'lower'} than doing nothing${toward(helped)}${helped?.residue === true ? '. Your rate is back at its level: this is what earlier moves left' : alsoWords(fork)}.`
                : candidate !== null
                  ? 'What you have done is still under a tenth of a point on prices and jobs: that is the lag.'
                : !held && coreNow !== null && coreBefore !== null
                  ? // The big figure moved, but not because of you: the same
                    // shocks replayed without your decisions moved it as much.
                    // Say whose move it is rather than deny it (naive tester,
                    // round 4: "4.0 % down from 4.6" then "prices have not yet").
                    `That ${coreNow > coreBefore ? 'rise' : 'fall'} is the economy's own: ${fork.headline.charAt(0).toLowerCase()}${fork.headline.slice(1)}. That is the lag.`
                  : marketsOnly
                    ? 'Markets moved today. Prices and jobs take months to follow: that is the lag.'
                    : `${fork.headline}: that is the lag.`}
          </p>

          {yourMoves.length > 0 && (
            <ul className="in-effect-yours" aria-label="What your moves did">
              {yourMoves.map((line) => (
                <li key={line} data-your-move="">
                  <span className="in-effect-tag in-effect-tag--you">You</span>
                  <p>{line}</p>
                </li>
              ))}
            </ul>
          )}
          {landing !== null && (
            <div className="in-effect-yours" data-landing="">
              <span className="in-effect-tag">Landing</span>
              <p>{landing}</p>
            </div>
          )}

          {banked !== null && (
            <span className={`in-num self-start rounded-sm px-2 py-1 text-lg ${banked >= 0 ? 'bg-panel text-good' : 'bg-panel text-bad'}`} data-banked="">
              {banked >= 0 ? '+' : '−'}
              {/* Said what it is (QUESTIONS #68): "banked" alone was jargon. */}
              {Math.abs(Math.round(banked)).toLocaleString('en-US')} points banked toward your score
            </span>
          )}

          {pledge !== null && (
            <p data-pledge={pledge.kept ? 'kept' : 'missed'} className={`rounded-md border-2 border-edge-strong px-3 py-2 text-base font-semibold ${pledge.kept ? 'bg-good-surface text-good' : 'bg-bad-surface text-bad'}`}>
              {pledge.line}
            </p>
          )}
          {press !== null && (
            <p data-press-echo className="rounded-md bg-panel px-3 py-2 text-sm text-ink">
              {press}
            </p>
          )}

          {call !== null && Number.isFinite(call.printed) && (
            <div>
              <Reveal won={call.won}>
                <p className="text-sm font-semibold">{call.won ? 'Your call was good.' : 'Your call missed.'}</p>
                <p className="mt-1 text-sm">
                  You said {call.call.centre.toFixed(2)} % give or take {callTerms(call.call.band).halfWidth.toFixed(2)}. It printed{' '}
                  <span className="font-semibold tabular-nums">{call.printed.toFixed(2)} %</span>.
                </p>
                <p className="mt-1 text-sm">
                  {call.credibility >= 0 ? '+' : '−'}
                  {Math.abs(call.credibility).toFixed(1)} credibility.
                </p>
              </Reveal>
            </div>
          )}

          <button type="button" onClick={onContinue} data-effect-done="" className="in-key in-effect-go self-start px-6 py-3 text-base">
            Continue to the next meeting
          </button>
        </div>

        <div className="in-effect-side">
          {figure !== null ? (
            <div className="in-effect-plate" data-fork="">
              <span className="in-label">
                {figure.series[0]?.toUpperCase()}
                {figure.series.slice(1)}
              </span>
              {/* The published figure, and that figure minus the exact
                  difference: the plate printed the true state beside the
                  measured big figure ("3.3 % up from 2.9" over "with you
                  3.2", round 5), the same move read on two different
                  numbers. */}
              <Versus actual={publishedLead ?? figure.actual} without={nothingPrinted({ actual: publishedLead ?? figure.actual, value: figure.value })} />
              {/* One meaning of "doing nothing" everywhere (QUESTIONS #65):
                  the cockpit's ring is "if you hold", from today; this one
                  never moved from the first meeting, so a hold today does not
                  close it ("growing every meeting even while holding"). */}
              <p className="mt-1 text-xs text-ink-soft" data-nothing-means="">
                Doing nothing: the rate you found at meeting 1, never moved. Your earlier moves still count.
              </p>
            </div>
          ) : null}

          <section className="in-effect-plate in-effect-markets" aria-label="The day after" data-markets="">
            <h3 className="in-label">The day after</h3>
            <ul className="in-effect-moves">
              {markets.length === 0 ? (
                <li className="in-effect-move">
                  <span className="in-effect-move-name">Markets quiet: they expected this.</span>
                </li>
              ) : (
                markets.map((m) => (
                  <li key={m.id} className="in-effect-move" data-move={m.id}>
                    <TrendArrow heading={m.change > 0 ? 1 : -1} label={m.change > 0 ? 'up' : 'down'} />
                    <span className="in-effect-move-name">
                      {m.name}
                      {m.reference !== null && (
                        <span className="in-effect-move-ref" data-move-ref="">
                          {m.reference}
                        </span>
                      )}
                    </span>
                    <span className="in-num tabular-nums">{m.text}</span>
                  </li>
                ))
              )}
              {voted && (
                <li className="in-effect-move" data-vote-score="">
                  {/* The ECB's are camps, not members (QUESTIONS #68): "voted 3–1" read as four governors. */}
                  <span className="in-effect-move-name">{config.institution === 'ecb' ? 'Council camps, for and against' : 'The committee voted'}</span>
                  <span className="in-num tabular-nums">
                    {vote.inFavour}–{vote.against}
                  </span>
                </li>
              )}
              {/* A tie carried by the chair (round 6: "voted 2–2" and the move passed), on a row of its own:
                  beside the score it overprinted the label on a phone (round 7). */}
              {voted && vote.inFavour === vote.against && (
                <li className="in-effect-move" data-vote-tie="">
                  <span className="in-effect-move-name">A tie: your vote decided it</span>
                </li>
              )}
            </ul>
          </section>

      <div className="in-effect-extra text-ink">
        <details data-tape-notes="">
          <summary className="cursor-pointer px-3 py-2 font-display text-sm font-bold">
            The morning after · {moved.length === 0 ? 'markets quiet' : `${moved.length} markets moved`}
          </summary>
          <div className="border-t-2 border-edge-strong px-3 pb-3">
            <FrontPagesPanel pages={frontPages} />
            <ul data-tape="" className="mt-3 divide-y divide-edge border-y border-edge">
              {moved.map((item) => (
                <li key={item.id} className="flex flex-wrap items-baseline justify-between gap-x-4 py-1.5 text-sm">
                  <span className="font-medium text-ink">{item.label}</span>
                  <span className="tabular-nums text-ink-soft">
                    <span className="text-ink-faint">{item.before}</span>
                    <span aria-hidden="true" className="mx-2 text-ink-faint">
                      →
                    </span>
                    <span className="text-ink">{item.after}</span>
                  </span>
                </li>
              ))}
            </ul>
            {reaction.items.length > 0 && (
              <ul className="mt-2 space-y-2 text-sm">
                {reaction.items.map((item) => (
                  <li key={item.id}>
                    <span className="font-medium text-ink">{item.label}.</span> <span className="text-ink-soft">{item.note}</span>
                  </li>
                ))}
              </ul>
            )}
            {still.length > 0 && <p className="mt-2 text-xs text-ink-soft">{still.length} unchanged.</p>}
            {reaction.spreads.length > 0 && (
              <ul data-spreads="" className="mt-2 space-y-1 text-sm">
                {reaction.spreads.map((spread) => (
                  <li key={spread.id} className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <span className="text-ink">{spread.name}</span>
                    <span className="tabular-nums text-ink">
                      {spread.before} → {spread.after} bp
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {reaction.quiet && (
              <p className="mt-3 text-sm text-ink-soft">
                Nothing moved: markets had this decision fully priced. A committee that surprises nobody spends no credibility.
              </p>
            )}
            {headlines > 0 && (
              <p className="mt-3 text-sm text-ink-soft">
                {headlines === 1 ? 'One story broke since the decision, not because of it.' : `${headlines} stories broke since the decision, not because of it.`}
              </p>
            )}
          </div>
        </details>

        {vote.ballots.length > 0 && vote.headline !== null && (
          <details data-vote-fold="">
            <summary className="cursor-pointer px-3 py-2 font-display text-sm font-bold">
              The vote · {vote.inFavour}–{vote.against}
            </summary>
            <div className="border-t-2 border-edge-strong px-3 pb-3">
              <VotePanel vote={vote} />
            </div>
          </details>
        )}

        {promise !== null && (
          <div className={`mt-2 rounded-md border-2 border-edge-strong p-3 ${promise.kept ? 'bg-good-surface' : 'bg-bad-surface'}`}>
            <p className={`text-sm font-semibold ${promise.kept ? 'text-good' : 'text-bad'}`}>
              {promise.kept ? 'You delivered the path you published.' : 'You moved against the path you published.'}
            </p>
            <p className="mt-1 text-sm text-ink">
              {promise.kept
                ? promise.change > 0
                  ? `Credibility credit for delivery rises to +${promise.credit.toFixed(1)} of a possible ${promise.creditMax.toFixed(0)}.`
                  : `The delivery credit is already at its ceiling of ${promise.creditMax.toFixed(0)}.`
                : `Charged as a broken promise: credibility and market trust are down ${promise.credibilityCost.toFixed(0)} and ${promise.marketCost.toFixed(0)} for the rest of the mandate.`}
            </p>
          </div>
        )}

        {realised.length > 0 && (
          <div className="mt-2 rounded-md border-2 border-edge-strong bg-panel px-3 pb-3">
            <RealisedEffectPanel entries={realised} />
          </div>
        )}
      </div>
        </div>
      </div>
    </section>
  )
}

/**
 * The verdict's lamp. Its words (`verdictWords`) name which figure moved, so
 * the tag cannot seem to contradict the big figure beside it.
 */
const VERDICT: Record<MeetingVerdict, 'good' | 'watch' | 'bad'> = {
  better: 'good',
  worse: 'bad',
  mixed: 'watch',
}

/**
 * With you against doing nothing, on one track. The ring (doing nothing) is
 * drawn larger than your dot, so when the two coincide it is still there.
 */
function Versus({ actual, without }: { readonly actual: number; readonly without: number }) {
  const reduced = useReducedMotion()
  const [peeled, setPeeled] = useState(reduced)
  useEffect(() => {
    if (reduced) return
    const id = window.setTimeout(() => setPeeled(true), 450)
    return () => window.clearTimeout(id)
  }, [reduced])
  const lo = Math.min(actual, without)
  const hi = Math.max(actual, without)
  const pad = Math.max(0.4, (hi - lo) * 0.6)
  const at = (x: number) => ((x - (lo - pad)) / (hi - lo + 2 * pad)) * 100
  const you = peeled ? actual : without
  return (
    <div className="in-effect-pair">
      <span>
        <span className="in-key-you" aria-hidden="true" />
        with you
      </span>
      <div className="in-effect-track" aria-hidden="true">
        <div className="in-carrier" style={{ transform: `translateX(${at(without)}%)` }}>
          <span className="in-ghost" />
        </div>
        <div className="in-carrier" style={{ transform: `translateX(${at(you)}%)` }}>
          <span className="in-dot" />
        </div>
      </div>
      <span className="in-num tabular-nums">{fmt(actual)}</span>
      <span>
        <span className="in-key-nothing" aria-hidden="true" />
        doing nothing
      </span>
      <span />
      <span className="in-num tabular-nums">{fmt(without)}</span>
    </div>
  )
}
