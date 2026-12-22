import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  CHAPTERS,
  ERAS,
  MAASTRICHT_START,
  FOUNDING_MEMBERS,
  FOUNDERS,
  foundingEconomyOf,
  EUROPE_STOPS,
  HISTORICAL_SHOCKS,
  HISTORY_MEMBERS,
  LAST_YEAR,
  POLITIES,
  adviserDecision,
  inForce,
  titleOf,
  cardAvailable,
  cardsOf,
  cardsOn,
  historyDecision,
  momentOf,

  scoreOfResult,
  hashGaussian,
  nextStop,
  playBy,
  playEurope,
  previewOf,
  quietYears,
  remedies,
  reopeningOf,
  revoteOffer,
  cardGate,
  SUPPORT,
  canStayOut,
  EXIT_LOW_YEARS,
  rodrik,
  rodrikLine,
  runHistory,
  standingOf,
  startOf,
  toggleCard,
  treatyDebate,
  voteAt,
  type Architecture,
  type Chapter,
  type Difficulty,
  type EraId,
  type EuropeDecision,
  type EuropeRun,
  type EuropeResult,
  type EuropeStop,
  type HistoryOutcome,
  type LessonId,
  type OnRefusal,
  type PolityId,
  type ReformCard,
  type RoadStep,
  type Gate,
  type ScoreParts,
  type StopView,
  economicChain,
  lessonsInChain,
  crisisFork,
  cardOwnOutlook,
  historyLosses,
  refusalLine,
  refusalsOf,
  departuresFromHistory,
  outlookOf,
  riskLine,
  wholePoints,
  wholeRows,
  choiceLine,
  forkFigure,
  historyMomentTieBack,
  historyTieBacks,
  swingCause,
  keyLine,
  upsideLine,
  wordsOn,
  viewOfDecision,
  priceOf,
  type CrisisFork,
  type Outlook,
  oddsWith,
  refusalLink,
  foundingLessons,
} from '../../../simulation/index.ts'
import { Led, Meter, Odometer, Roll, Verdict } from '../../../components/instrument/parts.tsx'
import { BalassaGauge, Bar, Primary, SovereigntyGauge, SupportGauge, Top, supportState, supportWord } from './pieces.tsx'
import {
  PolityName,
  seatsOf,
  barName,
  countriesIn,
  historyOn,
  memberName,
  peakRows,
  polityName,
  foundingRecap,
  shockRows,
  strikingLine,
  theoryOfEra,
  unionSupport,
  refusalOfEra,
  wholePct,
  moverReason,
  recordNote,
  spreadPastRecord,
  type CountryNow,
  type PeakRow,
} from './europeView.ts'
import { loadBandResult, loadEurope, saveEurope, type EuropePhase, type EuropeState } from './europeStorage.ts'
import { prefersReducedMotion } from '../../settings/settings.ts'
import './europe.css'

/**
 * Build Europe, from Maastricht to 2024 (docs/CAMPAGNE-EUROPE.md, part 3).
 * A stop is at most four screens — the moment, the reforms, the
 * ratification (big treaties only), the immediate effect — then the years
 * run to the next stop, with a recap at the end of each era.
 *
 * Drawn as the instrument's cockpit (SPRINT-INTERFACE part 3): the
 * situation (the year, the crisis, bars by country), the tools (the stop's
 * reforms as keys), the reserves and a live projection, then the years as a
 * show, your Europe against history.
 */

const DIFFICULTY_CARDS: readonly { readonly id: Difficulty; readonly name: string; readonly line: string }[] = [
  { id: 'easy', name: 'Easy', line: 'An adviser tells you what to sign, and each card says whether it beats history’s choice.' },
  { id: 'medium', name: 'Medium', line: 'Each card shows what is at stake, its risk and its upside, and its real chances. The verdict is yours.' },
  { id: 'hard', name: 'Hard', line: 'You have the debate and the polls, like the governments.' },
]

const cols = (n: number): CSSProperties => ({ ['--cols' as string]: n })

/** A whole percentage, its unit tied to it by a non-breaking space: a lone "%" never wraps; never "-0 %". */
const pct = wholePct

/**
 * The chances of a vote, never 0 % or 100 %: the vote is a draw on them, so a
 * "0 %" card could still pass (test round 4).
 */
function oddsFigure(share: number): string {
  if (share > 0.95) return '>95\u00a0%'
  if (share < 0.05) return '<5\u00a0%'
  return pct(share * 100)
}

/** The same chances in a word, said beside the figure, never instead of it (judges, wave 3). */
function oddsWords(share: number): string {
  if (share > 0.95) return 'almost sure'
  if (share >= 0.7) return 'likely'
  // "66 % · a coin toss" read wrong (tester round 6).
  if (share >= 0.6) return 'more likely than not'
  if (share >= 0.4) return 'a coin toss'
  if (share >= 0.05) return 'unlikely'
  return 'almost no chance'
}

/** The lamp beside a card's odds: the same thresholds as the Ratification meter's colour. */
const oddsLamp = (share: number): 'good' | 'watch' | 'bad' => (share >= 0.7 ? 'good' : share >= 0.4 ? 'watch' : 'bad')

function DifficultyScreen({ initial, onDone }: { readonly initial: Difficulty; readonly onDone: (d: Difficulty) => void }) {
  const [value, setValue] = useState<Difficulty>(initial)
  return (
    <section data-screen="difficulty" className="eu-screen">
      <Top year="Build Europe" line="How much help do you want?" />
      <div className="grid gap-2">
        {DIFFICULTY_CARDS.map((card) => (
          <button key={card.id} type="button" data-story-difficulty={card.id} aria-pressed={value === card.id} onClick={() => setValue(card.id)} className="eu-choice">
            <Led state={value === card.id ? 'good' : 'watch'} />
            <span className="eu-choice-name">{card.name}</span>
            <span className="eu-choice-line">{card.line}</span>
          </button>
        ))}
      </div>
      <Primary onClick={() => onDone(value)}>Continue</Primary>
    </section>
  )
}

const STEPS: readonly string[] = ['You propose reforms.', 'The countries ratify them, or not.', 'Time moves on to 2024, crises included; your score runs on to 2040. You compare with history.']

function ArrivalScreen({ onStart, otherModes }: { readonly onStart: (start: 1950 | 1991) => void; readonly otherModes: ReactNode | null }) {
  return (
    <section data-screen="arrival" className="eu-screen">
      <Top year="1950" kicker="Build Europe" line="Five years after the war, Europe is ruined and divided. You propose what it becomes." />
      <p data-mission className="in-order eu-mission">
        <span className="in-order-goal-tag">Goal</span> Build the best Europe you can. Not necessarily history’s.
      </p>
      <ol className="in-plate in-plate--deck eu-steps">
        {STEPS.map((line, index) => (
          <li key={line} data-step={index + 1} className="eu-step">
            <span className="eu-step-num" aria-hidden="true">
              {index + 1}
            </span>
            <span>{line}</span>
          </li>
        ))}
      </ol>
      <Primary onClick={() => onStart(1950)}>Start in 1950</Primary>
      <p className="text-center">
        <button type="button" data-start-maastricht onClick={() => onStart(1991)} className="eu-link">
          {/* The stop reads 1992, the signature; the era runs from 1991, the negotiation (tester round 8). */}
          {MAASTRICHT_START}
        </button>
      </p>
      {/* Said once, as on the mandate's setup screen (QUESTIONS #54). */}
      <p data-honesty className="eu-honesty">
        The game enlarges your choices’ effects so you can feel them; their direction is real.
      </p>
      {otherModes}
    </section>
  )
}

/** The per-country detail, behind a gesture (part 4); closed, it names the weakest people. */
function ByCountry({ support }: { readonly support: Readonly<Partial<Record<string, number>>> }) {
  const rows = POLITIES.filter((p) => support[p.id] !== undefined).sort((a, b) => (support[a.id] ?? 0) - (support[b.id] ?? 0))
  return (
    <details data-by-country className="ck-fold eu-fold">
      <summary>
        <span className="ck-fold-title">By country</span>
        <span className="ck-fold-state">lowest support: {rowName(PolityName(rows[0]?.id ?? 'uk'))}</span>
      </summary>
      <ul className="ck-fold-body eu-support-list">
        {rows.map((p) => (
          <li key={p.id} data-country={p.id}>
            <span className="truncate">{rowName(PolityName(p.id))}</span>
            <span className="tabular-nums">{Math.round(support[p.id] ?? 0)}</span>
          </li>
        ))}
      </ul>
    </details>
  )
}

/** Every member's jobless rate and borrowing cost: the detail behind a lid. */
function CountryRows({ rows }: { readonly rows: readonly CountryNow[] }) {
  const maxU = Math.max(10, ...rows.map((r) => r.unemployment))
  const maxS = Math.max(3, ...rows.map((r) => r.spread))
  return (
    <>
      <div className="eu-rows" style={cols(2)}>
        <span />
        <span className="eu-rows-head">
          <span className="eu-swatch eu-swatch--jobs" aria-hidden="true" />
          Jobless
        </span>
        <span className="eu-rows-head">
          <span className="eu-swatch eu-swatch--borrow" aria-hidden="true" />
          Borrowing cost
        </span>
        {rows.map((c) => (
          <Fragment key={c.id}>
            <span className="eu-country">{barName(c.id)}</span>
            <Bar tone="jobs" value={c.unemployment} max={maxU} text={pct(c.unemployment)} />
            <Bar tone="borrow" value={c.spread} max={maxS} text={`+${c.spread.toFixed(1)}`} />
          </Fragment>
        ))}
      </div>
      <p className="eu-note">Borrowing cost: points above Germany’s rate.</p>
    </>
  )
}

/** Borrowing costs in one word, for a closed lid. */
const strainWord = (rows: readonly CountryNow[]): string => (Math.max(0, ...rows.map((r) => r.spread)) >= 2 ? 'nervous' : 'calm')

/**
 * The situation: your Europe's members, the year before the stop. Open, it
 * shows the three hardest-hit members' jobless rates; every member and the
 * borrowing costs fold behind a lid that says how the markets are, in a word
 * (the phone's figure cap, test round 4). On the reforms' screen the whole
 * plate folds, and its lid names the hardest-hit member.
 */
function NowPlate({ outcome, year, folded = false }: { readonly outcome: HistoryOutcome; readonly year: number; readonly folded?: boolean }) {
  const rows = countriesIn(outcome, year)
  if (rows.length === 0) return null
  const ranked = [...rows].sort((a, b) => b.unemployment - a.unemployment)
  const worst = ranked[0]
  if (folded) {
    return (
      <details className="in-plate ck-fold eu-fold--plate" aria-label={`Your Europe in ${year}`} data-now="">
        <summary>
          {/* "now", against the projection's "by 2007": side by side, two names read as a contradiction (judges, wave 3). */}
          <span className="ck-fold-title">Hardest hit last year</span>
          <span className="ck-fold-state">{worst === undefined ? 'none' : barName(worst.id)}</span>
        </summary>
        <div className="ck-fold-body grid gap-2">
          <CountryRows rows={rows} />
        </div>
      </details>
    )
  }
  const top = ranked.slice(0, 3)
  const maxU = Math.max(10, ...top.map((r) => r.unemployment))
  return (
    <section className="in-plate eu-plate" aria-label={`Your Europe in ${year}`} data-now="">
      <h2 className="eu-plate-title">Your Europe now: the hardest hit</h2>
      <div className="eu-rows">
        {top.map((c) => (
          <Fragment key={c.id}>
            <span className="eu-country">{barName(c.id)}</span>
            <Bar tone="jobs" value={c.unemployment} max={maxU} text={pct(c.unemployment)} />
          </Fragment>
        ))}
      </div>
      <details className="ck-fold eu-fold--inner">
        <summary>
          <span className="ck-fold-title">Every country, and the markets</span>
          <span className="ck-fold-state">{strainWord(rows)}</span>
        </summary>
        <div className="ck-fold-body grid gap-2">
          <CountryRows rows={rows} />
        </div>
      </details>
    </section>
  )
}

/**
 * Two roads, country by country: the bar is the first, the dashed tick the
 * second, the magenta chip the gap. A sentence on top says what it means,
 * so the chart never has to be decoded (JOURNAL 69: "cryptic").
 */
function PeakChart({
  rows,
  line,
  bar,
  tick,
  chip,
}: {
  readonly rows: readonly PeakRow[]
  readonly line: string | null
  readonly bar: string
  readonly tick: string
  readonly chip: boolean
}) {
  const max = Math.max(10, ...rows.flatMap((r) => [r.yours, r.other]))
  return (
    <>
      {line !== null && (
        <p className="eu-proj-line" aria-live="polite" data-peak-line="">
          {line}
        </p>
      )}
      <div className="eu-rows eu-rows--delta">
        {rows.map((r) => {
          const gap = Math.round(r.yours - r.other)
          return (
            <Fragment key={r.id}>
              <span className="eu-country" data-shock-member={chip ? undefined : r.id}>
                {barName(r.id)}
              </span>
              <Bar tone="jobs" value={r.yours} max={max} mark={r.other} text={pct(r.yours)} />
              {chip ? (
                <span className={gap === 0 ? 'eu-delta eu-delta--same' : 'eu-delta'}>{gap === 0 ? 'same' : `${gap > 0 ? '+' : '−'}${Math.abs(gap)}`}</span>
              ) : (
                <span className="eu-note tabular-nums">{pct(r.other)}</span>
              )}
            </Fragment>
          )
        })}
      </div>
      <p className="eu-legend">
        <span>
          <span className="eu-swatch eu-swatch--jobs" aria-hidden="true" />
          {bar}
        </span>
        <span>
          <span className="eu-swatch eu-swatch--mark" aria-hidden="true" />
          {tick}
        </span>
      </p>
    </>
  )
}

/**
 * The live projection on the reforms' screen, as the cockpit draws it: the
 * worst jobless rate ahead huge, the gap your hand makes in magenta, one
 * sentence in words, and the country-by-country chart behind a lid that says
 * in a word what the reforms do (the phone's figure cap, test round 4).
 */
function ProjectionPlate({
  rows,
  horizon,
  ticked,
}: {
  readonly rows: readonly PeakRow[]
  readonly horizon: number
  readonly ticked: boolean
}) {
  const worst = [...rows].sort((a, b) => b.yours - a.yours)[0]
  if (worst === undefined) return null
  const gaps = rows.map((r) => Math.round(r.yours - r.other))
  const state = gaps.every((g) => g === 0) ? 'same' : gaps.every((g) => g <= 0) ? 'better' : gaps.every((g) => g >= 0) ? 'worse' : 'mixed'
  const gap = Math.round(worst.yours - worst.other)
  const moved = [...rows].sort((a, b) => Math.abs(b.yours - b.other) - Math.abs(a.yours - a.other))[0]
  const line = !ticked
    ? null
    : moved === undefined || Math.round(Math.abs(moved.yours - moved.other)) === 0
      ? // The long run is said on the keys, against history's choice (QUESTIONS #67): here, the slump alone.
        // "A common stimulus … do not change the worst slump" read as a dead card (tester round 10): what the model
        // does with it is said, and where it shows (QUESTIONS #74).
        `No jobless rate here moves by half a point to ${horizon}: in the model your reforms act through what they leave standing later (debt, borrowing costs, the next crisis), told under each card.`
      : moved.yours < moved.other
        ? `Your reforms spare ${memberName(moved.id)} the most.`
        : `Your reforms hurt ${memberName(moved.id)} the most.`
  return (
    <section className="in-plate ck-proj eu-plate eu-proj" aria-label={`Worst jobless rate to ${horizon}, with your reforms and with none`} data-live-projection="">
      <h2 className="eu-plate-title eu-proj-title">
        Hardest hit by {horizon}
        <span className={ticked ? 'eu-proj-road eu-proj-road--you' : 'eu-proj-road'}>{ticked ? 'with your reforms' : 'if you sign nothing'}</span>
      </h2>
      <div className="eu-big eu-big--proj">
        <span className="in-num">
          <Roll text={pct(worst.yours)} />
        </span>
        <span className="eu-big-who">{barName(worst.id)} jobless</span>
        {/* Space kept for the chip and the line before any card is ticked: the cards below no longer move under a
            tap (tester round 9: a tap on "Widen the bands" ticked "Sign the single currency now"). */}
        <span className={ticked ? (gap === 0 ? 'eu-delta eu-delta--same' : 'eu-delta') : 'eu-delta invisible'} aria-hidden={!ticked}>
          {!ticked || gap === 0 ? 'same as nothing' : `${gap > 0 ? '+' : '−'}${Math.abs(gap)} by you`}
        </span>
      </div>
      <p className="eu-proj-line" aria-live="polite" data-peak-line="">
        {line ?? 'Tick a card: this shows what it changes.'}
      </p>
      <details className="ck-fold eu-fold--inner">
        <summary>
          <span className="ck-fold-title">Country by country</span>
          {/* "Country by country: better", then −70 on the final score (round-11 strategist): the fold reads the slump
              to its horizon, said, not the long run (QUESTIONS #76). */}
          <span className="ck-fold-state">{ticked ? (state === 'same' || state === 'mixed' ? state : `${state} to ${horizon}`) : 'unchanged'}</span>
        </summary>
        <div className="ck-fold-body grid gap-2">
          <PeakChart rows={rows} line={null} bar="with your reforms" tick="if you sign nothing" chip />
        </div>
      </details>
    </section>
  )
}

/**
 * The band game's result, carried back to the stop that offered it (tester round 10: "the snake's result is never
 * carried back, and the card then penalises refusing the band"). What you did, what the adviser did, and why the
 * cards may still read otherwise: the game is one currency against the mark, the cards weigh the whole union.
 */
function BandCarried({ chapter }: { readonly chapter: 'snake' | 'ems' }) {
  const [result] = useState(() => loadBandResult(chapter))
  if (result === null) return null
  return (
    <p data-band-carried={chapter} className="eu-note text-center">
      {`Your band game: ${result.ending} ${result.adviserText} One currency against the mark; the cards weigh every member.`}
    </p>
  )
}

// ---------------------------------------------------------------- 1. the moment

/** The band mini-game, optional, at the stops where the bands are chosen (CAMPAGNE part 8). */
const PROLOGUE: Readonly<Record<string, { readonly chapter: 'snake' | 'ems'; readonly line: string }>> = {
  snake: { chapter: 'snake', line: 'Try holding a currency in the snake first' },
  // The EMS chapter is set in 1992, capital free: offered at the 1993 stop that follows it, not in 1979 (tester round 6).
  ems: { chapter: 'ems', line: 'Try holding a currency through 1992 first' },
}

function MomentScreen({
  view,
  run,
  seed,
  secondVote,
  onNext,
}: {
  readonly view: StopView
  /** The run as decided so far: what the player's earlier choices do in the crisis ahead. */
  readonly run: EuropeRun
  readonly seed: string
  /** The last stop's second vote, when it falls in this stop's year (the years before did not reach it). */
  readonly secondVote: SecondVote | null
  readonly onNext: () => void
}) {
  const { stop } = view
  const to = Math.min(stop.year + 3, LAST_YEAR)
  const rows = useMemo<readonly PeakRow[]>(() => {
    if (!stop.crisis || stop.year < 1999) return []
    const yours = runHistory(view.road.choices, HISTORICAL_SHOCKS, to)
    return shockRows(yours, historyOn(seed).outcome, stop.year, to).map((row) => ({ id: row.member, yours: row.yours, other: row.record }))
  }, [stop, view.road, seed, to])
  const worst = rows[0]
  // "Spain would reach 9 %" a screen after "Spain 15 %" (tester round 11): a worst ahead below last year's reading
  // is the screens' amplifier (#54) against a record that climbs in those years, not a clamp. Said (QUESTIONS #76).
  const below = useMemo(() => {
    if (worst === undefined) return null
    const last = view.road.outcome.years.find((y) => y.year === stop.year - 1)?.members.find((m) => m.id === worst.id)
    if (last === undefined || !last.inArea || Math.round(last.unemployment) <= Math.round(worst.yours)) return null
    return `Below its ${pct(last.unemployment)} of ${stop.year - 1}: the screens show your road at twice its distance from history’s, and history’s jobless rates climb in these years, so that distance shrinks.`
  }, [worst, view.road.outcome, stop.year])
  // At a crisis from 1999: what an earlier choice of yours does in the years ahead (QUESTIONS #61).
  const tie = useMemo(() => historyMomentTieBack(run, view), [run, view])
  return (
    <section data-screen="moment" data-stop={stop.id} className="eu-screen">
      <Top year={String(stop.year)} kicker={titleOf(view)} line={momentOf(view)} />
      {secondVote !== null && <SecondVoteNote vote={secondVote} />}
      {rows.length > 0 && worst !== undefined ? (
        <section data-shock className="in-plate in-plate--screws eu-plate" aria-label="The worst unemployment ahead, if you add nothing">
          <h2 className="eu-plate-title">If you add nothing: worst jobless rate to {to}</h2>
          <PeakChart
            rows={rows}
            line={`${capital(memberName(worst.id))} would reach ${pct(worst.yours)}. History’s choices, in the model: ${pct(worst.other)}.${below === null ? '' : ` ${below}`}`}
            bar="your Europe"
            tick="history"
            chip={false}
          />
          {tie !== null && (
            <div data-moment-tie>
              <TiedRow lead={tie.lead} text={tie.text} word={tie.word} />
            </div>
          )}
        </section>
      ) : (
        <NowPlate outcome={view.road.outcome} year={stop.year - 1} />
      )}
      <div className="in-plate eu-plate">
        <SupportGauge value={unionSupport(view.state.support)} />
        <SovereigntyGauge architecture={view.standing} founding={view.founding} />
      </div>
      <Primary onClick={onNext}>Choose the response</Primary>
      {PROLOGUE[stop.id] !== undefined && !(PROLOGUE[stop.id]!.chapter === 'ems' && view.facts.money === 'single') && (
        <p className="text-center">
          <Link to={`/campaign/prologue/${PROLOGUE[stop.id]!.chapter}`} data-play-prologue={PROLOGUE[stop.id]!.chapter} className="eu-link">
            {PROLOGUE[stop.id]!.line}
          </Link>
        </p>
      )}
      {PROLOGUE[stop.id] !== undefined && <BandCarried chapter={PROLOGUE[stop.id]!.chapter} />}
      {/* Folded: shown before the cards, history's answer is the one a
          newcomer copies (test round 3), and the goal is "not necessarily
          history's". The cards still mark what history chose. */}
      <details className="eu-note">
        <summary className="cursor-pointer">What history did</summary>
        <p data-record>{stop.record}</p>
      </details>
    </section>
  )
}

// ---------------------------------------------------------------- 2. the reforms

function ReformKey({
  card,
  chosen,
  exclusive,
  advised,
  odds,
  projection,
  price = null,
  risk = null,
  upside = null,
  held = false,
  onToggle,
}: {
  /** A large economic risk the card carries, if it passes (tester round 6): said beside its price. */
  readonly risk?: string | null
  /** Medium: the large gain it carries, beside the risk, so that neither reads as the verdict (QUESTIONS #67). */
  readonly upside?: string | null
  readonly card: ReformCard
  /** The support it costs, in words (QUESTIONS #61): a bold card shows its price, it is never greyed. */
  readonly price?: string | null
  /** Refused, and nothing changed since: not put again before its time (QUESTIONS #59). */
  readonly held?: boolean
  readonly chosen: boolean
  /** One of a group that excludes each other: a round lamp, not a square one. */
  readonly exclusive: boolean
  readonly advised: boolean
  /** The package's chances with this key pressed, as a figure and a word; null when it goes to no vote. */
  readonly odds: CardOdds | null
  readonly projection: string | null
  readonly onToggle: () => void
}) {
  return (
    <button type="button" data-option={card.id} data-exclusive={exclusive || undefined} data-held={held || undefined} aria-pressed={chosen} disabled={held} onClick={onToggle} className="eu-keycap">
      <span className={exclusive ? 'eu-keycap-led eu-keycap-led--round' : 'eu-keycap-led'} aria-hidden="true" />
      <span className="eu-keycap-name">{card.label}</span>
      {(card.history === true || advised) && (
        <span className="eu-keycap-tags">
          {card.history === true && (
            // The mark means what history signed: the army history proposed and lost says so (QUESTIONS #58).
            <span data-history-mark={card.failed === true ? 'failed' : ''} className="eu-keycap-tag">
              {card.failed === true ? 'History tried it; it failed' : 'What history chose'}
            </span>
          )}
          {advised && (
            <span data-advised className="eu-keycap-tag eu-keycap-tag--adviser">
              Adviser’s pick
            </span>
          )}
        </span>
      )}
      <span className="eu-keycap-gain">+ {card.brings}</span>
      <span className="eu-keycap-cost">− {card.costs}</span>
      {price !== null && (
        <span data-price className="eu-keycap-price">
          {price}
        </span>
      )}
      {upside !== null && (
        <span data-upside className="eu-keycap-upside">
          {upside}
        </span>
      )}
      {risk !== null && (
        <span data-risk className="eu-keycap-risk">
          {risk}
        </span>
      )}
      {odds !== null && (
        <span data-card-odds className="eu-keycap-odds">
          {odds.share !== null && <Led state={oddsLamp(odds.share)} />}
          <span className="eu-keycap-odds-fig">{odds.figure}</span>
          {odds.word !== '' && ` · ${odds.word}`}
        </span>
      )}
      {projection !== null && (
        <span data-projection className="eu-keycap-proj">
          {projection}
        </span>
      )}
    </button>
  )
}

function decisionWith(run: EuropeRun, decision: EuropeDecision): EuropeRun {
  return { ...run, decisions: [...run.decisions, decision] }
}

interface CardOdds {
  /** The chances read (the polls on hard), or null for a key that goes to no vote. */
  readonly share: number | null
  /** "Passes: 13 %", kept on one line. */
  readonly figure: string
  /** "unlikely"; empty for no vote. */
  readonly word: string
}

/** The selection a key would make if pressed now: a card alone may go to another vote (QUESTIONS #55). */
const idsWith = (stop: EuropeStop, selected: readonly string[], id: string): readonly string[] =>
  selected.includes(id) ? selected : toggleCard(stop, selected.filter((s) => s !== 'nothing'), id)

/** The polls on hard: the true chances with a seeded error, to the nearest 5 %. The meter reads the same. */
function pollsOf(view: StopView, seed: string, ids: readonly string[]): number {
  const polls = Math.max(0, Math.min(1, previewOf(view, ids).passes + hashGaussian(0, 0.15, seed, view.stop.id, ids.join('+'))))
  return Math.round(polls * 20) / 20
}

/**
 * The chances on a key, the figure with its word ("13 % · unlikely"): the
 * player is told each vote is a draw on these odds, so the odds are shown
 * (judges, wave 3). Never 0 % or 100 %. Hard reads the polls.
 */
function cardOdds(view: StopView, seed: string, card: ReformCard, selected: readonly string[], difficulty: Difficulty): CardOdds {
  const ids = idsWith(view.stop, selected, card.id)
  // Refused, and nothing changed since: it is not put (QUESTIONS #59). The card says until when, and what would open it.
  const gate = card.kind === 'nothing' ? null : cardGate(view, selected, card.id)
  if (gate !== null) return { share: null, figure: heldLine(gate), word: '' }
  // "Whatever it takes" and the spread shield went through every parliament (tester round 11): where one money stands,
  // the central bank decides them, and no one votes (QUESTIONS #76).
  if (card.centralBank === true && view.standing.nationalCurrency === 0) return { share: null, figure: 'No vote: the ECB decides', word: 'it stands whatever the vote on the rest' }
  if (card.kind === 'nothing' || previewOf(view, ids).odds.length === 0)
    // An opt-out alone read "No vote", then "Passes: 35 %" once the euro was ticked (tester round 11): it rides with
    // the treaty it opts out of, said from the start (QUESTIONS #76).
    return { share: null, figure: card.optOuts !== undefined ? 'No vote alone' : 'No vote', word: card.optOuts !== undefined ? 'it goes to the vote with the treaty it opts out of' : '' }
  if (difficulty === 'hard') {
    const polls = pollsOf(view, seed, ids)
    return { share: polls, figure: `Polls: about ${oddsFigure(polls)}`, word: unionWord(card, polls) ?? oddsWords(polls) }
  }
  const share = oddsWith(view, selected, card.id)
  // A law inside a treaty stands in the Council once every government has signed, whatever the countries say
  // (QUESTIONS #69): its own odds, not the treaty's.
  const together = previewOf(view, ids)
  if (together.treaty && ids.length > 1 && together.odds.every((o) => o.government) && !previewOf(view, [card.id]).treaty && card.social === undefined && card.optOuts === undefined && (card.raise !== undefined || card.found !== undefined)) {
    return { share: 1, figure: `Passes: ${oddsFigure(1)}`, word: 'a law: it stands even if the treaty falls' }
  }
  // A card whose odds fall because of another in the package says so (tester round 6: coal and steel
  // went from ">95 %" to "25 %" when political union was ticked, silently).
  const alone = ids.length > 1 ? previewOf(view, [card.id]).passes : share
  if (alone - share >= 0.2) return { share, figure: `Passes: ${oddsFigure(share)}`, word: `alone ${oddsFigure(alone)}; ${bundleBlocker(view, ids, card.id)}` }
  // A no that an opt-out answers, said at the choice (tester round 11: Britain's no read "almost no chance", and
  // nothing said the others could go ahead without it).
  if (share < 0.05 && view.stop.year >= 1991 && card.kind !== 'union') {
    const noes = previewOf(view, ids).odds.filter((o) => !o.government).map((o) => o.polity)
    if (noes.length > 0 && noes.every((id) => canStayOut(view.state, id)))
      return { share, figure: `Passes: ${oddsFigure(share)}`, word: `refused by ${listNames(noes.map((id) => `${polityName(id)}’s government`))}; answer with an opt-out and the rest go ahead` }
  }
  return { share, figure: `Passes: ${oddsFigure(share)}`, word: unionWord(card, share) ?? oddsWords(share) }
}

/**
 * Political union stays on every table, even at "<5 %" (tester round 8: "a dead card every turn"): it is the
 * federal road, a vote is a draw, and its odds move with every people's support, so hiding it below a floor
 * would hide the road and the odds' movement. A long shot says why it is there instead of "almost no chance".
 * Reverse (QUESTIONS #69, follow-up): return null here; or, to hide it instead, filter `card.kind === 'union'`
 * with odds under 5 % out of `cards` in `CardsScreen`.
 */
const UNION_LONG_SHOT = 'the federal road, always open: every people must say yes'
function unionWord(card: ReformCard, share: number): string | null {
  return card.kind === 'union' && share < 0.05 ? UNION_LONG_SHOT : null
}

/**
 * Who sinks a package that each card alone would pass, and how (tester round 6: the single market at 84 %
 * and the cohesion funds at >95 % made "<5 %" together, unexplained). A government weighs the whole
 * package's cost against its support (QUESTIONS #59): two parts it accepts one by one can cost too much together.
 */
function bundleBlocker(view: StopView, ids: readonly string[], id: string): string {
  const together = previewOf(view, ids).odds
  const alone = previewOf(view, [id]).odds
  // A government's no comes first (round-11 strategist: "likeliest no: Finland" while France, Denmark and Austria
  // refused the package): a people's draw is named only where no government refuses (QUESTIONS #76).
  const worst = together
    .map((o) => ({ o, drop: (alone.find((a) => a.polity === o.polity)?.odds ?? 1) - o.odds }))
    .sort((a, b) => Number(a.o.government) - Number(b.o.government) || b.drop - a.drop)[0]
  if (worst === undefined) return 'the package costs more together'
  const name = PolityName(worst.o.polity)
  if (!worst.o.government) {
    // Name the card it objects to: the one whose removal brings that government round (tester round 9: Britain
    // sank the 1986 package over "Double the cohesion funds", and no card said Britain cared).
    const objected = ids.filter((other) => other !== 'nothing').find((other) => {
      const without = ids.filter((x) => x !== other)
      return without.length > 0 && previewOf(view, without).odds.find((o) => o.polity === worst.o.polity)?.government === true
    })
    const label = objected === undefined ? undefined : cardsOn(view).find((c) => c.id === objected)?.label
    if (label === undefined) return `${name}’s government refuses the package: together it costs too much`
    return objected === id ? `${name}’s government refuses this card with the rest` : `${name}’s government refuses “${label}” in the package`
  }
  // A people's vote is a draw: its likeliest no, never a certainty (tester round 8: "France would vote the package
  // down", then France voted yes).
  const likeliest = [...together].filter((o) => o.government).sort((a, b) => a.odds - b.odds)[0]
  return `likeliest no: ${PolityName(likeliest?.polity ?? worst.o.polity)}`
}

/**
 * A refused measure, held: refused in which year, put again when, and what
 * would open it sooner (QUESTIONS #59).
 */
function heldLine(gate: Gate): string {
  const year = gate.refusal?.year
  const sooner = gate.needs.length === 0 ? '' : ', or sooner with an opt-out, a crisis or more support'
  // Past the last stop, say so: "waits until 2025" on the 2024 table promised a turn that never comes (tester round 5).
  if (gate.opens !== undefined && gate.opens !== null && gate.opens > LAST_YEAR) {
    return `Refused${year === undefined ? '' : ` in ${year}`}: not again before ${gate.opens}, after the last stop${gate.needs.length === 0 ? '' : ', unless an opt-out, a crisis or more support reopens it'}`
  }
  return `Refused${year === undefined ? '' : ` in ${year}`}: waits until ${gate.opens ?? '—'}${sooner}`
}

/**
 * Why a table offers only "Propose nothing", card by card: "Nothing is left
 * to sign: every reform on offer is already in force" stood over a table
 * whose budget and common debt came with the player's European government
 * and whose budget rules had nothing to relax (tester round 5).
 */
function nothingLeftLine(view: StopView): string {
  const held = inForce(view.standing)
  const union: string[] = []
  const already: string[] = []
  const relax: string[] = []
  for (const card of cardsOf(view.stop)) {
    if (card.kind === 'nothing' || card.kind === 'union' || cardAvailable(card, view.standing, view.founding, view.state)) continue
    const name = `\u201c${card.label}\u201d`
    if (card.cap !== undefined) relax.push(name)
    else if (card.raise !== undefined && view.standing.politicalUnion === 1 && Object.entries(card.raise).some(([lever, level]) => view.standing[lever as keyof Architecture] < (level ?? 0) && held[lever as keyof Architecture] >= (level ?? 0))) union.push(name)
    else already.push(name)
  }
  const parts: string[] = []
  const list = (names: readonly string[]): string => (names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`)
  if (union.length > 0) parts.push(`${list(union)} ${union.length === 1 ? 'comes' : 'come'} with your European government`)
  if (already.length > 0) parts.push(`${list(already)} ${already.length === 1 ? 'is' : 'are'} already in force`)
  if (relax.length > 0) parts.push(`${list(relax)} ${relax.length === 1 ? 'has' : 'have'} no rules to relax`)
  return parts.length === 0 ? 'Nothing is left to sign. Propose nothing, and the years go on.' : `Nothing here would change your Europe: ${parts.join('; ')}.`
}

/** "Greece’s", "the Baltic states’" (tester round 7: "The Baltic states's"). */
/** A score gap worth a word: the cards' step. */
const SCORE_STEP = 1

/** "Austria and Finland". */
const listNames = (names: readonly string[]): string => (names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`)

const possessive = (who: string): string => (/s$/.test(who) ? `${who}\u2019` : `${who}\u2019s`)

/**
 * The decisive moment at a crisis (QUESTIONS #61): each answer on the table,
 * alone, on one scale, the figure the answers move most (the worst jobless
 * rate or the worst borrowing cost, QUESTIONS #67), if it passes; the worst in
 * red, a tick at signing nothing. A reading, not a control: the rows are not
 * buttons (tester round 7: tapping a row to read it signed the card). What
 * each answer does in the long run is on its key.
 */
function ForkPlate({ fork }: { readonly fork: CrisisFork }) {
  const nothing = fork.options.find((o) => o.id === 'nothing')?.outcome ?? 0
  const top = Math.max(nothing, ...fork.options.map((o) => o.outcome), 1)
  const worst = Math.max(...fork.options.map((o) => o.outcome))
  const share = (x: number): number => Math.max(0, Math.min(100, (x / top) * 100))
  const reading = fork.series === 'jobs' ? 'worst jobless rate' : 'worst borrowing cost over Germany'
  return (
    <section className="in-plate eu-plate eu-fork" aria-label={`What the answers move: ${possessive(fork.who)} ${reading} to ${fork.horizon}, answer by answer`} data-fork="" data-fork-series={fork.series}>
      <h2 className="eu-plate-title">
        What the answers move: {possessive(fork.who)} {reading} to {fork.horizon}
      </h2>
      <p className="eu-fork-note">Each answer alone, if it passes, nothing signed after. Red: the worst. The tick: signing nothing.</p>
      <ul className="eu-fork-rows">
        {fork.options.map((option) => (
          <li key={option.id} data-fork-option={option.id} className="eu-fork-row">
            <span className="eu-fork-name">{option.label}</span>
            <span className="eu-fork-fig" aria-hidden="true">
              {forkFigure(fork.series, option.outcome)}
            </span>
            <svg className="eu-fork-bar" role="img" aria-label={`${option.label}: ${forkFigure(fork.series, option.outcome)}, ${fork.who}`} viewBox="0 0 100 10" preserveAspectRatio="none">
              <rect x="0" y="2" width="100" height="6" className="eu-fork-track" />
              <rect x="0" y="2" width={share(option.outcome)} height="6" className={option.outcome === worst ? 'eu-fork-fill is-worse' : 'eu-fork-fill'} />
              <rect x={Math.max(0, share(nothing) - 0.6)} y="0" width="1.2" height="10" className="eu-fork-now" />
            </svg>
          </li>
        ))}
      </ul>
    </section>
  )
}

function oddsState(share: number): string {
  return share >= 0.7 ? 'var(--color-led-good)' : share >= 0.4 ? 'var(--color-led-watch)' : 'var(--color-led-bad)'
}

function CardsScreen({
  view,
  run,
  difficulty,
  selected: picked,
  onSelect,
  onPropose,
}: {
  readonly view: StopView
  readonly run: EuropeRun
  readonly difficulty: Difficulty
  readonly selected: readonly string[]
  readonly onSelect: (next: readonly string[]) => void
  readonly onPropose: (selected: readonly string[]) => void
}) {
  const { stop } = view
  const cards = useMemo(() => cardsOn(view).filter((card) => cardAvailable(card, view.standing, view.founding, view.state)), [view])
  // Nothing left to sign (the reforms of this stop are all in force): say so, and press the one key for the player.
  const onlyNothing = cards.length === 1 && cards[0]?.kind === 'nothing'
  const selected = useMemo(() => (onlyNothing && picked.length === 0 ? [cards[0]!.id] : picked), [onlyNothing, picked, cards])
  // Cards of one group exclude each other: they wear round lamps, under a "Pick one" header.
  const exclusive = useMemo(
    () => new Set(cards.filter((card) => card.group !== undefined && cards.some((o) => o !== card && o.group === card.group)).map((card) => card.id)),
    [cards],
  )
  const groups = useMemo(() => {
    const out: Array<{ readonly id: string; readonly pickOne: boolean; readonly cards: ReformCard[] }> = []
    for (const card of cards) {
      const id = card.kind === 'nothing' ? 'nothing' : exclusive.has(card.id) ? `group:${card.group}` : 'free'
      const group = out.find((g) => g.id === id)
      if (group === undefined) out.push({ id, pickOne: id !== 'free' && id !== 'nothing', cards: [card] })
      else group.cards.push(card)
    }
    // "Propose nothing" last, alone: it clears the rest, it is no part of "Pick any".
    return [...out.filter((g) => g.id !== 'nothing'), ...out.filter((g) => g.id === 'nothing')]
  }, [cards, exclusive])
  // Easy's adviser, never against its own card (tester round 7: "Adviser's pick" over "Long run: worse"): where its
  // package reads worse than history's choice, it advises history's (QUESTIONS #67).
  const advised = useMemo(() => {
    if (difficulty !== 'easy') return []
    const own = adviserDecision(view).cards.filter((id) => id !== 'nothing')
    const outlook = outlookOf(view, run, own, own[0] ?? 'nothing')
    return outlook !== null && outlook.score <= -SCORE_STEP ? historyDecision(view.stop, view.facts).cards.filter((id) => id !== 'nothing') : own
  }, [difficulty, view, run])
  const horizon = Math.min(stop.year + 4, LAST_YEAR)
  const projects = difficulty !== 'hard' && view.founding === null && horizon >= 1999
  const nothingId = cards.find((card) => card.kind === 'nothing')?.id ?? 'nothing'
  const nothingRoad = useMemo(
    () => (projects ? playEurope(decisionWith(run, { stop: stop.id, cards: [nothingId] }), horizon).outcome : null),
    [projects, run, stop.id, nothingId, horizon],
  )
  // The decisive moment at a crisis: each answer alone on one scale (QUESTIONS #61). Hard reads polls, not projections.
  const fork = useMemo(() => (difficulty === 'hard' ? null : crisisFork(view, run)), [difficulty, view, run])
  // The cards a refusal holds back, each weighed alone (QUESTIONS #59).
  const held = useMemo(() => new Set(cards.filter((card) => card.kind !== 'nothing' && cardGate(view, [], card.id) !== null).map((card) => card.id)), [cards, view])
  // What each key's package would do, if it passes, against history's choice with history after: the final
  // screen's arithmetic (QUESTIONS #67).
  const outlooks = useMemo<Readonly<Record<string, Outlook | null>>>(
    () => (difficulty === 'hard' ? {} : Object.fromEntries(cards.map((card) => [card.id, card.kind !== 'nothing' && cardGate(view, [], card.id) !== null ? null : outlookOf(view, run, selected, card.id)]))),
    [difficulty, cards, view, run, selected],
  )
  // Easy: the verdict against history's choice. Medium: the stakes, never the verdict. Hard: neither.
  const projections = useMemo(() => (difficulty === 'hard' ? null : Object.fromEntries(cards.map((card) => [card.id, keyLine(outlooks[card.id] ?? null, difficulty)]))), [difficulty, cards, outlooks])
  // A large economic risk, on easy and medium, beside the price (tester round 6); medium shows the upside too, so a lone
  // risk does not read as the verdict.
  // Each card's own upside and risk: the card alone against signing nothing, countries at the table, fifteen years
  // (tester round 8: every key in 1986, "Propose nothing" included, carried the same two lines). None on "Propose nothing".
  const own = useMemo(
    () => (difficulty === 'hard' ? {} : Object.fromEntries(cards.map((card) => [card.id, card.kind === 'nothing' || held.has(card.id) ? null : cardOwnOutlook(view, run, card.id)]))),
    [difficulty, cards, view, run, held],
  )
  const euroHere = view.facts.euro
  const risks = useMemo(
    () => Object.fromEntries(cards.map((card) => [card.id, own[card.id]?.risk == null ? null : riskLine(own[card.id]!.risk!, euroHere)])),
    [cards, own, euroHere],
  )
  const upsides = useMemo(
    () => (difficulty !== 'medium' ? {} : Object.fromEntries(cards.map((card) => [card.id, own[card.id]?.upside == null ? null : upsideLine(own[card.id]!.upside!, euroHere)]))),
    [difficulty, cards, own, euroHere],
  )
  // A line every key repeats is about the package, not the key (Maastricht with only the funds ticked: seven keys,
  // one risk, one upside, one "a lot"). Said once, above the keys, and dropped from them.
  const shared = useMemo(() => {
    const one = (lines: Readonly<Record<string, string | null>>): string | null => {
      const all = cards.map((card) => lines[card.id] ?? null).filter((l): l is string => l !== null)
      return all.length >= 3 && all.length === cards.length && all.every((l) => l === all[0]) ? all[0]! : null
    }
    return { risk: one(risks), upside: one(upsides), stake: difficulty === 'medium' && projections !== null ? one(projections) : null }
  }, [cards, risks, upsides, projections, difficulty])
  const odds = useMemo(
    () => Object.fromEntries(cards.map((card) => [card.id, cardOdds(view, run.seed, card, selected, difficulty)])),
    [cards, view, run.seed, selected, difficulty],
  )
  const preview = useMemo(() => previewOf(view, selected), [view, selected])
  // Political union under 5 %, not ticked: one line under the keys instead of a card on every table (tester round
  // 10: "Propose political union" at "<5 %" on every card 1957–2024; QUESTIONS #74). Reverse: `longShot = null`.
  const longShot = useMemo(() => {
    const union = cards.find((card) => card.kind === 'union' && !selected.includes(card.id))
    const share = union === undefined ? null : (odds[union.id]?.share ?? null)
    return union !== undefined && share !== null && share < 0.05 ? union : null
  }, [cards, selected, odds])
  // A table where every reform fails in advance (tester round 10: 2024 "every reform <5 %", "Propose nothing" the
  // only move): who says no, named once above the keys, so the table reads as politics, not a broken menu.
  const blockedBy = useMemo(() => {
    const open = cards.filter((card) => card.kind !== 'nothing' && !held.has(card.id))
    if (open.length < 2 || difficulty === 'hard' || !open.every((card) => (odds[card.id]?.share ?? 1) < 0.05)) return null
    const noes = open.map((card) => new Set(previewOf(view, [card.id]).odds.filter((o) => !o.government).map((o) => o.polity)))
    const every = [...(noes[0] ?? [])].filter((id) => noes.every((set) => set.has(id)))
    return every.length === 0 ? null : every
  }, [cards, held, difficulty, odds, view])
  const historyStands = useMemo(() => {
    if (onlyNothing) return null
    const names = cardsOn(view)
      .filter((card) => card.history === true && card.failed !== true && card.kind === undefined && !cardAvailable(card, view.standing, view.founding, view.state))
      .map((card) => card.label)
    return names.length === 0 || cards.some((card) => card.history === true) ? null : names
  }, [view, cards, onlyNothing])
  const frugalNote = useMemo(() => {
    if (difficulty === 'hard') return false
    const franceAlone = (ids: readonly string[]): boolean => {
      const odds = previewOf(view, ids).odds
      return odds.some((o) => o.polity === 'fr' && !o.government) && !odds.some((o) => o.polity === 'de' && !o.government)
    }
    const debt = cards.filter((card) => (card.raise?.commonDebt ?? 0) > 0)
    return debt.some((card) => franceAlone([card.id])) || (debt.some((card) => selected.includes(card.id)) && franceAlone(selected))
  }, [difficulty, cards, view, selected])
  const shownGroups = useMemo(
    () => groups.map((g) => ({ ...g, cards: g.cards.filter((c) => c.id !== longShot?.id) })).filter((g) => g.cards.length > 0),
    [groups, longShot],
  )
  // Each key's price in support, in words, from the same preview as its odds (QUESTIONS #61).
  const optOutsTicked = useMemo(() => cards.filter((c) => c.optOuts !== undefined && selected.includes(c.id)).map((c) => c.id), [cards, selected])
  const prices = useMemo(
    () => Object.fromEntries(cards.map((card) => [card.id, card.kind === 'nothing' ? null : priceOf(view, card.id, card.optOuts === undefined ? optOutsTicked : [])])),
    [cards, view, optOutsTicked],
  )
  const debate = useMemo(() => {
    // The advisers argue about the euro's levers; before 1991, hard has the polls alone.
    if (difficulty !== 'hard' || view.founding !== null) return []
    const last = view.road.outcome.years.at(-1)
    const worstSpread = [...(last?.members ?? [])].sort((a, b) => b.spread - a.spread)[0]
    const worstJobless = [...(last?.members ?? [])].sort((a, b) => b.unemployment - a.unemployment)[0]
    const lines = treatyDebate(view.standing, preview.to, {
      year: stop.year,
      crisis: stop.crisis,
      spread: { member: memberName(worstSpread?.id ?? 'it'), value: worstSpread?.spread ?? 0 },
      unemployment: { member: memberName(worstJobless?.id ?? 'es'), value: worstJobless?.unemployment ?? 10 },
    })
    const pro = lines.find((line) => line.side === 'for')
    const con = lines.find((line) => line.side === 'against' && line.adviser !== pro?.adviser)
    return [pro, con].filter((line) => line !== undefined)
  }, [difficulty, view, preview.to, stop])

  const supportNow = unionSupport(view.state.support)
  const supportAfter = useMemo(() => {
    const after: Record<string, number> = { ...view.state.support } as Record<string, number>
    for (const o of preview.odds) after[o.polity] = o.supportAfter
    return unionSupport(after)
  }, [view.state.support, preview.odds])

  const proposesNothing = selected.length === 0 || selected.every((id) => id === 'nothing')

  // The live projection: the worst slump to the horizon, with the ticked reforms and with nothing
  // (easy and medium; hard has the debate and the polls, like the governments).
  const yoursRoad = useMemo(
    () => (!projects ? null : proposesNothing ? nothingRoad : playEurope(decisionWith(run, { stop: stop.id, cards: selected }), horizon).outcome),
    [projects, proposesNothing, nothingRoad, run, stop.id, selected, horizon],
  )
  const peaks = useMemo(
    () => (yoursRoad === null || nothingRoad === null ? [] : peakRows(yoursRoad, nothingRoad, Math.max(1999, stop.year), horizon, 4)),
    [yoursRoad, nothingRoad, stop.year, horizon],
  )
  const moves = preview.odds.length > 0
  // "Propose nothing" is itself a card, so the empty key says so (judges, wave 3).
  // "Confirm" said nothing of what it did (tester round 7): a card that goes to no vote is decided at once.
  // "The law" for a treaty's stop read wrong (tester round 7): only a treaty is named; the rest goes to the Council.
  const label = selected.length === 0 ? 'Pick a card, or Propose nothing' : proposesNothing ? 'Propose nothing' : !moves ? 'Decide it: no vote' : preview.treaty ? 'Propose the treaty' : 'Put it to the Council'
  // The package's own odds beside the key that proposes it (tester round 10: each card read ">95 %" alone, the
  // package "<5 %" in a small meter, and the vote failed): said where the decision is made (QUESTIONS #74).
  const packageShare = difficulty === 'hard' ? pollsOf(view, run.seed, selected) : preview.passes
  const lawsStand = preview.treaty && preview.odds.length > 0 && preview.odds.every((o) => o.government) && selected.some((id) => odds[id]?.word.startsWith('a law') === true)
  const packageOdds =
    selected.filter((id) => id !== 'nothing').length < 2
      ? ''
      : `The package ${difficulty === 'hard' ? `polls about ${oddsFigure(packageShare)}` : `passes: ${oddsFigure(packageShare)}`}${lawsStand ? '; its laws stand if only the treaty falls' : ''}. `
  const caption = onlyNothing
    ? `Nothing else is on the table in ${stop.year}.`
    : selected.length === 0
      ? null
      : proposesNothing
        ? 'No vote to lose.'
        : !moves
          ? 'Nothing to ratify.'
          : `${packageOdds}${preview.treaty ? 'Then every country ratifies it, or not.' : 'Then the Council votes.'}`
  const advisedNames = cardsOf(stop)
    .filter((card) => advised.includes(card.id))
    .map((card) => (POLITIES.some((p) => card.label.startsWith(p.name)) ? card.label : card.label.charAt(0).toLowerCase() + card.label.slice(1)))
  const shown = difficulty === 'hard' ? pollsOf(view, run.seed, selected) : preview.passes
  // Short: on a phone the reforms are the first thing to act on (judges, wave 3); "Pick one" says the rest.
  // Every card but "Propose nothing" held by a recent refusal: the table says why, as an empty one does
  // (tester round 6: the 2024 table showed one disabled card and no reason).
  const allHeld = !onlyNothing && cards.every((card) => card.kind === 'nothing' || held.has(card.id))
  const topLine = allHeld
    ? `${nothingLeftLine(view).replace('Nothing is left to sign. Propose nothing, and the years go on.', 'Nothing else is on offer.')} What was refused waits its turn.`
    : onlyNothing
    ? stop.crisis
      ? 'Every answer on offer is already in force: your Europe meets this crisis with what it built.'
      : nothingLeftLine(view)
    : exclusive.size > 0
      ? 'Sign one or more reforms; under “Pick one”, only one.'
      : 'Sign one or more reforms. Each costs support.'
  return (
    <section data-screen="cards" data-choice={stop.id} data-only-nothing={onlyNothing || undefined} className="eu-wide eu-ck">
      <div className="ck-sit grid gap-2">
        <Top year={String(stop.year)} kicker={titleOf(view)} line={topLine} />
        <NowPlate outcome={view.road.outcome} year={stop.year - 1} folded />
      </div>

      {fork !== null ? (
        <ForkPlate fork={fork} />
      ) : (
        peaks.length > 0 && horizon > stop.year && <ProjectionPlate rows={peaks} horizon={horizon} ticked={!proposesNothing} />
      )}

      <section className="in-plate in-plate--deck in-plate--screws ck-res eu-res" aria-label="Support and the vote" data-reserves="">
        <h2 className="ck-res-title">Support and the vote</h2>
        <SupportGauge value={supportAfter} before={supportNow} />
        <SovereigntyGauge architecture={preview.to} founding={preview.foundingTo ?? view.founding} />
        <Meter
          name="Ratification"
          value={moves ? Math.min(95, Math.max(5, shown * 100)) : 0}
          segments={12}
          colour={oddsState(shown)}
          read={
            !moves ? (
              'no vote'
            ) : difficulty === 'hard' ? (
              <span data-polls>polls: about {oddsFigure(shown)}</span>
            ) : (
              <span data-odds>passes: {oddsFigure(shown)}</span>
            )
          }
        />
        {!onlyNothing && view.window.kinds.length > 0 && (
          // Why the same card is cheap in one crisis and dear in the next (tester round 8: reinsurance ">95 %" in 2020, "<5 %" in 2022).
          <p className="eu-res-note" data-window-note>
            {view.window.blamed ? 'Blamed on some members: money pooled here costs more support.' : 'No one is blamed here: pooled answers cost less support.'}
          </p>
        )}
        {!onlyNothing && (
          <p className="eu-res-note" data-stages-note>
            A law needs the Council; a treaty needs every government, then every country. If only the treaty falls, its laws stand. A no costs support.
          </p>
        )}
        <ByCountry support={view.state.support} />
      </section>

      <section className="in-plate in-plate--deck eu-deck" aria-label="The reforms on the table">
        {difficulty === 'easy' && !onlyNothing && (
          <p data-adviser-line className="eu-adviser">
            {/* The cards' own names, quoted: "sign propose nothing" read as broken English (tester round 7). */}
            The adviser: <b>{advisedNames.length === 0 ? 'propose nothing.' : `pick ${advisedNames.map((name) => `“${name}”`).join(advisedNames.length > 2 ? ', ' : ' and ').replace(/, ([^,]*)$/, ' and $1')}.`}</b>
          </p>
        )}
        {/* Said once, where the odds are: a vote is a draw on them, so a long shot can pass and a safe bet fail. */}
        {!onlyNothing && (
          <p data-draw-note className="eu-draw-note">
            A long shot can pass and a safe bet can fail.{projections !== null && ' The line under a card weighs your package with it against history’s choice.'}
          </p>
        )}
        {historyStands !== null && (
          // 2020 with no "What history chose" card (tester round 11): history's recovery fund was off the table because
          // the road's 2008 common stimulus already borrowed together. Said, with what stands (QUESTIONS #76).
          <p data-history-stands className="eu-draw-note">
            {`History’s choice here is already in force on your road: ${listNames(historyStands.map((name) => `“${name}”`))}.`}
          </p>
        )}
        {frugalNote && (
          // France refusing Eurobonds and common investment (tester round 11): the model's reason, and history's.
          <p data-frugal-note className="eu-draw-note">
            In history Germany, the Netherlands and the other “frugal” members refused common debt and France pushed for it. The model’s governments follow their peoples’ support, and France’s people are the warier of giving up sovereignty.
          </p>
        )}
        {blockedBy !== null && (
          <p data-blocked-note className="eu-draw-note">
            {view.stop.year >= 1991 && blockedBy.every((id) => canStayOut(view.state, id))
              ? // Tester round 11: 2024 read "every reform <5 %" with no way round. A no from a member that may stay out is
                // answered with an opt-out: the others go ahead, as they did without Britain in 1992 and 2012 (QUESTIONS #76).
                `Every reform here meets a no known in advance: ${listNames(blockedBy.map((id) => `${PolityName(id)}’s government`))}. Propose it anyway and answer the no with an opt-out: the others go ahead, ${listNames(blockedBy.map(PolityName))} ${blockedBy.length === 1 ? 'stays' : 'stay'} out.`
              : `Every reform here meets a no known in advance: ${listNames(blockedBy.map((id) => `${PolityName(id)}’s government`))}. A no costs support, and the reform then waits several years.`}
          </p>
        )}
        {shownGroups.map((group) => (
          <div key={group.id} className="eu-keygroup" data-pick={group.id === 'nothing' ? 'nothing' : exclusive.size === 0 ? undefined : group.pickOne ? 'one' : 'any'}>
            {group.id === 'nothing' && shownGroups.length > 1 && <p className="eu-keygroup-head">Or</p>}
            {exclusive.size > 0 && group.id !== 'nothing' && (
              <p className="eu-keygroup-head">
                {group.pickOne ? (
                  <>
                    <span className="eu-keycap-led eu-keycap-led--round eu-keygroup-led" aria-hidden="true" />
                    Pick one
                  </>
                ) : (
                  <>
                    <span className="eu-keycap-led eu-keygroup-led" aria-hidden="true" />
                    Pick any
                  </>
                )}
              </p>
            )}
            <div className="eu-keys">
              {group.cards.map((card) => (
                <ReformKey
                  key={card.id}
                  card={card}
                  chosen={selected.includes(card.id)}
                  exclusive={exclusive.has(card.id)}
                  advised={advised.includes(card.id)}
                  odds={odds[card.id] ?? null}
                  projection={shared.stake !== null ? null : (projections?.[card.id] ?? null)}
                  price={prices[card.id] ?? null}
                  risk={shared.risk !== null ? null : (risks[card.id] ?? null)}
                  upside={shared.upside !== null ? null : (upsides[card.id] ?? null)}
                  held={held.has(card.id)}
                  onToggle={() => onSelect(toggleCard(stop, selected, card.id))}
                />
              ))}
            </div>
          </div>
        ))}
        {longShot !== null && (
          // The federal road stays open in one line, not a full card at "<5 %" on every table (tester round 10).
          <p className="eu-draw-note" data-union-long-shot>
            <button type="button" className="eu-link" onClick={() => onSelect(toggleCard(stop, selected, longShot.id))}>
              {`Put “${longShot.label}” on the table anyway`}
            </button>{' '}
            (passes: {oddsFigure(odds[longShot.id]?.share ?? 0)}; every people must say yes)
          </p>
        )}
        {debate.length > 0 && (
          <ul className="eu-debate">
            {debate.map((line) => (
              <li key={line.adviser} data-adviser={line.adviser}>
                <b>{line.label}:</b> {line.line}
              </li>
            ))}
          </ul>
        )}
        {/* Below the cards: it follows the selection, and a note above them moved the cards under a tap (tester round 9). */}
        {!onlyNothing && (shared.risk !== null || shared.upside !== null || (shared.stake !== null && /^(At stake|Long run)/.test(shared.stake))) && (
          <p data-shared-outlook className="eu-draw-note">
            Every key here: {[shared.stake !== null && /^(At stake|Long run)/.test(shared.stake) ? shared.stake : null, shared.upside, shared.risk].filter((l) => l !== null).map((l, i) => (i === 0 ? l! : l!.charAt(0).toLowerCase() + l!.slice(1))).join('; ')}.
          </p>
        )}
        {/* In the flow, under the last card: a bar stuck to the screen's foot always sat over one (judges, wave 3). */}
        <div className="eu-commit">
          <Primary onClick={() => onPropose(selected)} disabled={selected.length === 0}>
            {label}
          </Primary>
          {caption !== null && <p className="eu-commit-read">{caption}</p>}
          {/* The band game stays reachable once the cards are open (tester round 9: gone after "Choose the response"). */}
          {PROLOGUE[stop.id] !== undefined && !(PROLOGUE[stop.id]!.chapter === 'ems' && view.facts.money === 'single') && (
            <p className="text-center">
              <Link to={`/campaign/prologue/${PROLOGUE[stop.id]!.chapter}`} data-play-prologue-cards={PROLOGUE[stop.id]!.chapter} className="eu-link">
                {PROLOGUE[stop.id]!.line}
              </Link>
            </p>
          )}
          {PROLOGUE[stop.id] !== undefined && <BandCarried chapter={PROLOGUE[stop.id]!.chapter} />}
        </div>
      </section>
    </section>
  )
}

// ---------------------------------------------------------------- 3. the ratification

const REMEDY: Readonly<Record<OnRefusal, { readonly label: string; readonly line: string }>> = {
  abandon: { label: 'Give up', line: 'The treaty is dropped. Nothing changes.' },
  revote: { label: 'Vote again next year', line: 'A smaller treaty.' },
  optOut: { label: 'Grant an opt-out', line: 'The treaty passes; those who said no stay out of it.' },
}

/**
 * What the second vote puts (QUESTIONS #59): the package without the card
 * its refusers objected to most, or the same treaty made modest and sent to
 * the parliaments (the Constitution, then Lisbon). The same text again is
 * never offered: the people who said no would say it again.
 */
function remedyLine(id: OnRefusal, step: RoadStep, stop: EuropeStop, signed: readonly string[] = []): string {
  if (id === 'optOut') {
    // A country that already keeps its currency stays out of the rest too: "Grant an opt-out" read as the
    // same opt-out offered twice (tester round 5).
    // Or an opt-out written into this very treaty (tester round 6: "Opt-outs for London and Copenhagen" signed,
    // then Denmark's opt-out asked again).
    const written = cardsOf(stop).filter((c) => c.optOuts !== undefined && signed.includes(c.id)).flatMap((c) => c.optOuts ?? [])
    const held = step.result.blockers.filter((p) => written.includes(p) || step.before.optOuts.some((o) => o.polity === p && o.lever === 'nationalCurrency'))
    if (held.length > 0 && held.length === step.result.blockers.length) {
      const names = held.map(PolityName)
      return `${names.join(' and ')} already ${names.length === 1 ? 'keeps its' : 'keep their'} currency; the treaty passes and ${names.length === 1 ? 'it stays' : 'they stay'} out of the rest of it too.`
    }
  }
  if (id !== 'revote') return REMEDY[id].line
  const offer = revoteOffer(step)
  if (offer === null) return REMEDY.revote.line
  if (offer.dropped === null) return 'The same reforms as a modest treaty, through the parliaments.'
  const card = cardsOf(stop).find((c) => c.id === offer.dropped)
  return `Without ${card === undefined ? 'the part refused' : `“${card.label}”`}: what the no objected to.`
}


/**
 * Why there is no second vote, and what would open one (QUESTIONS #59): the
 * year it may be put again, an opt-out, and the support each refuser needs.
 */
function closedLine(step: RoadStep): string {
  const { opens, needs } = reopeningOf(step)
  const support = needs.length === 1 ? ` or support of ${Math.ceil(needs[0]!.support)} in ${PolityName(needs[0]!.polity)}` : needs.length > 1 ? ' or more support where it was refused' : ''
  return `No second vote: the same text would meet the same no. It can return in ${opens}, or sooner with a crisis${support}.`
}

const METHOD: Readonly<Record<string, string>> = { parliament: 'Parliament', referendum: 'Referendum', council: 'Council' }

function VoteScreen({
  stop,
  run,
  onDecide,
}: {
  readonly stop: EuropeStop
  readonly run: EuropeRun
  readonly onDecide: (remedy: OnRefusal | null) => void
}) {
  const vote = useMemo(() => voteAt(run, stop.id), [run, stop.id])
  const decided = run.decisions.find((d) => d.stop === stop.id)?.onRefusal
  const [remedy, setRemedy] = useState<OnRefusal | null>(null)
  if (vote === null) return null
  const { step, depth } = vote
  const passed = step.result.passed
  // A treaty a government would not sign was never put to its peoples: the noes are the governments' (tester round 9:
  // "Ireland's voters and The Netherlands's voters said no" over rows reading "Signs" and "Not reached").
  const govRefused = step.result.treaty && step.result.votes.some((v) => !v.government)
  const noes = step.result.votes.filter((v) => (govRefused ? !v.government : !v.yes)).sort((a, b) => b.cost - a.cost)
  const blocker = noes[0]
  const nameOf = (v: (typeof noes)[number]): string => {
    const name = PolityName(v.polity)
    const own = /s$/.test(name) ? `${name}’` : `${name}’s`
    return !v.government ? `${own} government` : v.method === 'parliament' ? `${own} parliament` : v.method === 'referendum' ? `${own} voters` : name
  }
  const who = noes.length <= 2 ? noes.map(nameOf).join(' and ') : `${noes.slice(0, -1).map(nameOf).join(', ')} and ${nameOf(noes.at(-1)!)}`
  const line = passed
    ? step.result.treaty
      ? 'Ratified by every country.'
      : 'Passed in the Council.'
    : blocker === undefined
      ? 'It did not pass.'
      : // Who said no: a government that would not sign, its parliament, or its voters (tester round 7: "Britain said no:
        // its people…" when its government refused).
        refusalLink(nameOf(blocker), blocker.cost, step.before.support[blocker.polity] ?? 0, depth, stop.year, who, PolityName(blocker.polity))
  const why = typeof line === 'string' ? line : line.text
  const choosing = !passed && decided === undefined
  const options = remedies(step)
  // One way left (give up): a plain key, not a radio list of one under a disabled button (tester round 5).
  const onlyOne = choosing && options.length === 1
  // Each vote counted in countries: the East is ten, Belgium carries Luxembourg (tester round 5: "12 of 12" after 2004).
  const yes = step.result.votes.filter((v) => v.yes).reduce((n, v) => n + seatsOf(v.polity), 0)
  const all = step.result.votes.reduce((n, v) => n + seatsOf(v.polity), 0)
  const rows = step.result.votes.length
  const yesRows = step.result.votes.filter((v) => v.yes).length
  // A treaty's two stages (QUESTIONS #59): every government signs, then every country ratifies.
  const refusedBy = step.result.votes.filter((v) => !v.government).length
  const stages = step.result.treaty
    ? refusedBy > 0
      ? { council: `${refusedBy} government${refusedBy === 1 ? '' : 's'} refused to sign.`, ratification: 'Not reached.' }
      : {
          council: 'Every government signed.',
          // Counted in the rows shown (tester rounds 9 and 11: "6 of 6 countries ratified" over five rows, even with
          // "Belgium's row counts Luxembourg" beside it); the countries the rows carry are said after (QUESTIONS #76).
          ratification: `${yesRows} of ${rows} ratified${all !== rows ? ` (${all} countries: ${step.result.votes.some((v) => v.polity === 'be') ? 'Belgium’s row carries Luxembourg' : ''}${step.result.votes.some((v) => v.polity === 'be') && step.result.votes.some((v) => v.polity === 'east') ? ', ' : ''}${step.result.votes.some((v) => v.polity === 'east') ? 'the East’s carries ten' : ''})` : ''}.`,
        }
    : null
  // A treaty a government would not sign never reached its peoples: the rows say who signed, not how
  // a referendum that was never held went (tester round 5).
  const signing = step.result.treaty && refusedBy > 0
  // Members who do not vote on the euro area's own measures, named: Britain vanished from the 2008,
  // 2010 and 2020 votes and came back in 2024 without a word (tester round 5).
  const absent = step.result.votes.length === 0 ? [] : step.before.members.filter((id) => !step.result.votes.some((v) => v.polity === id))
  const offersRevote = remedies(step).includes('revote')
  return (
    <section data-screen="vote" data-passed={passed} className="eu-screen">
      <Top year={String(stop.year)} kicker={step.result.treaty ? 'The ratification' : 'The Council votes'} line={why} />
      <section className="in-plate in-plate--screws eu-plate eu-vote-plate" aria-label={`${yes} of ${all} said yes`}>
        <span className={passed ? 'eu-stamp eu-stamp--yes' : 'eu-stamp eu-stamp--no'}>{passed ? (step.result.treaty ? 'Ratified' : 'Passed') : 'Rejected'}</span>
        {stages !== null && (
          <ol data-stages className="eu-stages">
            <li data-stage="council" data-ok={refusedBy === 0}>
              <b>1. The governments.</b> {stages.council}
            </li>
            <li data-stage="ratification" data-ok={passed} data-reached={refusedBy === 0}>
              <b>2. The countries.</b> {stages.ratification}
            </li>
          </ol>
        )}
        {step.laws !== undefined && step.laws.length > 0 && (
          <p data-laws className="eu-vote-absent">
            {`The Council passes what needs no treaty: ${cardsOf(stop)
              .filter((c) => step.laws!.includes(c.id))
              .map((c) => `“${c.label}”`)
              .join(', ')}.`}
          </p>
        )}
        <ul data-votes className="eu-votes">
          {step.result.votes.map((v) => {
            const ok = signing ? v.government : v.yes
            return (
              <li key={v.polity} data-vote={v.polity} data-yes={ok}>
                <span className="eu-vote-name">{rowName(PolityName(v.polity))}</span>
                <Led state={ok ? 'good' : 'bad'} />
                <span className={ok ? 'eu-vote-word text-good' : 'eu-vote-word text-bad'}>{signing ? (ok ? 'Signs' : 'Refuses') : ok ? 'Yes' : 'No'}</span>
                <span className="eu-vote-how">{signing || (step.result.treaty && !v.government) ? 'Government' : METHOD[v.method]}</span>
              </li>
            )
          })}
        </ul>
        {absent.length > 0 && (
          <p data-absent className="eu-vote-absent">
            {`Not voting, outside the euro: ${absent.map(polityName).map((n) => rowName(n)).join(', ')}.`}
          </p>
        )}
      </section>
      {!passed && (
        <p data-defeat className="eu-defeat">
          {`The defeat costs support: −${SUPPORT.defeat.refusers} where the no won, −${SUPPORT.defeat.everyone} everywhere else.`}
        </p>
      )}
      {choosing && !onlyOne && (
        <div className="grid gap-2">
          {options.map((id) => (
            <button key={id} type="button" data-option={id} data-remedy={id} aria-pressed={remedy === id} onClick={() => setRemedy(id)} className="eu-choice">
              <Led state={remedy === id ? 'good' : 'watch'} />
              <span className="eu-choice-name">{REMEDY[id].label}</span>
              <span className="eu-choice-line">{remedyLine(id, step, stop, run.decisions.find((d) => d.stop === stop.id)?.cards ?? [])}</span>
            </button>
          ))}
          {!offersRevote && (
            <p data-revote-closed className="eu-defeat">
              {closedLine(step)}
            </p>
          )}
        </div>
      )}
      {onlyOne && (
        <p data-revote-closed className="eu-defeat">
          {closedLine(step)}
        </p>
      )}
      <Primary onClick={() => onDecide(onlyOne ? 'abandon' : choosing ? remedy : null)} disabled={choosing && !onlyOne && remedy === null}>
        {onlyOne ? 'Drop the treaty, and go on' : choosing ? (remedy === null ? 'Choose what to do' : 'Decide') : 'See what changes'}
      </Primary>
    </section>
  )
}

// ---------------------------------------------------------------- consequences, named (QUESTIONS #61)

/**
 * One consequence tied to the choice that made it: a lamp and its word, the
 * choice by name, then what moved against the same road without it.
 */
/** The words of a row against history's choice; a no's row says what the no did, not "Better" under "What the no cost". */
const TIED_WORDS = { better: 'Better', worse: 'Worse', same: 'Same' } as const
export const REFUSAL_WORDS = { better: 'Spared you', worse: 'Cost you', same: 'Little' } as const

function TiedRow({
  lead,
  text,
  word,
  deck = false,
  words = TIED_WORDS,
}: {
  readonly lead: string
  readonly text: string
  readonly word: 'better' | 'worse' | 'same'
  readonly deck?: boolean
  readonly words?: Readonly<Record<'better' | 'worse' | 'same', string>>
}) {
  const good = word === 'better'
  const state = word === 'same' ? 'watch' : good ? 'good' : 'bad'
  return (
    <p data-tied={word === 'same' ? 'same' : good ? 'good' : 'bad'} className={deck ? 'eu-tied eu-tied--deck' : 'eu-tied'}>
      <span className="eu-tied-state">
        <Led state={state} />
        <span className={deck || word === 'same' ? 'eu-tied-word' : good ? 'eu-tied-word text-good' : 'eu-tied-word text-bad'}>{words[word]}</span>
      </span>
      <span>
        <b className="eu-tied-lead">{lead}.</b> {text}
      </span>
    </p>
  )
}


/**
 * What the chart leaves out, said where the years show it (tester round 10: West Germany at 2 % jobless and France
 * at 4 % inflation in 1951; Denmark and Ireland joining in 1973 and never in the table; Sweden missing from 1995).
 * The model's misses, labelled, not bent (QUESTIONS #74).
 */
export function modelNote(from: number, to: number): string | null {
  const covers = (year: number): boolean => from <= year && to >= year
  if (from < 1956) return 'The model starts every economy in a calm 1950: West Germany’s post-war joblessness (near 10 %) and France’s 1951 inflation (above 15 %) are not in it.'
  if (covers(1973)) return 'Denmark and Ireland vote and count in support; the chart draws Ireland inside “Belgium and the rest”, and the model has no Danish economy.'
  if (covers(1995)) return 'Austria and Finland join in 1995; Sweden, which joined too, is not in the model.'
  return null
}

/** What the British voted, between the 2016 stop and the next, with the model's reason (QUESTIONS #74). */
function britishVerdict(run: EuropeRun, nextYear: number, from: number): string {
  const to = Math.min(nextYear - 1, LAST_YEAR)
  const road = playEurope(run, to)
  const voted = road.final.exitVoted.uk
  const supportIn = (year: number): number => Math.round(road.support.find((s) => s.year === year)?.support.uk ?? road.final.support.uk ?? 0)
  // "2019: Britain votes to stay" on the 2016 screen (tester round 11): a result told before its year. A vote held in
  // the stop's own year is told; one in the years ahead is announced, and the years' screen tells it in its year
  // (QUESTIONS #76).
  if (voted !== undefined && voted - 1 > from && voted - 1 <= to) {
    return `The British vote comes in the years ahead: in the model a people votes on leaving once its support has stayed under ${SUPPORT.exitTrigger} for ${EXIT_LOW_YEARS} years (${supportIn(from)} in ${from}). The years show it.`
  }
  if (voted !== undefined && voted - 1 >= from && voted - 1 <= to) {
    const year = voted - 1
    return road.final.left.includes('uk')
      ? `${year}: Britain votes to leave. Its support had stayed under ${SUPPORT.exitTrigger} for ${EXIT_LOW_YEARS} years (${supportIn(year)} that year).`
      : `${year}: Britain votes to stay. Its support had fallen under ${SUPPORT.exitTrigger}, but not far enough for leave to win (${supportIn(year)} that year).`
  }
  return `No British vote before ${to + 1}: support never stays under the model’s line of ${SUPPORT.exitTrigger} for ${EXIT_LOW_YEARS} years running (${supportIn(to)} in ${to}).`
}

// ---------------------------------------------------------------- 4. the immediate effect

/** The support the effect screen of a stop reads: before the vote and after it (or the year's, without one). */
function effectSupport(
  run: EuropeRun,
  stop: EuropeStop,
): { readonly before: number; readonly after: number; readonly beforeBy: Readonly<Partial<Record<PolityId, number>>>; readonly afterBy: Readonly<Partial<Record<PolityId, number>>> } {
  const step = voteAt(run, stop.id)?.step
  const road = playEurope(run, stop.year)
  const now = stop.year < 1991 ? (road.founding?.final ?? road.final) : road.final
  const beforeBy = step?.before.support ?? now.support
  const afterBy = step?.after.support ?? now.support
  return { before: unionSupport(beforeBy), after: unionSupport(afterBy), beforeBy, afterBy }
}

/** The people whose support moved most between two readings, in the direction of the union's (tester round 6: "−5 over the years" with no reason). */
function moverOf(from: Readonly<Partial<Record<PolityId, number>>>, to: Readonly<Partial<Record<PolityId, number>>>, sign: number): PolityId | null {
  let best: { id: PolityId; change: number } | null = null
  for (const id of Object.keys(to) as PolityId[]) {
    const change = (to[id] ?? 0) - (from[id] ?? to[id] ?? 0)
    if (Math.sign(change) !== sign) continue
    if (best === null || Math.abs(change) > Math.abs(best.change)) best = { id, change }
  }
  return best === null || Math.abs(best.change) < 2 ? null : best.id
}

/** "+2" or "−8": a signed whole number with a true minus. */
const signedWhole = (n: number): string => `${n > 0 ? '+' : '−'}${Math.abs(n)}`

function EffectScreen({ stop, run, onNext }: { readonly stop: EuropeStop; readonly run: EuropeRun; readonly onNext: () => void }) {
  const decision = run.decisions.find((d) => d.stop === stop.id)
  const vote = useMemo(() => voteAt(run, stop.id), [run, stop.id])
  const road = useMemo(() => playEurope(run, stop.year), [run, stop.year])
  const index = run.decisions.findIndex((d) => d.stop === stop.id)
  // The road's words (tester round 7: "+ A euro in a bank is safe everywhere." on a road without the euro).
  const words = useMemo(() => wordsOn(viewOfDecision(run, index), stop), [run, index, stop])
  const signed = cardsOf(stop).filter((card) => decision?.cards.includes(card.id) === true && card.kind !== 'nothing').map(words)
  const lines: string[] = []
  /** What each signed reform brings, now that it is won: the reward comes first (BRIEF: an immediate reaction). */
  const gains: Array<{ readonly id: string; readonly when: string; readonly brings: string }> = []
  const step = vote?.step
  const voted = (c: ReformCard): boolean => c.raise !== undefined || c.cap !== undefined || c.found !== undefined || c.adoptsMajority === true || c.social !== undefined
  if (step !== undefined) {
    if (step.passed) {
      for (const card of signed.filter(voted)) {
        const from = card.effective ?? stop.effective ?? stop.year
        gains.push({ id: card.id, when: card.label.includes(String(from)) ? card.label : from > stop.year + 1 ? `${card.label}, from ${from}` : `${card.label}, in force`, brings: card.brings })
      }
      if (step.granted.length > 0) lines.push(`${listNames(step.granted.map(PolityName))} ${step.granted.length === 1 ? 'stays' : 'stay'} out of it.`)
    } else if (step.laws !== undefined && step.laws.length > 0) {
      // The laws stood in the Council although the treaty fell (QUESTIONS #69): won, and said so.
      for (const card of signed.filter((c) => step.laws!.includes(c.id))) {
        const from = card.effective ?? stop.effective ?? stop.year
        gains.push({ id: card.id, when: card.label.includes(String(from)) ? card.label : from > stop.year + 1 ? `${card.label}, from ${from}` : `${card.label}, in force`, brings: card.brings })
      }
    }
    // The central bank's decisions stand whatever the vote on the rest (QUESTIONS #76).
    if (!step.passed && step.decreed !== undefined) {
      for (const card of signed.filter((c) => step.decreed!.includes(c.id))) gains.push({ id: card.id, when: `${card.label}, in force`, brings: card.brings })
    }
    if (step.decreed !== undefined && step.decreed.length > 0) lines.push('The ECB decided it: a central bank’s decision goes to no vote of governments or peoples, and each people still feels what it costs.')
    if (!step.passed && step.laws !== undefined && step.laws.length > 0 && !(decision?.onRefusal === 'revote' && revoteOffer(step) !== null)) {
      lines.push('The treaty falls; its laws stand in the Council.')
    } else if (step.passed) {
      // said above
    } else if (decision?.onRefusal === 'revote' && revoteOffer(step) !== null) {
      const offer = revoteOffer(step)!
      const card = cardsOf(stop).find((c) => c.id === offer.dropped)
      lines.push(card === undefined ? `A second vote in ${stop.year + 1}, as a modest treaty.` : `A second vote in ${stop.year + 1}, without “${card.label}”.`)
    } else if (decision?.onRefusal === 'optOut' && step.granted.length === 0 && secondVoteOf(run, stop.id) !== null) {
      lines.push(`A second vote in ${stop.year + 1}, with guarantees for those who said no.`)
    } else {
      lines.push(`The treaty is dropped. It can return in ${reopeningOf(step).opens}, or sooner if something changes.`)
    }
    if (!step.passed) lines.push(`The defeat’s share of it: −${SUPPORT.defeat.refusers} where the no won, −${SUPPORT.defeat.everyone} elsewhere; the figure above weighs each people by size.`)
  }
  // A card that goes to no vote is decided as soon as it is signed: "Admit them in 2004", "A third
  // programme", "Let the British decide" were never acknowledged (test round 4).
  // An opt-out lives with its treaty: a fallen 1992 treaty left "Opt-outs for London and Copenhagen: decided"
  // (tester round 10, QUESTIONS #74).
  for (const card of signed.filter((c) => !voted(c))) {
    if (card.optOuts !== undefined && step !== undefined && !step.passed) lines.push(`${card.label}: they fall with the treaty.`)
    else gains.push({ id: card.id, when: `${card.label}: decided`, brings: card.brings })
  }
  // The British question answered on the screen after it (tester round 10: "Let the British decide", then no screen
  // told the result). The years to the next stop depend on nothing decided later, so the vote is known now.
  const british = useMemo(() => (stop.id === 'brexit' ? britishVerdict(run, nextStop(run)?.stop.year ?? LAST_YEAR + 1, stop.year) : null), [run, stop])
  if (british !== null) lines.push(british)
  // "Britain joined with no British vote" (tester round 10): the model's simplification, said where it happens.
  if (signed.some((card) => card.admitAt?.uk !== undefined))
    lines.push('In the model, Britain’s entry goes to no British vote: its government’s yes is taken as given. In history, Parliament voted the 1972 entry and a 1975 referendum kept it.')
  if (lines.length === 0 && gains.length === 0) lines.push('You proposed nothing: Europe meets what comes with what it has.')
  // What the decision made here is worth against history's choice, history after: the figure the final screen will
  // count for this stop, the same arithmetic as the key before the vote (QUESTIONS #67).
  const next = useMemo(() => nextStop(run)?.stop.year ?? Number.POSITIVE_INFINITY, [run])
  const tied = useMemo(() => choiceLine(run, index, next), [run, index, next])
  // The second vote the player asked for, shown here, where it was asked (tester round 7: "Vote again next year",
  // then "Decide", and its result only in a later summary).
  const second = useMemo(() => secondVoteOf(run, stop.id), [run, stop.id])
  // What the no cost, against the package passing (QUESTIONS #69): beside the score, never in it.
  const refusal = useMemo(() => refusalLine(run, index), [run, index])
  const { before, after } = effectSupport(run, stop)
  // What the player last saw: the previous stop's effect screen (the years and a second vote move support in between).
  const previous = EUROPE_STOPS.find((s) => s.id === run.decisions[index - 1]?.stop)
  const last = previous === undefined ? null : effectSupport(run, previous)
  const seen = last === null ? before : last.after
  const { beforeBy } = effectSupport(run, stop)
  // After a second vote the gauges read the road through its year: coal and steel won in 1951 read "None yet"
  // under a "passes" (tester round 8).
  const settled = useMemo(() => (second !== null && second.passed ? playEurope(run, second.year) : road), [second, run, road])
  const standing = standingOf(settled)
  const founding = stop.year < 1991 ? (settled.founding?.standing ?? null) : null
  // From the figures the odometer shows, rounded once: 74 to 76 read "rises by 3" when the
  // differences were rounded apart from the levels (tester round 5).
  const mine = Math.round(after) - Math.round(before)
  const net = Math.round(after) - Math.round(seen)
  const years = net - mine
  // The net change since the player last saw the figure, and its two parts (test round 4: "+2 by your choice" under a 75 that became 70).
  const headline =
    years === 0 || previous === undefined
      ? mine === 0
        ? 'Support holds.'
        : mine < 0
          ? `Support falls by ${-mine}.`
          : `Support rises by ${mine}.`
      : net === 0
        ? `Support holds since ${previous.year}.`
        : `Support ${net < 0 ? 'falls' : 'rises'} by ${Math.abs(net)} since ${previous.year}.`
  return (
    <section data-screen="effect" className="eu-screen">
      <Top year={String(stop.year)} kicker="What changes now" line={<span data-effect-line>{headline}</span>} />
      <section className="in-plate in-plate--screws eu-plate" aria-label="The support of the peoples, now">
        <span className="in-label">Support of the peoples</span>
        <div className="eu-big">
          <span className="in-num">
            <Odometer from={previous === undefined ? before : seen} to={after} decimals={0} />
          </span>
          <Verdict state={supportState(after)} word={supportWord(after)} />
        </div>
        {(mine !== 0 || (years !== 0 && previous !== undefined)) && (
          <p data-support-parts className="eu-parts">
            {years !== 0 && previous !== undefined && (
              <span className="eu-delta eu-delta--same">
                {(() => {
                  const who = last === null ? null : moverOf(last.afterBy, beforeBy, Math.sign(years))
                  return `${signedWhole(years)} over the years${who === null ? '' : `, most in ${polityName(who) === 'the East' ? 'the East' : PolityName(who)}`}`
                })()}
              </span>
            )}
            {mine !== 0 && <span className="eu-delta">{`${signedWhole(mine)} by your choice`}</span>}
          </p>
        )}
      </section>
      <ul data-effects className="eu-effects">
        {gains.map((gain) => (
          <li key={gain.id} data-gain={gain.id}>
            {/* What the card does, not a verdict: a green "+" here, then "Worse" below, read as two answers (tester round 10). */}
            <span className="font-semibold">{gain.when}.</span> <span className="text-ink-soft">{gain.brings}</span>
          </li>
        ))}
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {second !== null && <SecondVoteNote vote={second} />}
      {tied !== null && (
        <section data-immediate className="in-plate eu-plate eu-because" aria-label="Your choice against history's">
          <h2 className="eu-plate-title">
            Against history’s choice <span className="eu-because-against">{/* The final screen's row for this stop, the same whole figure (tester round 8: +68 here, +67 there). */}
            {tied.reading.same || wholePoints(tied.reading.points) === 0 ? 'nothing to count' : `${signedWhole(wholePoints(tied.reading.points))} on your final score`}</span>
          </h2>
          <TiedRow lead={tied.lead} text={tied.text} word={tied.word} />
        </section>
      )}
      {refusal !== null && (
        <section data-refusal className="in-plate eu-plate eu-because" aria-label={refusalTitle(refusal.word)}>
          <h2 className="eu-plate-title">
            {refusalTitle(refusal.word)} <span className="eu-because-against">{refusalFigure(refusal.points)}</span>
          </h2>
          {/* "What the no cost · Better" (tester round 10): the no's row says what the no did, in its own words. */}
          <TiedRow lead={refusal.lead} text={refusal.text} word={refusal.word} words={REFUSAL_WORDS} />
        </section>
      )}
      <div className="in-plate eu-plate">
        <SovereigntyGauge architecture={standing} founding={founding} />
        <BalassaGauge architecture={standing} founding={founding} />
      </div>
      <Primary onClick={onNext}>Let the years pass</Primary>
    </section>
  )
}

// ---------------------------------------------------------------- the years run

/**
 * The pace of the years (test round 4: 1972–79 flew by in under five
 * seconds, its captions unread). A year lasts a second; a new sentence holds
 * for the time it takes to read, and so does the last year. The player can
 * step a year ahead or skip; with reduced motion the run waits on the last
 * year for the player.
 */
const YEAR_MS = 1000
/** A year with nothing new to read (QUESTIONS #76). */
const QUIET_MS = 350
const LAST_MS = 2600
const readingMs = (text: string): number => Math.max(2000, text.split(/\s+/).filter(Boolean).length * 280)
/** A sentence's words without its figures: a new member worst hit is news, a figure rolling is not. */
const gist = (text: string): string => text.replace(/[\d.,]+/g, '#')

/** A second vote, as the engine played it the year after a no (`attempt` 1). */
interface SecondVote {
  readonly year: number
  readonly passed: boolean
  readonly treaty: boolean
  readonly granted: readonly PolityId[]
  readonly yes: number
  readonly total: number
}

function secondVoteOf(run: EuropeRun, stopId: string | undefined): SecondVote | null {
  const stop = EUROPE_STOPS.find((s) => s.id === stopId)
  const decision = run.decisions.find((d) => d.stop === stopId)
  if (stop === undefined || (decision?.onRefusal !== 'revote' && decision?.onRefusal !== 'optOut')) return null
  const first = voteAt(run, stop.id)
  if (first === null || first.step.passed || stop.year >= LAST_YEAR) return null
  const road = playEurope(run, stop.year + 1)
  const steps = stop.year < 1991 ? (road.founding?.steps ?? []) : road.steps
  const second = steps.find((s) => s.index === first.step.index && s.attempt === 1)
  if (second === undefined) return null
  return {
    year: second.year,
    passed: second.passed,
    treaty: second.result.treaty,
    granted: second.granted,
    yes: second.result.votes.filter((v) => v.yes).reduce((n, v) => n + seatsOf(v.polity), 0),
    total: second.result.votes.reduce((n, v) => n + seatsOf(v.polity), 0),
  }
}

function secondVoteLine(vote: SecondVote): string {
  const what = vote.treaty ? 'treaty' : 'law'
  if (!vote.passed) return `${vote.year}, the second vote: rejected again, ${vote.yes} of ${vote.total} for. The ${what} is dropped.`
  if (vote.granted.length > 0) {
    const names = vote.granted.map(PolityName)
    return `${vote.year}, the second vote: the ${what} passes. ${names.join(' and ')} ${names.length === 1 ? 'stays' : 'stay'} out of it.`
  }
  return `${vote.year}, the second vote: the ${what} passes, ${vote.yes} of ${vote.total} for.`
}

/** The second vote's result, where the years reach it (the run) or at the next stop. */
function SecondVoteNote({ vote, deck = false }: { readonly vote: SecondVote; readonly deck?: boolean }) {
  return (
    <p data-revote={vote.passed} className={deck ? 'eu-revote eu-revote--deck' : 'in-plate eu-revote'} aria-live="polite">
      <span className={vote.passed ? 'eu-revote-stamp eu-revote-stamp--yes' : 'eu-revote-stamp eu-revote-stamp--no'}>{vote.passed ? 'Passed' : 'Rejected'}</span>
      <span>{secondVoteLine(vote)}</span>
    </p>
  )
}

function foundingName(id: string): string {
  const name = FOUNDING_MEMBERS.find((m) => m.id === id)?.name ?? id
  return name.charAt(0).toUpperCase() + name.slice(1)
}

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

/** The last year the founding economy is drawn: the founding era's end (QUESTIONS #58). */
const FOUNDING_SHOWN_TO = 1990

/** Borrowing cost over Germany's, basis points, from which the years' sentence names it (the lid's "nervous"). */
const NERVOUS_BP = 200

function RunScreen({
  road,
  run,
  from,
  to,
  stopId,
  onDone,
}: {
  readonly road: EuropeResult
  readonly run: EuropeRun
  readonly from: number
  readonly to: number
  /** The stop just decided, whose second vote may fall in these years. */
  readonly stopId: string | undefined
  readonly onDone: () => void
}) {
  const [still] = useState(() => prefersReducedMotion())
  const [year, setYear] = useState(still ? to : from)
  // The player can stop the clock: the years moved on while they read (tester round 7). Stepping by hand
  // takes over from the clock too.
  const [paused, setPaused] = useState(false)
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  }, [onDone])

  const record = useMemo(() => historyOn(run.seed, startOf(run)), [run])
  const skippedYears = useMemo(() => new Set(quietYears(run, from, to).map((q) => q.year)), [run, from, to])
  const second = useMemo(() => {
    const vote = secondVoteOf(run, stopId)
    return vote !== null && vote.year <= to ? vote : null
  }, [run, stopId, to])

  /** One sentence for a year: the worst-hit member, against history; and a member's borrowing cost when the markets are nervous. */
  const sayAt = (y: number): string => {
    const economy = road.outcome.years.find((e) => e.year === y)
    if (economy !== undefined) {
      const inside = economy.members.filter((m) => m.inArea && m.id !== 'rest')
      const worst = [...inside].sort((a, b) => b.unemployment - a.unemployment)[0]
      const then = record.outcome.years.find((e) => e.year === y)?.members.find((m) => m.id === worst?.id)
      // "In history" was the model fed history's choices, read as the record (tester round 7): each named for what it is.
      const jobs = worst === undefined ? '' : `${capital(memberName(worst.id))}: ${pct(worst.unemployment)} jobless in your Europe.${then !== undefined ? ` History’s choices, in the model: ${pct(then.unemployment)}.` : ''}${recordNote(worst.id, y)}`
      // Borrowing costs live in words, with their unit, and only when they matter (test round 4: a bare "+0.1").
      const dear = [...inside].filter((m) => m.id !== 'de').sort((a, b) => b.spread - a.spread)[0]
      const markets =
        dear === undefined || dear.spread < NERVOUS_BP
          ? ''
          : spreadPastRecord(dear.id, dear.spread)
            ? ` ${capital(memberName(dear.id))} ${/states$/i.test(memberName(dear.id)) ? 'borrow' : 'borrows'} at more than twice ${/states$/i.test(memberName(dear.id)) ? 'their' : 'its'} worst on record over Germany: the game enlarges your departure.`
            : ` ${capital(memberName(dear.id))} ${/states$/i.test(memberName(dear.id)) ? 'borrow' : 'borrows'} at ${(dear.spread / 100).toFixed(1)} points over Germany.`
      return `${jobs}${markets}`
    }
    // The founding economy is shown to 1990, its calibrated span and the founding era's end: from
    // 1991 the screen follows the peoples, as a run from Maastricht does, and the euro years' model
    // takes over in 1999 from the record's positions (test round 4: Spain 1 % in 1998, 10 % in 1999).
    const early = y <= FOUNDING_SHOWN_TO ? road.founding?.outcome.years.find((e) => e.year === y) : undefined
    if (early !== undefined) {
      const pastYear = record.founding?.years.find((e) => e.year === y)
      const worst = [...early.members].filter((m) => m.member).sort((a, b) => b.unemployment - a.unemployment)[0]
      const then = pastYear?.members.find((m) => m.id === worst?.id)
      // Where the jobless rates are history's, what the road moved instead: output per head (QUESTIONS #63).
      // Trade, the CAP and enlargement move levels of output, and the sentence read "Italy: 4 %. In history: 4 %."
      // whatever the road (tester round 5).
      const apart = early.members
        .filter((m) => m.member)
        .flatMap((m) => {
          const p = pastYear?.members.find((x) => x.id === m.id)
          return p === undefined || p.income <= 0 ? [] : [{ id: m.id, rel: Math.round((m.income / p.income - 1) * 100) }]
        })
        .sort((a, b) => Math.abs(b.rel) - Math.abs(a.rel))[0]
      const sameJobs = worst !== undefined && then !== undefined && Math.round(worst.unemployment) === Math.round(then.unemployment)
      // The widest gap on the chips names its cause, by the ledger's arm, or says no one choice makes it
      // (QUESTIONS #71; tester round 9: France and Italy \u22124 % in 1978, Britain \u221214 % by 1985, nothing to blame).
      const swing = apart !== undefined && Math.abs(apart.rel) >= 2 ? swingCause(run, y) : null
      if (swing !== null) return swing.text
      // Nothing on the chart parts from history although the road did: say why, plainly (tester round 6:
      // an army, income aids and one money, and the bars sat on history's marks to 1972). Before the oil
      // shocks the founding economy has no shock that one member feels more than another, so the money
      // regime cannot show yet; an army and a government change who decides, not what the economy does.
      const sameAll = sameJobs && (apart === undefined || Math.abs(apart.rel) < 2)
      if (sameAll && departed(run, y)) return 'Jobs, prices and output as in history so far: your choices change who decides, or wait for a shock to show.'
      return worst === undefined ? '' : `${foundingName(worst.id)}: ${pct(worst.unemployment)} jobless in your Europe.${then !== undefined ? ` History’s choices, in the model: ${pct(then.unemployment)}.` : ''}${recordNote(worst.id, y)}`
    }
    const value = unionSupport((y < 1991 && road.founding !== null ? road.founding.support : road.support).find((s) => s.year === y + 1)?.support ?? {})
    return value > 0 ? `The peoples’ support: ${supportWord(value).toLowerCase()}.` : ''
  }
  const say = sayAt(year)
  // Later consequences, each named after the choice that made it, as the years reach them (QUESTIONS #61).
  // Each is read at the year shown (QUESTIONS #71): a line about 1972 stayed on screen to 1979 while the
  // chips it spoke of had turned the other way ("Britain 8 % higher in 1972" over Britain −5 %, tester round 9).
  const tiedNow = useMemo(() => historyTieBacks(run, year, year), [run, year])
  const fresh = tiedNow
  // How long this year stays: a new sentence or the second vote holds for its reading time, and so does the last year.
  // A year that says nothing new (the same sentence, no tied line, no vote, no exit) passes quickly (tester round 11:
  // "years advance on their own over five near-identical rows 'same'"; QUESTIONS #76).
  const nothingNew = year !== from && year < to && gist(say) === gist(sayAt(year - 1)) && fresh.length === 0 && second?.year !== year && !skippedYears.has(year)
  let hold = nothingNew ? QUIET_MS : YEAR_MS
  if (year === from || gist(say) !== gist(sayAt(year - 1))) hold = Math.max(hold, readingMs(say))
  if (second?.year === year) hold = Math.max(hold, readingMs(secondVoteLine(second)) + 600)
  for (const line of fresh) hold = Math.max(hold, readingMs(`${line.lead} ${line.text}`) + 600)
  if (road.final.left.some((id) => (road.final.exitVoted[id] ?? 0) - 1 === year)) hold = Math.max(hold, 3000)
  if (year >= to) hold = Math.max(hold, LAST_MS)
  // The last year waits for the player (tester round 7: "Skip to 1953" landed on 1954 before they chose).
  useEffect(() => {
    if (still || paused || year >= to) return
    const id = setTimeout(() => setYear((y) => y + 1), hold)
    return () => clearTimeout(id)
  }, [year, to, hold, still, paused])
  const step = (): void => {
    setPaused(true)
    if (year >= to) done.current()
    else setYear((y) => Math.min(to, y + 1))
  }
  // Skip lands on the last year, with every note of the years skipped on it (tester round 6: a second
  // vote in 1987 and Denmark's exit in 1988 were never seen by a player who skipped to the next stop).
  const skip = (): void => {
    if (still || year >= to) done.current()
    else {
      setPaused(true)
      setYear(to)
    }
  }
  // Exits voted in these years, each said in its year: they used to appear only as later references.
  const exits = useMemo(
    () =>
      road.final.left
        .map((id) => ({ id, year: (road.final.exitVoted[id] ?? 0) - 1 }))
        .filter((e) => e.year >= from && e.year <= to)
        .sort((a, b) => a.year - b.year),
    [road, from, to],
  )
  const exitsNow = exits.filter((e) => still || e.year <= year)
  // A referendum on leaving that the country survives, said in its year too (tester round 7: "Let the British decide",
  // and the 2016 result never shown). The engine keeps the year of each people's last vote on leaving.
  const stays = useMemo(
    () =>
      (Object.entries(road.final.exitVoted) as Array<[PolityId, number]>)
        .filter(([id, voted]) => !road.final.left.includes(id) && voted - 1 >= from && voted - 1 <= to)
        .map(([id, voted]) => ({ id, year: voted - 1 }))
        .sort((a, b) => a.year - b.year),
    [road, from, to],
  )
  const staysNow = stays.filter((e) => still || e.year <= year)
  // Entries, each said in its year (tester round 6: Britain appeared in 1979's table with no word of its entry).
  const entries = useMemo(() => {
    const series = [...(road.founding?.support ?? []), ...road.support]
    const at = (y: number) => series.find((s) => s.year === y)?.support
    const out: Array<{ id: PolityId; year: number }> = []
    for (let y = from + 1; y <= to; y += 1) {
      const now = at(y + 1)
      const before = at(y)
      if (now === undefined || before === undefined) continue
      for (const id of Object.keys(now) as PolityId[]) if (before[id] === undefined) out.push({ id, year: y })
    }
    return out
  }, [road, from, to])
  const entriesNow = entries.filter((e) => still || e.year <= year)
  // From 1999 the euro years start from the record moved by what the decades left (QUESTIONS #71; tester round 6: Italy at 22 % in
  // 1986, 8 % in 2003, and nothing said): what carries over is said once, where the switch happens.
  const handover = startOf(run) === 1950 && from < 1999 && to >= 1999 && (still || year >= 1999)

  const economy = road.outcome.years.find((y) => y.year === year)
  const past = record.outcome.years.find((y) => y.year === year)
  // Before the euro, the founding economy: unemployment and inflation, member by member (to 1990).
  const early = economy === undefined && road.founding !== null && year <= FOUNDING_SHOWN_TO ? road.founding.outcome.years.find((y) => y.year === year) : undefined
  const earlyPast = early === undefined ? undefined : record.founding?.years.find((y) => y.year === year)
  const support = (year < 1991 && road.founding !== null ? road.founding.support : road.support).find((s) => s.year === year + 1)?.support ?? {}
  // What these years lived in place of the stops this road skipped. A skipped stop's own moment is
  // history's: "The EMS crisis… the pound and the lira" where one money had run since 1972 (test round 4).
  const quiet = useMemo(() => quietYears(run, from, to), [run, from, to])
  const event = quiet.filter((q) => q.year <= year).at(-1)
  // Britain inside your currency is not in the euro years' model: said, not silently dropped (test round 4).
  const britainUnseen =
    economy !== undefined && road.final.members.includes('uk') && standingOf(road).nationalCurrency === 0 && !road.final.optOuts.some((o) => o.polity === 'uk' && o.lever === 'nationalCurrency')

  return (
    <section data-screen="run" data-run-year={year} className="eu-wide">
      <div className="eu-stage">
        <header className="eu-stage-head">
          <p className="eu-stage-kicker">Time moves on</p>
          <h1 data-story-year className="in-num eu-stage-year">
            <span className="in-roll">
              <span key={year}>{year}</span>
            </span>
          </h1>
          <p data-story-line className="eu-stage-line">
            {event === undefined ? 'Your Europe, as you built it.' : event.year === year ? event.line : `${event.line.replace(/\.$/, '')} (${event.year}).`}
          </p>
        </header>
        <div className="in-plate eu-stage-plate">
          {early !== undefined ? (
            <>
              <p className="eu-legend">
                <span>
                  <span className="eu-swatch eu-swatch--jobs" aria-hidden="true" /> Unemployment
                </span>
                <span>
                  <span className="eu-swatch eu-swatch--infl" aria-hidden="true" /> Inflation
                </span>
                <span>
                  <span className="eu-delta eu-delta--same" aria-hidden="true">±</span> output per head, against history
                </span>
                {earlyPast !== undefined && (
                  <span>
                    <span className="eu-swatch eu-swatch--mark" aria-hidden="true" /> history’s choices, in the model
                  </span>
                )}
              </p>
              <ul data-run-members className="eu-run-rows">
                {/* Before any treaty is in force there are no members yet: the six economies, not an empty chart
                    under its legend (tester round 5, 1951). */}
                {/* Before the first treaty is in force, the founders' economies: Britain, Spain and Greece showed in
                    1951 and vanished in 1952 (tester round 8). */}
                {(early.members.some((m) => m.member) ? early.members.filter((m) => m.member) : early.members.filter((m) => FOUNDERS.some((id) => foundingEconomyOf(id) === m.id)))
                  .map((m) => {
                    const then = earlyPast?.members.find((p) => p.id === m.id)
                    // Output per head against the frontier, history's mark on it: what trade, the CAP and
                    // enlargement move when the jobless rates do not (tester round 6).
                    const rel = then === undefined || then.income <= 0 ? 0 : Math.round((m.income / then.income - 1) * 100)
                    return (
                      <li key={m.id} data-run-member={m.id} className="eu-run-row">
                        <span className="eu-country">{rowName(foundingName(m.id))}</span>
                        <span className="eu-run-bars">
                          <Bar tone="jobs" value={m.unemployment} max={20} mark={then?.unemployment} text={pct(m.unemployment)} />
                          <Bar thin tone="infl" value={Math.max(0, m.inflation)} max={20} text={pct(m.inflation)} />
                          {/* The gap to history alone, as its label says: a bar of the level beside "0 %" read as a
                              contradiction (tester round 8). */}
                          <span data-output-gap className={rel === 0 ? 'eu-delta eu-delta--same' : 'eu-delta'} style={rel === 0 ? undefined : { width: `${Math.min(100, 20 + Math.abs(rel) * 5)}%`, minWidth: '3.5em' }}>
                            {rel === 0 ? 'same' : `${rel > 0 ? '+' : '\u2212'}${Math.abs(rel)}\u00a0%`}
                          </span>
                        </span>
                      </li>
                    )
                  })}
              </ul>
            </>
          ) : economy === undefined ? (
            <>
              <p className="eu-legend">
                <span>
                  <span className="eu-swatch eu-swatch--support" aria-hidden="true" /> Support of each people
                </span>
              </p>
              <ul data-run-members className="eu-run-rows">
                {POLITIES.filter((p) => support[p.id] !== undefined).map((p) => (
                  <li key={p.id} data-run-member={p.id} className="eu-run-row">
                    <span className="eu-country">{rowName(PolityName(p.id))}</span>
                    <Bar tone="support" value={support[p.id] ?? 0} max={100} text={String(Math.round(support[p.id] ?? 0))} />
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>
              <p className="eu-legend">
                <span>
                  <span className="eu-swatch eu-swatch--jobs" aria-hidden="true" /> Unemployment
                </span>
                <span>
                  <span className="eu-swatch eu-swatch--infl" aria-hidden="true" /> Inflation
                </span>
                {past !== undefined && (
                  <span>
                    <span className="eu-swatch eu-swatch--mark" aria-hidden="true" /> history’s choices, in the model
                  </span>
                )}
              </p>
              <ul data-run-members className="eu-run-rows">
                {HISTORY_MEMBERS.map((profile) => {
                  const m = economy.members.find((candidate) => candidate.id === profile.id && candidate.inArea)
                  if (m === undefined) return null
                  const then = past?.members.find((p) => p.id === profile.id)
                  return (
                    <li key={profile.id} data-run-member={profile.id} className="eu-run-row">
                      <span className="eu-country">{rowName(profile.name)}</span>
                      <span className="eu-run-bars">
                        <Bar tone="jobs" value={m.unemployment} max={30} mark={then?.unemployment} text={pct(m.unemployment)} />
                        {/* The same two readings as the founding years': the chart no longer swaps inflation for an unlabelled "+0.1". */}
                        <Bar thin tone="infl" value={Math.max(0, m.inflation)} max={20} text={pct(m.inflation)} />
                      </span>
                    </li>
                  )
                })}
              </ul>
              {britainUnseen && <p className="eu-note">Britain shares your money, but the euro years’ model does not follow its economy.</p>}
            </>
          )}
          {modelNote(from, to) !== null && (
            <p data-model-note className="eu-note">
              {modelNote(from, to)}
            </p>
          )}
        </div>
        {say !== '' && (
          <p className="eu-stage-say" aria-live="polite" data-run-say="">
            {say}
          </p>
        )}
        {second !== null && second.year <= year && <SecondVoteNote vote={second} deck />}
        {entriesNow.length > 0 && (
          <p data-entries className="eu-stage-note">
            {entriesNow.map((e) => `${e.year}: ${polityName(e.id) === 'the East' ? 'the East joins' : `${PolityName(e.id)} joins`}.`).join(' ')}
          </p>
        )}
        {handover && (
          <p data-handover className="eu-stage-note">
            From 1999 each economy starts where your decades left it against history’s choices: jobless rate, competitiveness, trust in its money. Debts start from the record: before 1999 the model has no budgets.
          </p>
        )}
        {staysNow.map((e) => (
          <p key={`stay-${e.id}`} data-stay={e.id} className="eu-revote eu-revote--deck" aria-live="polite">
            <span className="eu-revote-stamp eu-revote-stamp--yes">Stays</span>
            <span>
              {e.year}: {polityName(e.id) === 'the East' ? 'the East votes' : `${PolityName(e.id)} votes`} to stay in the union.
            </span>
          </p>
        ))}
        {exitsNow.map((e) => (
          <p key={e.id} data-exit={e.id} className="eu-revote eu-revote--deck" aria-live="polite">
            <span className="eu-revote-stamp eu-revote-stamp--no">Leaves</span>
            <span>
              {e.year}: {polityName(e.id) === 'the East' ? 'the East' : PolityName(e.id)} {polityName(e.id) === 'the East' ? 'vote' : 'votes'} to leave the union.
            </span>
          </p>
        ))}
        {tiedNow.length > 0 && (
          <div data-tied-back className="eu-stage-tied" aria-live="polite">
            {tiedNow.map((line) => (
              <TiedRow key={`${line.lead}-${line.gap?.who ?? ''}`} lead={line.lead} text={line.text} word={line.word} deck />
            ))}
          </div>
        )}
        <div className="eu-stage-keys">
          {!still && year < to && (
            <button type="button" data-pause onClick={() => setPaused((p) => !p)} className="in-key" aria-pressed={paused}>
              {paused ? 'Play' : 'Pause'}
            </button>
          )}
          {!still && year < to && (
            <button type="button" data-next-year onClick={step} className="in-key">
              Next year
            </button>
          )}
          <button type="button" data-skip onClick={skip} className={still || year >= to ? 'in-key in-key--you' : 'in-key'}>
            {still || year >= to ? 'Continue' : `Skip to ${to}`}
          </button>
        </div>
      </div>
    </section>
  )
}

/**
 * A country's name in a bar row, short enough for a phone's column:
 * "Belgium and th…" and "The United Kin…" were cut in the captures.
 */
/** Whether the road so far, to `year`, made a choice history did not. */
function departed(run: EuropeRun, year: number): boolean {
  return run.decisions.some((d) => {
    const stop = EUROPE_STOPS.find((s) => s.id === d.stop)
    if (stop === undefined || stop.year > year) return false
    const record = historyDecision(stop).cards.filter((id) => id !== 'nothing').sort().join('+')
    return d.cards.filter((id) => id !== 'nothing').sort().join('+') !== record
  })
}

function rowName(name: string): string {
  const short: Readonly<Record<string, string>> = {
    'the united kingdom': 'Britain',
    'the netherlands': 'Netherlands',
    'belgium and the rest': 'Belgium & co.',
    // A row of a vote stands for every country the people carries (tester round 5).
    belgium: 'Belgium & Lux.',
    'the east': 'The East (10)',
    'the baltic states': 'Baltics',
    'rest of the area': 'The rest',
  }
  return short[name.toLowerCase()] ?? name.charAt(0).toUpperCase() + name.slice(1)
}

// ---------------------------------------------------------------- the era recap

/** The support gauge's word, as a clause (no bare number on a recap line). */
const PEOPLES: Readonly<Record<string, string>> = {
  Strong: 'its peoples behind it',
  Holding: 'its peoples still with it',
  Shaky: 'its peoples hesitating',
  Collapsing: 'its peoples turning against it',
}

/** An era's title on this road: "The euro's first twenty years" over a Europe that kept its currencies (tester round 5). */
function eraTitle(era: EraId, euro: boolean, rung: number | null = null): string {
  if (era === 'euro' && !euro) return 'The national currencies kept'
  // Tester round 9: "From Maastricht to the euro" over "Your Europe enters 1999 without one money".
  if (era === 'maastricht' && !euro) return 'From Maastricht, without one money'
  // "To the single market" over a road whose Single Act was refused (tester round 6).
  if (era === 'founding' && rung !== null && rung < 4) return rung >= 3 ? 'From coal and steel to the common market' : 'The founding decades'
  return ERAS[era].title
}

/**
 * The recap badge's cause in words: the era's weightiest departure from history's choices, where it makes at least
 * half the era's points and points the same way ("1957 · Bring Britain in now makes +55 of it"), or null.
 */
export function eraDriver(items: ReadonlyArray<{ readonly stop: { readonly year: number }; readonly label: string; readonly points: number }>, total: number): string | null {
  if (total === 0 || items.length === 0) return null
  const top = [...items].sort((a, b) => Math.abs(b.points) - Math.abs(a.points))[0]!
  const points = wholePoints(top.points)
  if (Math.sign(points) !== Math.sign(total) || Math.abs(points) * 2 < Math.abs(total)) return null
  if (items.length === 1 || points === total) return `all of it from ${top.stop.year} · ${top.label}`
  return `${top.stop.year} · ${top.label} makes ${signedWhole(points)} of it`
}

/** The no's plate title, by what the no did (tester round 10: "What the no cost" over "Better"). */
export function refusalTitle(word: 'better' | 'worse' | 'same'): string {
  return word === 'better' ? 'What the no spared you' : word === 'worse' ? 'What the no cost' : 'What the no changed'
}

/**
 * What a no did, in one sign convention: a "+" or "−" is only ever points on the final score, so a no is said as
 * the road that did not happen ("had it passed, 54 points worse"), never "+54 against passing" (tester round 10).
 */
export function refusalFigure(points: number): string {
  const n = Math.abs(Math.round(points))
  if (n < 1) return 'had it passed, about the same'
  return `had it passed, ${n} point${n === 1 ? '' : 's'} ${points > 0 ? 'worse' : 'better'}`
}

/** One decision of an era, as the recap names it: the stop and the choice, then what it did. */
interface EraDecision {
  readonly key: string
  readonly stopId: string
  readonly lead: string
  readonly what: string
  readonly tone: string
  readonly weight: number
}

/**
 * The decisions taken in an era, the weightiest first: each against history's choice there (the final screen's
 * figure), "as history" where it was history's, and "refused" with what the no cost where the vote failed.
 */
/** The refusals fold's word: what the noes did to the run, by their signs (tester round 9: "Mixed" over two "much better"). */
export function refusalsWord(refusals: ReadonlyArray<{ readonly word: 'better' | 'worse' | 'same' }>): string {
  const worse = refusals.some((r) => r.word === 'worse')
  const better = refusals.some((r) => r.word === 'better')
  return worse && better ? 'Mixed' : worse ? 'Costly' : better ? 'Spared you' : 'Little'
}

export function eraDecisions(run: EuropeRun, from: number, to: number): EraDecision[] {
  const out: EraDecision[] = []
  run.decisions.forEach((d, index) => {
    const stop = EUROPE_STOPS.find((s) => s.id === d.stop)
    if (stop === undefined || stop.year < from || stop.year > to) return
    const line = choiceLine(run, index)
    if (line === null) return
    const refusal = refusalLine(run, index)
    const points = wholePoints(line.reading.points)
    const label = line.reading.same ? `${stop.year} · ${cardsOf(stop).filter((c) => d.cards.includes(c.id) && c.kind !== 'nothing').map((c) => c.label).join(', ') || 'Propose nothing'}` : line.lead
    // Name what the no took, not the decision: a lender of last resort the Council passed read "refused" beside
    // the euro that fell (tester round 9).
    const what = refusal !== null
      ? // A no history's choice met too counts 0 on the score: said, so "+68" in the recap and nothing in the final total
        // no longer read as two arithmetics (tester round 10).
        // "refused, as history's was" for a euro history passed (tester round 11): history's, on this run's votes.
        `${refusal.refused.map((c) => `“${c.label}”`).join(', ')} refused${line.reading.same ? (line.reading.fates.failHere.length > 0 ? ', as history’s would be on this run’s votes (in history it passed): 0 on your score' : ', as history’s was: 0 on your score') : ''}${Math.abs(Math.round(refusal.points)) >= 1 ? `; ${refusalFigure(refusal.points)}` : ''}`
      : line.reading.same
        ? // A ratified army "as history" (tester round 11): history's card, which this run's votes passed.
          line.reading.fates.passHere.length > 0
          ? 'history’s card, passed on this run’s votes (in history it fell): nothing to count'
          : 'as history'
        : points === 0
          ? // A departure that moves no point is not "as history" (tester round 9: majority voting in 1966 "— as history").
            'no point against history’s choice'
          : `${signedWhole(points)} against history’s choice`
    const tone = refusal !== null ? (refusal.word === 'better' ? 'text-good' : refusal.word === 'worse' ? 'text-bad' : 'text-ink-soft') : points > 0 && !line.reading.same ? 'text-good' : points < 0 && !line.reading.same ? 'text-bad' : 'text-ink-soft'
    out.push({ key: `${stop.id}|${index}`, stopId: stop.id, lead: label, what, tone, weight: Math.abs(line.reading.same ? 0 : points) + Math.abs(refusal?.points ?? 0) })
  })
  return out.sort((a, b) => b.weight - a.weight)
}

function RecapScreen({
  era,
  run,
  next,
  ranTo,
  onContinue,
}: {
  readonly era: EraId
  readonly run: EuropeRun
  /** The next stop, and the last year the years just run reached (the recap of an era can come later than its end). */
  readonly next: { readonly year: number; readonly title: string } | null
  readonly ranTo: number
  readonly onContinue: () => void
}) {
  const { from, to } = ERAS[era]
  const road = useMemo(() => playEurope(run, to), [run, to])
  const standing = standingOf(road)
  // The peoples' support as the years just run left it: read at the era's end, it said "Strong"
  // right after a screen that said "Holding" (tester round 5).
  const now = useMemo(() => (ranTo > to ? playEurope(run, ranTo) : road), [run, ranTo, to, road])
  const support = unionSupport(now.final.support)
  const record = historyOn(run.seed, startOf(run)).outcome
  const founding = era === 'founding' ? road.founding : null
  const early = useMemo(
    () => (founding === null ? null : foundingRecap(founding.outcome, historyOn(run.seed, 1950).founding ?? founding.outcome, founding.standing)),
    [founding, run.seed],
  )
  // One money signed before 1991: the recaps after it follow that road, not the record's (QUESTIONS #58).
  const oneMoneyEarly = road.founding?.standing.policy.money === 'single'
  const striking =
    early !== null
      ? early
      : era === 'maastricht'
      ? {
          text: oneMoneyEarly
            ? `Your Europe enters 1999 with the one money it has shared since the 1970s, ${PEOPLES[supportWord(support)] ?? 'its peoples divided'}.`
            : standing.nationalCurrency === 0
              ? `Your Europe enters 1999 with one money, ${PEOPLES[supportWord(support)] ?? 'its peoples divided'}.`
              : `Your Europe enters 1999 without one money, ${PEOPLES[supportWord(support)] ?? 'its peoples divided'}.`,
          good: support >= 55,
        }
      : strikingLine(road.outcome, record, from, to)
  const floated = road.founding?.standing.policy.money === 'float'
  const later = useMemo(() => theoryOfEra(era, road.outcome, standing, new Set(), oneMoneyEarly, floated, road.founding?.standing.policy.capitalFree ?? true), [era, road.outcome, standing, oneMoneyEarly, floated, road.founding])
  const theory = early?.theory ?? later
  // A failure says why: its chain of causes, each with the theory that predicted it.
  // A proposal finally refused says why too, and comes first.
  const chain = useMemo(() => {
    const refused = refusalOfEra(road, from, to)
    const economic = striking.good || era === 'founding' || era === 'maastricht' ? [] : economicChain(road.outcome, from, Math.min(to, LAST_YEAR), standing)
    return [...(refused === null ? [] : [refused]), ...economic].slice(0, 3)
  }, [striking.good, era, road, from, to, standing])
  const foundingStanding = founding?.standing ?? null
  // The era's decisions, each named with what it did (tester round 8: the 1950–1990 recap named none of them).
  const decided = useMemo(() => eraDecisions(run, from, to), [run, from, to])
  // The recap's verdict is the era's points, the final screen's "Era by era" row exactly (tester round 10: "Market
  // behind history" over every line positive, then +88 for the era at the end). Output and jobs are said as facts.
  const eraItems = useMemo(() => departuresFromHistory(run).items.filter((d) => d.stop.year >= from && d.stop.year <= to), [run, from, to])
  const eraPoints = eraItems.reduce((sum, d) => sum + wholePoints(d.points), 0)
  // What drove the badge, named (tester round 11: "Ahead of history +89" over "output per head 1 % below"): the
  // era's weightiest departure, where it makes at least half the era's figure, with its own points (QUESTIONS #76).
  const driver = eraDriver(eraItems, eraPoints)
  return (
    <section data-screen="recap" data-era={era} className="eu-screen">
      <Top
        year={`${from}–${to}`}
        kicker={eraTitle(era, standing.nationalCurrency === 0 || oneMoneyEarly, era === 'founding' ? (road.founding?.standing.policy.trade ?? null) : null)}
        line={
          <span data-striking className={`eu-striking ${era === 'founding' ? 'text-ink' : striking.good ? 'text-good' : 'text-bad'}`}>
            {striking.text}
          </span>
        }
      />
      <div className="in-plate eu-plate">
        {/* The verdict names what it judges (the market before 1991, jobs after), so a "Strained"
            economy never reads against "Support: Strong" beside it (test round 4). Maastricht's
            line is the support itself: the gauge says it. */}
        <p data-era-points={eraPoints} className="eu-era-points">
          <Verdict state={eraPoints > 0 ? 'good' : eraPoints < 0 ? 'bad' : 'watch'} word={eraPoints > 0 ? 'Ahead of history' : eraPoints < 0 ? 'Behind history' : 'Level with history'} />
          <span className="text-ink-soft">{eraPoints === 0 ? 'Your choices of these years: no point on your final score.' : `Your choices of these years: ${signedWhole(eraPoints)} on your final score, every year to 2040 counted${driver === null ? '' : `; ${driver}`}.`}</span>
        </p>
        <SupportGauge value={support} />
        <SovereigntyGauge architecture={standing} founding={foundingStanding} />
        <BalassaGauge architecture={standing} founding={foundingStanding} />
      </div>
      {decided.length > 0 && (
        <section data-era-choices className="in-plate eu-plate" aria-label="Your choices in these years">
          <h2 className="eu-plate-title">Your choices, and what each did</h2>
          <ul className="eu-list">
            {decided.slice(0, 3).map((row) => (
              <li key={row.key} data-era-choice={row.stopId}>
                <span className="text-ink">{row.lead}</span>
                <span className={row.tone}>{row.what}</span>
              </li>
            ))}
          </ul>
          {decided.length > 3 && (
            <details className="ck-fold eu-fold--inner text-sm">
              <summary>
                <span className="ck-fold-title">The rest</span>
                <span className="ck-fold-state">{COUNT_WORD[decided.length - 3] ?? 'More'}</span>
              </summary>
              <ul className="eu-list ck-fold-body">
                {decided.slice(3).map((row) => (
                  <li key={row.key} data-era-choice={row.stopId}>
                    <span className="text-ink">{row.lead}</span>
                    <span className={row.tone}>{row.what}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      )}
      {chain.length > 0 ? (
        <ol data-why className="in-plate eu-plate eu-chain">
          {chain.map((link) => (
            <li key={link.text} data-cause={link.theory}>
              {link.text} <b>({link.theory})</b>
            </li>
          ))}
        </ol>
      ) : (
        theory !== null && (
          <p data-theory className="in-plate eu-plate eu-chain">
            <span>
              <b>{theory.name}.</b> {theory.line}
            </span>
          </p>
        )
      )}
      {/* Where the key goes, and why there (judges, wave 3: "Continue — 2012" after a 1950–1990 recap). */}
      {next !== null && next.year > to + 2 && (
        <p data-recap-gap className="eu-note text-center">
          The years to {ranTo} have run. Your next decision is in {next.year}.
        </p>
      )}
      <Primary onClick={onContinue}>{next === null ? 'See your Europe against history' : `Next stop: ${next.year}, ${next.title}`}</Primary>
    </section>
  )
}

// ---------------------------------------------------------------- final

/** A small count spelled out, for a fold's one-word state (no figure on the lid). */
const COUNT_WORD: Readonly<Record<number, string>> = { 1: 'One', 2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five' }

const lowerFirst = (text: string): string => text.charAt(0).toLowerCase() + text.slice(1)

function Lesson({ lesson }: { readonly lesson: { readonly id: string; readonly name: string; readonly line: string } }) {
  return (
    <p data-lesson={lesson.id} className="border-l-2 border-edge-strong pl-3 text-sm text-ink">
      <span className="font-semibold">{lesson.name}.</span> {lesson.line}
    </p>
  )
}

/** The score against history, counted up once (the reward of a whole run); still for those who asked for less motion. */
function CountUp({ to }: { readonly to: number }) {
  const still = prefersReducedMotion()
  const [counted, setShown] = useState(0)
  useEffect(() => {
    if (still) return
    const start = performance.now()
    let frame = 0
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 900)
      setShown(Math.round(to * (1 - (1 - t) ** 3)))
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    // A frame the browser never paints (a background tab, a page opened from a copied save) left the count where
    // it stopped: "+65" on a desktop over a breakdown making +71 (tester round 10, QUESTIONS #74). The total lands
    // on time whatever the frames do.
    const land = setTimeout(() => {
      cancelAnimationFrame(frame)
      setShown(to)
    }, 1000)
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(land)
    }
  }, [to, still])
  const shown = still ? to : counted
  const text = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0')
  return (
    <span className="in-num eu-score-num" aria-label={text(to)}>
      {text(shown)}
    </span>
  )
}

/** One place the run left history's road: the year and the choice, then the points it moved, as its effect screen printed them. */
interface MoverRow {
  readonly key: string
  readonly stopId: string
  readonly year: number
  readonly label: string
  readonly points: number
  readonly parts: ScoreParts
}

/** What rounding each row to a whole point leaves over, so the rows still make the total (QUESTIONS #69, follow-up). */
function RoundingRow({ points }: { readonly points: number }) {
  return (
    <li data-rounding={points} className="text-ink-soft">
      <span>Rounding each choice to a whole point</span>
      <span className="in-num">{points > 0 ? `+${points}` : `\u2212${-points}`}</span>
    </li>
  )
}

function Mover({ mover, lead = false }: { readonly mover: MoverRow; readonly lead?: boolean }) {
  return (
    <li data-mover={mover.stopId} className={lead ? 'eu-lead-row' : undefined}>
      <span className="text-ink">
        {mover.year} · {mover.label}
      </span>
      <span className={`in-num ${lead ? 'eu-lead-num ' : ''}${mover.points > 0 ? 'text-good' : mover.points < 0 ? 'text-bad' : 'text-ink-soft'}`}>
        {mover.points > 0 ? '+' : mover.points < 0 ? '\u2212' : ''}
        {Math.abs(mover.points)}
      </span>
    </li>
  )
}

function FinalScreen({
  run,
  chapters,
  onChair,
  onRestart,
}: {
  readonly run: EuropeRun
  readonly chapters: readonly Chapter[]
  readonly onChair: (chapter: Chapter, architecture: Architecture) => void
  readonly onRestart: () => void
}) {
  const road = useMemo(() => playEurope(run), [run])
  const standing = standingOf(road)
  const start = startOf(run)
  const history = historyOn(run.seed, start)
  const mine = useMemo(() => scoreOfResult(road, run.seed), [road, run.seed])
  const better = mine < history.score
  // Worse than history: why, in three links at most (part 5).
  const why = useMemo(() => {
    if (better) return []
    const refused = refusalOfEra(road, start, LAST_YEAR)
    return [...(refused === null ? [] : [refused]), ...economicChain(road.outcome, 1999, LAST_YEAR, standing)].slice(0, 3)
  }, [better, road, start, standing])
  const lessons = useMemo(() => {
    // The founding era gives the most telling of its money lessons (its trade theory was the 1990 recap's).
    const out: Array<{ id: string; name: string; line: string }> = road.founding === null ? [] : [...foundingLessons(road.founding.outcome).slice(0, 1)]
    // A mechanism the chain above already told, with its country and figure, is not told again (QUESTIONS #55).
    const named = new Set<LessonId>(lessonsInChain(why))
    for (const era of ['maastricht', 'euro', 'future'] as const) {
      const theory = theoryOfEra(era, road.outcome, standing, named, road.founding?.standing.policy.money === 'single', road.founding?.standing.policy.money === 'float', road.founding?.standing.policy.capitalFree ?? true)
      if (theory === null || out.some((l) => l.id === theory.id)) continue
      // The trinity is named once: the founding era's realignments or attacks already did.
      if (theory.id === 'triangle' && out.some((l) => l.id === 'realignments' || l.id === 'quartet')) continue
      out.push(theory)
      named.add(theory.id as LessonId)
    }
    return out
  }, [road, standing, why])
  const euro = standing.nationalCurrency === 0
  const gap = Math.round(history.score - mine)
  // The scale (test round 4: "−428 points" meant nothing): history's road is 0, and easy's adviser,
  // played on the same seed from the same start, is the good score to aim at. History's own cost
  // is no yardstick: from 1950 it is negative (the market's gains count against it).
  const adviserGap = useMemo(() => {
    const adviser = playEurope(playBy(run.seed, adviserDecision, start))
    return Math.max(1, Math.round(history.score - scoreOfResult(adviser, run.seed)))
  }, [run.seed, start, history.score])
  // On this seed: the adviser's votes are drawn like yours, so its score changes from run to run (tester round 7:
  // "about +15" on one run, "+136" on another).
  const scale = `0 is history’s road; the game’s adviser, on this run’s draws, scores +${adviserGap}.`
  // "As good as the adviser" beside +130 against the adviser's +47 undersold the run (test round 4).
  const band =
    gap > adviserGap * 1.1
      ? 'Better than the adviser'
      : gap >= adviserGap * 0.9
      ? 'As good as the adviser'
      : gap > 0
        ? 'Better than history'
        : gap === 0
          ? 'Level with history'
        : gap > -adviserGap
          ? 'A little worse'
          : gap > -3 * adviserGap
            ? 'Worse'
            : 'Far worse'
  const bandState = gap >= 0 ? 'good' : gap > -adviserGap ? 'watch' : 'bad'

  // The total taken apart where the run left history's road, each against history's choice there:
  // the rows add up to the total (tester round 6: "+141 in all, +536 for the customs union").
  const departures = useMemo(() => departuresFromHistory(run), [run])
  // Each row is the figure its effect screen printed (`wholePoints`), and what rounding each row leaves over
  // is said in its own row, so the list still makes the total (tester round 8: +68 in 1957, +67 here).
  const { rows, rounding } = useMemo(() => {
    const whole = wholeRows(
      departures.items.map((d) => d.points),
      gap,
    )
    return {
      rows: departures.items.map((d, i): MoverRow => ({ key: d.key, stopId: d.stop.id, year: d.stop.year, label: d.label, points: whole.rows[i] ?? 0, parts: d.parts })),
      rounding: whole.total - whole.rows.reduce((a, b) => a + b, 0),
    }
  }, [departures, gap])
  const ranked = [...rows].filter((r) => r.points !== 0).sort((a, b) => b.points - a.points)
  const leader = ranked[0] !== undefined && ranked[0].points > 0 ? ranked[0] : undefined
  // The worst choice is named too (tester round 6: Italy 41 % poorer from a 1970 single money, absent).
  const worstRow = ranked.at(-1) !== undefined && ranked.at(-1)!.points < 0 ? ranked.at(-1) : undefined
  const others = rows.filter((r) => r !== leader && r !== worstRow && r.points !== 0)
  const movers = ranked
  // A desktop has the room the phone has not: there the eras and the causes start open (the figure cap is the phone's).
  const [roomy] = useState(() => globalThis.matchMedia?.('(min-width: 1024px)').matches === true)
  const [first, ...rest] = euro ? chapters : []
  // Each era against history's, and the fold's one word for the lot (CLAUDE.md: a folded panel shows its state).
  // Each era's share of the total: the choices made in it, as above, so the eras add up too (tester
  // round 6: "Era by era" skipped 1991–1998 and spoke in another arithmetic).
  const eras = useMemo(() => {
    const list = (start === 1950 ? (['founding', 'maastricht', 'euro', 'future'] as const) : (['maastricht', 'euro', 'future'] as const)).map((era) => ERAS[era])
    const sums = list.map(({ from, to }) => rows.filter((r) => r.year >= from && r.year <= to).reduce((a, r) => a + r.points, 0))
    return list.map(({ from, to }, i) => {
      const points = sums[i] ?? 0
      const choices = rows.filter((r) => r.year >= from && r.year <= to && r.points !== 0).length
      return {
        from,
        to,
        text: `${points > 0 ? '+' : points < 0 ? '\u2212' : ''}${Math.abs(points)} points`,
        past: choices === 0 ? 'history\u2019s choices' : choices === 1 ? 'one choice of yours' : `${COUNT_WORD[choices]?.toLowerCase() ?? 'several'} choices of yours`,
        ahead: Math.sign(points),
      }
    })
  }, [rows, start])
  const erasWord = eras.every((e) => e.ahead > 0) ? 'Ahead' : eras.every((e) => e.ahead < 0) ? 'Behind' : eras.every((e) => e.ahead === 0) ? 'Even' : 'Mixed'
  const left = road.final.left
  // What the votes refused, beside the total and not in it (QUESTIONS #69), and what history's own choices
  // lost on the same votes: why a euro lost to France's no counts 0 against history (tester round 8).
  const refusals = useMemo(() => refusalsOf(run), [run])
  const lostByHistory = useMemo(() => historyLosses(run.seed, start), [run.seed, start])
  const [cause, ...causes] = why
  return (
    <section data-screen="final" data-final-recap className="eu-screen eu-final">
      <div className="eu-final-main">
        <Top
          year={`${start}–2024`}
          kicker="Your Europe against history"
          line={
            <span data-final-verdict className={`eu-striking ${better ? 'text-good' : 'text-bad'}`}>
              {road.outcome.broken ? (standing.nationalCurrency === 0 ? 'The euro did not survive your Europe.' : 'Your union did not survive.') : gap === 0 ? 'Level with history’s choices on this run’s votes.' : better ? 'Better than history’s choices on this run’s votes.' : 'Worse than history’s choices on this run’s votes.'}
            </span>
          }
        />
        <section className="in-plate in-plate--screws eu-plate" aria-label="Against history">
          {/* The two decisive figures: your score, and the adviser's beside history's zero (judges, final screen). */}
          <p data-final-score data-gap={gap} className="eu-score">
            <span className="in-label">Against history</span>
            <span className="eu-score-row">
              <CountUp to={gap} />
              <span className="eu-score-unit">points</span>
              <Verdict state={bandState} word={band} />
            </span>
          </p>
          <p data-final-scale className="eu-note">
            {scale}
          </p>
          {left.length > 0 && (
            <p data-left className="text-sm font-semibold text-bad">
              Voted to leave: {left.map((id) => polityName(id)).join(', ')}.
            </p>
          )}
          <div className="eu-folds">
            <details data-eras open={roomy || undefined} className="ck-fold eu-fold--inner text-sm">
              <summary>
                <span className="ck-fold-title">Era by era</span>
                <span className="ck-fold-state">{erasWord}</span>
              </summary>
              <ul className="eu-list ck-fold-body">
                {eras.map((e) => (
                  <li key={e.from} data-era={e.from}>
                    <span className="text-ink-soft">
                      {e.from}–{e.to}
                    </span>
                    <span className="text-ink">
                      {e.text} <span className="text-ink-soft">· {e.past}</span>
                    </span>
                  </li>
                ))}
                {rounding !== 0 && (
                  <li data-era-rounding={rounding} className="text-ink-soft">
                    Rounding each choice to a whole point: {rounding > 0 ? '+' : '\u2212'}
                    {Math.abs(rounding)}
                  </li>
                )}
                {/* "+100 points" read with no scale (tester round 7): the era rows carry the final's yardstick. */}
                <li data-era-scale className="text-ink-soft">
                  Points on your final score: history’s road 0, easy’s adviser +{adviserGap}.
                </li>
                {left.length > 0 && (
                  <li data-left-years className="text-bad">
                    Left: {left.map((id) => (road.final.exitVoted[id] === undefined ? polityName(id) : `${polityName(id)} (${road.final.exitVoted[id]! - 1})`)).join(', ')}
                  </li>
                )}
              </ul>
            </details>
            {(refusals.length > 0 || lostByHistory.length > 0) && (
              <details data-refusals className="ck-fold eu-fold--inner text-sm">
                <summary>
                  <span className="ck-fold-title">What the votes refused</span>
                  <span className="ck-fold-state">{refusalsWord(refusals)}</span>
                </summary>
                <ul className="eu-list ck-fold-body">
                  {refusals.map((r) => (
                    <li key={`${r.stop.id}|${r.index}`} data-refusal-row={r.stop.id}>
                      <span className="text-ink">{r.lead}</span>
                      <span className={r.word === 'worse' ? 'text-bad' : r.word === 'better' ? 'text-good' : 'text-ink-soft'}>{r.text}</span>
                    </li>
                  ))}
                  {lostByHistory.length > 0 && (
                    <li data-history-losses className="text-ink-soft">
                      {/* "History's own choices, on these votes, lose 'The single market'" read as a fact about 1986
                          (tester round 11): it is the yardstick's draw, said as one. */}
                      {`On this run’s votes, history’s own choices would fail too: ${lostByHistory
                        .map((l) => `${l.cards.map((c) => `“${c.label}”`).join(', ')} (${l.year})`)
                        .join('; ')}, though in history they passed. A reform lost on both roads counts nothing against history.`}
                    </li>
                  )}
                </ul>
              </details>
            )}
            {movers.length > 0 && !better && (
              // Folded, its lid naming the costliest choice in words (the figure cap, test round 4).
              <details data-movers className="ck-fold eu-fold--inner text-sm">
                <summary>
                  <span className="ck-fold-title">What moved it most</span>
                  <span className="ck-fold-state">{(worstRow ?? movers[0]!).label}</span>
                </summary>
                <p className="ck-fold-body text-ink-soft">Where you left history’s road, each against history’s choice there. Together they make the total:</p>
                <ul className="eu-list mt-1">
                  {[...movers].sort((a, b) => a.points - b.points).map((m) => (
                    <Mover key={m.key} mover={m} />
                  ))}
                  {rounding !== 0 && <RoundingRow points={rounding} />}
                </ul>
              </details>
            )}
          </div>
        </section>
        {better && leader !== undefined && (
          // A run that beats history had no reason under its score: "why it cost more" is for a
          // loss, and the left column ended in a void (leftovers, winter 2026). The win's reason is
          // the choice that earned the most against history's at the same stop, open; the rest fold
          // under a count in one word.
          <section data-movers data-why-better className="in-plate eu-plate" aria-label="What made the difference">
            <h2 className="eu-plate-title">What made the difference</h2>
            <ul className="eu-lead">
              <Mover mover={leader} lead />
              {worstRow !== undefined && <Mover mover={worstRow} />}
            </ul>
            {/* What it gained, and what it cost: a choice credited with the whole score while Italy's jobless doubled said only the gain (test round 4). */}
            {moverReason(leader.parts, leader.points) !== '' && (
              <p data-mover-why className="text-sm text-ink">
                {/* Named: "It braced Europe for the shocks after 2024." stood alone under two rows (tester round 7). */}
                <b>{leader.year} · {leader.label}:</b> {moverReason(leader.parts, leader.points).replace(/^It /, 'it ')}
              </p>
            )}
            {(others.length > 0 || rounding !== 0) && (
              <details data-more-movers open={roomy || undefined} className="ck-fold eu-fold--inner text-sm">
                <summary>
                  <span className="ck-fold-title">The rest of your choices</span>
                  <span className="ck-fold-state">{others.length === 0 ? 'Rounding' : (COUNT_WORD[others.length] ?? 'More')}</span>
                </summary>
                <ul className="eu-list ck-fold-body">
                  {others.map((m) => (
                    <Mover key={m.key} mover={m} />
                  ))}
                  {rounding !== 0 && <RoundingRow points={rounding} />}
                </ul>
              </details>
            )}
            <p className="eu-note">Where you left history’s road, each against history’s choice there. Together they make the total.</p>
          </section>
        )}
        {cause !== undefined && (
          // Why it cost more: the first link open, the rest folded under a count in one word.
          <section data-why className="in-plate eu-plate" aria-label="Why it cost more">
            <h2 className="eu-plate-title">Why it cost more</h2>
            <ol className="eu-chain">
              <li data-cause={cause.theory}>
                {cause.text} <b>({cause.theory})</b>
              </li>
            </ol>
            {causes.length > 0 && (
              <details data-more-causes open={roomy || undefined} className="ck-fold eu-fold--inner text-sm">
                <summary>
                  <span className="ck-fold-title">More causes</span>
                  <span className="ck-fold-state">{COUNT_WORD[causes.length] ?? 'More'}</span>
                </summary>
                <ol className="eu-chain ck-fold-body">
                  {causes.map((link) => (
                    <li key={link.text} data-cause={link.theory}>
                      {link.text} <b>({link.theory})</b>
                    </li>
                  ))}
                </ol>
              </details>
            )}
          </section>
        )}
      </div>
      <div className="eu-final-side">
        <div className="in-plate eu-plate">
          <SupportGauge value={unionSupport(road.final.support)} />
          <BalassaGauge architecture={standing} />
          <p data-rodrik={rodrik(standing).corner} className="eu-note">
            {/* Plain words first, the name after (tester round 7: "Pick two of three" read as a textbook). */}
            <span className="font-semibold text-ink">Markets, nations, democracy: only two at once (Rodrik).</span> {rodrikLine(rodrik(standing))}
          </p>
        </div>
        {lessons.length > 0 && (
          <div data-lessons className="in-plate eu-plate">
            <Lesson lesson={lessons[0]} />
            {lessons.length > 1 && (
              // The rest folds, its lid saying how many in a word (CLAUDE.md: a folded panel shows its state).
              <details data-more-lessons open={roomy || undefined} className="ck-fold eu-fold--inner text-sm">
                <summary>
                  <span className="ck-fold-title">More theories you lived</span>
                  <span className="ck-fold-state">{COUNT_WORD[lessons.length - 1] ?? 'More'}</span>
                </summary>
                <div className="ck-fold-body space-y-2">
                  {lessons.slice(1).map((lesson) => (
                    <Lesson key={lesson.id} lesson={lesson} />
                  ))}
                </div>
              </details>
            )}
          </div>
        )}
        {/* The primary key replays this mode; the chair is another mode, so it is the secondary (test round 4). */}
        <Primary onClick={onRestart} hooks={{ 'data-restart': '' }}>
          Play again from {start}
        </Primary>
        {first !== undefined && (
          <div data-chair className="in-plate eu-plate eu-next">
            <p className="eu-note">Or run the euro you built, in its crises:</p>
            <div className="flex flex-wrap gap-2">
              {/* Named by their crisis, not their years: the dates are on the chair's own screen (figure cap). */}
              {[first, ...rest].map((chapter, index) => (
                <button key={chapter.id} type="button" data-play-chapter={chapter.id} data-take-chair={index === 0 || undefined} onClick={() => onChair(chapter, standing)} className="in-key in-key--paper">
                  {index === 0 ? `Take the ECB chair: ${lowerFirst(chapter.title)}` : `Or ${lowerFirst(chapter.title)}`}
                </button>
              ))}
            </div>
          </div>
        )}
        {!euro && (
          // Without the euro the chair is not offered, and the screen used to fall silent about why.
          <p data-no-euro className="eu-note">
            Your Europe kept its national currencies, so there is no euro crisis to chair.
          </p>
        )}
        <p className="text-center">
          <Link to="/campaign/sandbox" data-open-sandbox className="eu-link">
            The sandbox
          </Link>
        </p>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- the flow

/** The eras that end in the years just run and have not been recapped (the last one is the final screen). */
function eraToRecap(state: EuropeState, to: number): EraId | null {
  // The founding era is recapped only on a run that lived it.
  const eras = startOf(state.run) === 1950 ? (['founding', 'maastricht', 'euro'] as const) : (['maastricht', 'euro'] as const)
  for (const era of eras) {
    if (!state.recapped.includes(era) && ERAS[era].to <= to) return era
  }
  return null
}

/** The years that follow the last decision: up to the next stop, or the end. */
function segmentOf(run: EuropeRun): { readonly from: number; readonly to: number; readonly next: StopView | null } {
  const last = run.decisions.at(-1)
  const lastStop = EUROPE_STOPS.find((s) => s.id === last?.stop)
  const next = nextStop(run)
  return { from: lastStop?.year ?? 1991, to: next === null ? LAST_YEAR : next.stop.year - 1, next }
}

export function BuildEurope({
  difficulty,
  difficultyChosen,
  seed,
  onDifficulty,
  onChair,
  otherModes,
}: {
  readonly difficulty: Difficulty
  readonly difficultyChosen: boolean
  /** A fresh seed, used only when no run is saved. */
  readonly seed: string
  readonly onDifficulty: (difficulty: Difficulty) => void
  readonly onChair: (chapter: Chapter, architecture: Architecture) => void
  readonly otherModes: ReactNode | null
}) {
  const [state, setState] = useState<EuropeState>(() => loadEurope(seed, difficultyChosen))
  const root = useRef<HTMLDivElement>(null)
  const move = (next: EuropeState): void => {
    setState(next)
    saveEurope(next)
  }
  const go = (phase: EuropePhase): void => move({ ...state, phase })

  useEffect(() => {
    root.current?.scrollIntoView?.({ block: 'start' })
  }, [state.phase, state.run])

  // The phone's back gesture stays in the game (tester round 9: it left Build Europe). Each screen of a game under
  // way is a history entry; back from the cards returns to the moment, and elsewhere keeps the screen (what was
  // decided is decided). Home stays one tap away.
  const latest = useRef(state)
  useEffect(() => {
    latest.current = state
  }, [state])
  const inGame = state.phase !== 'difficulty' && state.phase !== 'arrival' && state.phase !== 'final'
  useEffect(() => {
    if (!inGame || typeof window === 'undefined') return
    window.history.pushState({ ...(window.history.state as object | null), europe: `${state.phase}:${state.run.decisions.length}` }, '')
  }, [inGame, state.phase, state.run.decisions.length])
  useEffect(() => {
    if (!inGame || typeof window === 'undefined') return
    const onPop = (): void => {
      const now = latest.current
      if (now.phase === 'cards') {
        const next = { ...now, phase: 'moment' as const }
        setState(next)
        saveEurope(next)
      } else window.history.pushState({ ...(window.history.state as object | null), europe: `${now.phase}:${now.run.decisions.length}` }, '')
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [inGame])

  const { run } = state
  const view = useMemo(
    () => (state.phase === 'moment' || state.phase === 'cards' ? nextStop(run) : null),
    [state.phase, run],
  )
  const segment = useMemo(() => (state.phase === 'run' || state.phase === 'recap' ? segmentOf(run) : null), [state.phase, run])
  const segmentRoad = useMemo(() => (segment === null ? null : playEurope(run, segment.to)), [segment, run])
  const lastStop = EUROPE_STOPS.find((s) => s.id === run.decisions.at(-1)?.stop)
  const momentVote = useMemo(() => (state.phase === 'moment' ? secondVoteOf(run, run.decisions.at(-1)?.stop) : null), [state.phase, run])
  const chapters = CHAPTERS.filter((chapter) => chapter.scenario !== null)

  const restart = (): void => move({ phase: 'moment', run: { seed: `${run.seed}+`, decisions: [], ...(startOf(run) === 1950 ? { start: 1950 as const } : {}) }, selected: [], recapped: [] })

  const afterYears = (): void => {
    if (segment === null) return
    const era = eraToRecap(state, segment.to)
    if (era !== null) move({ ...state, phase: 'recap' })
    else move({ ...state, phase: segment.next === null ? 'final' : 'moment' })
  }

  let screen: ReactNode = null
  switch (state.phase) {
    case 'difficulty':
      screen = (
        <DifficultyScreen
          initial={difficulty}
          onDone={(chosen) => {
            onDifficulty(chosen)
            go('arrival')
          }}
        />
      )
      break
    case 'arrival':
      screen = (
        <ArrivalScreen
          onStart={(start) => move({ ...state, run: start === 1950 ? { ...run, start } : { seed: run.seed, decisions: run.decisions }, phase: 'moment' })}
          otherModes={otherModes}
        />
      )
      break
    case 'moment':
      screen =
        view === null ? (
          <FinalScreen run={run} chapters={chapters} onChair={onChair} onRestart={restart} />
        ) : (
          <MomentScreen
            view={view}
            run={run}
            seed={run.seed}
            secondVote={momentVote !== null && momentVote.year >= view.stop.year ? momentVote : null}
            onNext={() => move({ ...state, phase: 'cards', selected: [] })}
          />
        )
      break
    case 'cards':
      screen =
        view === null ? null : (
          <CardsScreen
            key={view.stop.id}
            view={view}
            run={run}
            difficulty={difficulty}
            selected={state.selected}
            onSelect={(selected) => move({ ...state, selected })}
            onPropose={(selected) => {
              const next = decisionWith(run, { stop: view.stop.id, cards: selected })
              const vote = voteAt(next, view.stop.id)
              const toVote = vote !== null && (vote.step.result.treaty || !vote.step.passed)
              move({ ...state, run: next, selected: [], phase: toVote ? 'vote' : 'effect' })
            }}
          />
        )
      break
    case 'vote':
      screen =
        lastStop === undefined ? null : (
          <VoteScreen
            key={lastStop.id}
            stop={lastStop}
            run={run}
            onDecide={(remedy) => {
              if (remedy === null) return go('effect')
              const decisions = run.decisions.map((d, i) => (i === run.decisions.length - 1 ? { ...d, onRefusal: remedy } : d))
              move({ ...state, run: { ...run, decisions }, phase: 'effect' })
            }}
          />
        )
      break
    case 'effect':
      screen = lastStop === undefined ? null : <EffectScreen stop={lastStop} run={run} onNext={() => go('run')} />
      break
    case 'run':
      screen =
        segment === null || segmentRoad === null ? null : (
          <RunScreen key={`${segment.from}-${segment.to}`} road={segmentRoad} run={run} from={segment.from} to={segment.to} stopId={lastStop?.id} onDone={afterYears} />
        )
      break
    case 'recap': {
      const era = segment === null ? null : eraToRecap(state, segment.to)
      screen =
        era === null || segment === null ? null : (
          <RecapScreen
            era={era}
            run={run}
            next={segment.next === null ? null : { year: segment.next.stop.year, title: segment.next.stop.title }}
            ranTo={segment.to}
            onContinue={() => move({ ...state, recapped: [...state.recapped, era], phase: segment.next === null ? 'final' : 'moment' })}
          />
        )
      break
    }
    case 'final':
      screen = <FinalScreen run={run} chapters={chapters} onChair={onChair} onRestart={restart} />
      break
  }
  return (
    <div ref={root} data-story-phase={state.phase === 'moment' && view === null ? 'final' : state.phase} className="eu scroll-mt-4">
      {screen}
    </div>
  )
}
