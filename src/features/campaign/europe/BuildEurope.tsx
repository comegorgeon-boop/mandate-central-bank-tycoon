import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  CHAPTERS,
  ERAS,
  FOUNDING_MEMBERS,
  EUROPE_STOPS,
  HISTORICAL_SHOCKS,
  HISTORY_MEMBERS,
  LAST_YEAR,
  POLITIES,
  adviserDecision,
  cardAvailable,
  cardsOf,
  cardsOn,
  momentOf,
  weightiestChoices,
  hashGaussian,
  nextStop,
  playEurope,
  previewOf,
  remedies,
  roadVerdict,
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
  type ReformCard,
  type StopView,
  economicChain,
  refusalLink,
  foundingLessons,
} from '../../../simulation/index.ts'
import { Led, Meter, Odometer, Verdict } from '../../../components/instrument/parts.tsx'
import { BalassaGauge, Bar, Primary, SovereigntyGauge, SupportGauge, Top, supportWord } from './pieces.tsx'
import {
  PolityName,
  barName,
  countriesIn,
  historyOn,
  memberName,
  peakLine,
  peakOf,
  peakRows,
  polityName,
  foundingRecap,
  integrationGain,
  sameGain,
  shockRows,
  strikingLine,
  theoryOfEra,
  unionSupport,
  refusalOfEra,
  worstOf,
  type PeakRow,
} from './europeView.ts'
import { loadEurope, saveEurope, type EuropePhase, type EuropeState } from './europeStorage.ts'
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
  { id: 'easy', name: 'Easy', line: 'An adviser tells you what to sign. Follow them and your Europe beats history.' },
  { id: 'medium', name: 'Medium', line: 'You see what each reform will cause, and its real chances.' },
  { id: 'hard', name: 'Hard', line: 'You have the debate and the polls, like the governments.' },
]

const cols = (n: number): CSSProperties => ({ ['--cols' as string]: n })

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

const STEPS: readonly string[] = ['You propose reforms.', 'The countries ratify them, or not.', 'Time moves on to 2024, crises included. You compare with history.']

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
          Or start at Maastricht, in 1991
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
        <span className="ck-fold-state">lowest: {rowName(PolityName(rows[0]?.id ?? 'uk'))}</span>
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

/** The situation: your Europe's members, the year before the stop. */
function NowPlate({ outcome, year }: { readonly outcome: HistoryOutcome; readonly year: number }) {
  const rows = countriesIn(outcome, year)
  if (rows.length === 0) return null
  const maxU = Math.max(10, ...rows.map((r) => r.unemployment))
  const maxS = Math.max(3, ...rows.map((r) => r.spread))
  return (
    <section className="in-plate eu-plate" aria-label={`Your Europe in ${year}`} data-now="">
      <h2 className="eu-plate-title">Your Europe in {year}</h2>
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
            <Bar tone="jobs" value={c.unemployment} max={maxU} text={`${c.unemployment.toFixed(0)} %`} />
            <Bar tone="borrow" value={c.spread} max={maxS} text={`+${c.spread.toFixed(1)}`} />
          </Fragment>
        ))}
      </div>
      <p className="eu-note">Borrowing cost: points above Germany’s rate.</p>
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
  readonly line: string
  readonly bar: string
  readonly tick: string
  readonly chip: boolean
}) {
  const max = Math.max(10, ...rows.flatMap((r) => [r.yours, r.other]))
  return (
    <>
      <p className="eu-proj-line" aria-live="polite" data-peak-line="">
        {line}
      </p>
      <div className="eu-rows eu-rows--delta">
        {rows.map((r) => {
          const gap = Math.round(r.yours - r.other)
          return (
            <Fragment key={r.id}>
              <span className="eu-country" data-shock-member={chip ? undefined : r.id}>
                {barName(r.id)}
              </span>
              <Bar tone="jobs" value={r.yours} max={max} mark={r.other} text={`${r.yours.toFixed(0)} %`} />
              {chip ? (
                <span className={gap === 0 ? 'eu-delta eu-delta--same' : 'eu-delta'}>{gap === 0 ? 'same' : `${gap > 0 ? '+' : '−'}${Math.abs(gap)}`}</span>
              ) : (
                <span className="eu-note tabular-nums">{r.other.toFixed(0)} %</span>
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

// ---------------------------------------------------------------- 1. the moment

/** The band mini-game, optional, at the stops where the bands are chosen (CAMPAGNE part 8). */
const PROLOGUE: Readonly<Record<string, { readonly chapter: 'snake' | 'ems'; readonly line: string }>> = {
  snake: { chapter: 'snake', line: 'Try holding a currency in the snake first' },
  'monetary-system': { chapter: 'ems', line: 'Try holding a currency in the EMS first' },
}

function MomentScreen({ view, seed, onNext }: { readonly view: StopView; readonly seed: string; readonly onNext: () => void }) {
  const { stop } = view
  const to = Math.min(stop.year + 3, LAST_YEAR)
  const rows = useMemo<readonly PeakRow[]>(() => {
    if (!stop.crisis || stop.year < 1999) return []
    const yours = runHistory(view.road.choices, HISTORICAL_SHOCKS, to)
    return shockRows(yours, historyOn(seed).outcome, stop.year, to).map((row) => ({ id: row.member, yours: row.yours, other: row.record }))
  }, [stop, view.road, seed, to])
  const worst = rows[0]
  return (
    <section data-screen="moment" data-stop={stop.id} className="eu-screen">
      <Top year={String(stop.year)} kicker={stop.title} line={momentOf(view)} />
      {rows.length > 0 && worst !== undefined ? (
        <section data-shock className="in-plate in-plate--screws eu-plate" aria-label="The worst unemployment ahead, if you add nothing">
          <h2 className="eu-plate-title">If you add nothing: worst jobless rate to {to}</h2>
          <PeakChart
            rows={rows}
            line={`${memberName(worst.id).charAt(0).toUpperCase()}${memberName(worst.id).slice(1)} would reach ${worst.yours.toFixed(0)} %. In history: ${worst.other.toFixed(0)} %.`}
            bar="your Europe"
            tick="history"
            chip={false}
          />
        </section>
      ) : (
        <NowPlate outcome={view.road.outcome} year={stop.year - 1} />
      )}
      <div className="in-plate eu-plate">
        <SupportGauge value={unionSupport(view.state.support)} />
        <SovereigntyGauge architecture={view.standing} founding={view.founding} />
      </div>
      <Primary onClick={onNext}>Choose the response</Primary>
      {PROLOGUE[stop.id] !== undefined && (
        <p className="text-center">
          <Link to={`/campaign/prologue/${PROLOGUE[stop.id]!.chapter}`} data-play-prologue={PROLOGUE[stop.id]!.chapter} className="eu-link">
            {PROLOGUE[stop.id]!.line}
          </Link>
        </p>
      )}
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
  projection,
  onToggle,
}: {
  readonly card: ReformCard
  readonly chosen: boolean
  /** One of a group that excludes each other: a round lamp, not a square one. */
  readonly exclusive: boolean
  readonly advised: boolean
  readonly projection: string | null
  readonly onToggle: () => void
}) {
  return (
    <button type="button" data-option={card.id} data-exclusive={exclusive || undefined} aria-pressed={chosen} onClick={onToggle} className="eu-keycap">
      <span className={exclusive ? 'eu-keycap-led eu-keycap-led--round' : 'eu-keycap-led'} aria-hidden="true" />
      <span className="eu-keycap-name">{card.label}</span>
      {(card.history === true || advised) && (
        <span className="eu-keycap-tags">
          {card.history === true && (
            <span data-history-mark className="eu-keycap-tag">
              What history chose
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

function projectionLine(view: StopView, run: EuropeRun, card: ReformCard): string {
  const passes = previewOf(view, [card.id]).passes
  const odds = `Passes: ${Math.round(passes * 100)} %`
  const to = Math.min(view.stop.year + 4, LAST_YEAR)
  if (to < 1999 || card.kind === 'nothing') return odds
  const outcome = playEurope(decisionWith(run, { stop: view.stop.id, cards: [card.id] }), to).outcome
  const worst = worstOf(outcome, Math.max(1999, view.stop.year), to)
  return `${odds} · by ${to}, worst slump ${worst.value.toFixed(0)} % (${memberName(worst.member)})`
}

function oddsState(share: number): string {
  return share >= 0.7 ? 'var(--color-led-good)' : share >= 0.4 ? 'var(--color-led-watch)' : 'var(--color-led-bad)'
}

function CardsScreen({
  view,
  run,
  difficulty,
  selected,
  onSelect,
  onPropose,
}: {
  readonly view: StopView
  readonly run: EuropeRun
  readonly difficulty: Difficulty
  readonly selected: readonly string[]
  readonly onSelect: (next: readonly string[]) => void
  readonly onPropose: () => void
}) {
  const { stop } = view
  const cards = useMemo(() => cardsOn(view).filter((card) => cardAvailable(card, view.standing, view.founding)), [view])
  // Cards of one group exclude each other: they wear round lamps, and the line says so.
  const exclusive = useMemo(
    () => new Set(cards.filter((card) => card.group !== undefined && cards.some((o) => o !== card && o.group === card.group)).map((card) => card.id)),
    [cards],
  )
  const advised = useMemo(() => (difficulty === 'easy' ? adviserDecision(view).cards : []), [difficulty, view])
  const projections = useMemo(
    () => (difficulty === 'medium' ? Object.fromEntries(cards.map((card) => [card.id, projectionLine(view, run, card)])) : null),
    [difficulty, cards, view, run],
  )
  const preview = useMemo(() => previewOf(view, selected), [view, selected])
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
  const horizon = Math.min(stop.year + 4, LAST_YEAR)
  const projects = difficulty !== 'hard' && view.founding === null && horizon >= 1999
  const nothingId = cards.find((card) => card.kind === 'nothing')?.id ?? 'nothing'
  const nothingRoad = useMemo(
    () => (projects ? playEurope(decisionWith(run, { stop: stop.id, cards: [nothingId] }), horizon).outcome : null),
    [projects, run, stop.id, nothingId, horizon],
  )
  const yoursRoad = useMemo(
    () => (!projects ? null : proposesNothing ? nothingRoad : playEurope(decisionWith(run, { stop: stop.id, cards: selected }), horizon).outcome),
    [projects, proposesNothing, nothingRoad, run, stop.id, selected, horizon],
  )
  const peaks = useMemo(
    () => (yoursRoad === null || nothingRoad === null ? [] : peakRows(yoursRoad, nothingRoad, Math.max(1999, stop.year), horizon, 4)),
    [yoursRoad, nothingRoad, stop.year, horizon],
  )

  const moves = preview.odds.length > 0
  const label = selected.length === 0 ? 'Choose at least one card' : proposesNothing ? 'Propose nothing' : !moves ? 'Confirm' : preview.treaty ? 'Propose the treaty' : 'Propose the law'
  const caption =
    selected.length === 0 ? 'Press the reforms you want to sign.' : proposesNothing ? 'No vote to lose.' : !moves ? 'Nothing to ratify.' : preview.treaty ? 'Then every country ratifies it, or not.' : 'Then the Council votes.'
  const advisedNames = cardsOf(stop)
    .filter((card) => advised.includes(card.id))
    .map((card) => (POLITIES.some((p) => card.label.startsWith(p.name)) ? card.label : card.label.charAt(0).toLowerCase() + card.label.slice(1)))
  const polls = Math.max(0, Math.min(1, preview.passes + hashGaussian(0, 0.15, run.seed, stop.id, selected.join('+'))))
  const shownOdds = difficulty === 'hard' ? Math.round(polls * 20) * 5 : Math.round(preview.passes * 100)
  return (
    <section data-screen="cards" data-choice={stop.id} className="eu-wide eu-ck">
      <div className="ck-sit grid gap-2">
        <Top year={String(stop.year)} kicker={stop.title} line={exclusive.size > 0 ? 'Sign one or more. Round lamps: only one of them.' : 'Sign one or more. Each reform costs support.'} />
        <NowPlate outcome={view.road.outcome} year={stop.year - 1} />
      </div>

      {peaks.length > 0 && (
        <section className="in-plate in-plate--screws ck-proj eu-plate" aria-label={`Worst jobless rate to ${horizon}, with your reforms and with none`} data-live-projection="">
          <h2 className="eu-plate-title">Worst jobless rate to {horizon}</h2>
          <PeakChart rows={peaks} line={peakLine(peaks, horizon, !proposesNothing)} bar="with your reforms" tick="if you sign nothing" chip />
        </section>
      )}

      <section className="in-plate in-plate--deck in-plate--screws ck-res eu-res" aria-label="Your reserves" data-reserves="">
        <h2 className="ck-res-title">Your reserves</h2>
        <SupportGauge value={supportAfter} before={supportNow} />
        <SovereigntyGauge architecture={preview.to} founding={preview.foundingTo ?? view.founding} />
        <Meter
          name="Ratification"
          value={moves ? shownOdds : 0}
          segments={12}
          colour={oddsState(shownOdds / 100)}
          read={
            !moves ? (
              'no vote'
            ) : difficulty === 'hard' ? (
              <span data-polls>polls: about {shownOdds} %</span>
            ) : (
              <span data-odds>passes: {shownOdds} %</span>
            )
          }
        />
        <ByCountry support={view.state.support} />
      </section>

      <section className="in-plate in-plate--deck eu-deck" aria-label="The reforms on the table">
        {difficulty === 'easy' && (
          <p data-adviser-line className="eu-adviser">
            The adviser: <b>{advisedNames.length === 0 ? 'propose nothing.' : `sign ${advisedNames.length > 1 ? `${advisedNames.slice(0, -1).join(', ')} and ${advisedNames.at(-1)}` : advisedNames[0]}.`}</b>
          </p>
        )}
        <div className="eu-keys">
          {cards.map((card) => (
            <ReformKey
              key={card.id}
              card={card}
              chosen={selected.includes(card.id)}
              exclusive={exclusive.has(card.id)}
              advised={advised.includes(card.id)}
              projection={projections?.[card.id] ?? null}
              onToggle={() => onSelect(toggleCard(stop, selected, card.id))}
            />
          ))}
        </div>
        {debate.length > 0 && (
          <ul className="eu-debate">
            {debate.map((line) => (
              <li key={line.adviser} data-adviser={line.adviser}>
                <b>{line.label}:</b> {line.line}
              </li>
            ))}
          </ul>
        )}
        <div className="eu-commit">
          <Primary onClick={onPropose} disabled={selected.length === 0}>
            {label}
          </Primary>
          <p className="eu-commit-read">{caption}</p>
        </div>
      </section>
    </section>
  )
}

// ---------------------------------------------------------------- 3. the ratification

const REMEDY: Readonly<Record<OnRefusal, { readonly label: string; readonly line: string }>> = {
  abandon: { label: 'Give up', line: 'The treaty is dropped. Nothing changes.' },
  revote: { label: 'Vote again next year', line: 'With guarantees to those who said no — Ireland voted twice.' },
  optOut: { label: 'Grant an opt-out', line: 'The treaty passes; those who said no stay out of it.' },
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
  const blocker = step.result.votes.filter((v) => !v.yes).sort((a, b) => b.cost - a.cost)[0]
  const line = passed
    ? step.result.treaty
      ? 'Ratified by every country.'
      : 'Passed in the Council.'
    : blocker === undefined
      ? 'It did not pass.'
      : refusalLink(PolityName(blocker.polity), blocker.cost, step.before.support[blocker.polity] ?? 0, depth, stop.year)
  const why = typeof line === 'string' ? line : line.text
  const choosing = !passed && decided === undefined
  const yes = step.result.votes.filter((v) => v.yes).length
  return (
    <section data-screen="vote" data-passed={passed} className="eu-screen">
      <Top year={String(stop.year)} kicker={step.result.treaty ? 'The ratification' : 'The Council votes'} line={why} />
      <section className="in-plate in-plate--screws eu-plate eu-vote-plate" aria-label={`${yes} of ${step.result.votes.length} said yes`}>
        <span className={passed ? 'eu-stamp eu-stamp--yes' : 'eu-stamp eu-stamp--no'}>{passed ? (step.result.treaty ? 'Ratified' : 'Passed') : 'Rejected'}</span>
        <ul data-votes className="eu-votes">
          {step.result.votes.map((v) => (
            <li key={v.polity} data-vote={v.polity} data-yes={v.yes}>
              <span className="eu-vote-name">{rowName(PolityName(v.polity))}</span>
              <Led state={v.yes ? 'good' : 'bad'} />
              <span className={v.yes ? 'eu-vote-word text-good' : 'eu-vote-word text-bad'}>{v.yes ? 'Yes' : 'No'}</span>
              <span className="eu-vote-how">{METHOD[v.method]}</span>
            </li>
          ))}
        </ul>
      </section>
      {choosing && (
        <div className="grid gap-2">
          {remedies(step).map((id) => (
            <button key={id} type="button" data-option={id} data-remedy={id} aria-pressed={remedy === id} onClick={() => setRemedy(id)} className="eu-choice">
              <Led state={remedy === id ? 'good' : 'watch'} />
              <span className="eu-choice-name">{REMEDY[id].label}</span>
              <span className="eu-choice-line">{REMEDY[id].line}</span>
            </button>
          ))}
        </div>
      )}
      <Primary onClick={() => onDecide(choosing ? remedy : null)} disabled={choosing && remedy === null}>
        {choosing ? (remedy === null ? 'Choose what to do' : 'Decide') : 'See what changes'}
      </Primary>
    </section>
  )
}

// ---------------------------------------------------------------- 4. the immediate effect

function EffectScreen({ stop, run, onNext }: { readonly stop: EuropeStop; readonly run: EuropeRun; readonly onNext: () => void }) {
  const decision = run.decisions.find((d) => d.stop === stop.id)
  const vote = useMemo(() => voteAt(run, stop.id), [run, stop.id])
  const road = useMemo(() => playEurope(run, stop.year), [run, stop.year])
  const signed = cardsOf(stop).filter((card) => decision?.cards.includes(card.id) === true)
  const lines: string[] = []
  /** What each signed reform brings, now that it is won: the reward comes first (BRIEF: an immediate reaction). */
  const gains: Array<{ readonly id: string; readonly when: string; readonly brings: string }> = []
  const step = vote?.step
  if (step !== undefined) {
    if (step.passed) {
      for (const card of signed.filter((c) => c.raise !== undefined || c.cap !== undefined || c.found !== undefined || c.adoptsMajority === true)) {
        const from = card.effective ?? stop.effective ?? stop.year
        gains.push({ id: card.id, when: card.label.includes(String(from)) ? card.label : from > stop.year + 1 ? `${card.label}, from ${from}` : `${card.label}, in force`, brings: card.brings })
      }
      for (const id of step.granted) lines.push(`${PolityName(id)} stays out of it.`)
    } else if (decision?.onRefusal === 'revote') {
      lines.push(`A second vote in ${stop.year + 1}, with guarantees.`)
    } else {
      lines.push('The treaty is dropped.')
    }
  }
  for (const card of signed) {
    if (card.refuseEuro !== undefined || card.refuseEntry !== undefined || card.depart !== undefined) lines.push(`${card.label}.`)
  }
  if (lines.length === 0 && gains.length === 0) lines.push('Nothing new: Europe goes on as it is.')
  const now = stop.year < 1991 ? (road.founding?.final ?? road.final) : road.final
  const before = unionSupport(step?.before.support ?? now.support)
  const after = unionSupport(step?.after.support ?? now.support)
  const standing = standingOf(road)
  const founding = stop.year < 1991 ? (road.founding?.standing ?? null) : null
  const delta = Math.round(after - before)
  return (
    <section data-screen="effect" className="eu-screen">
      <Top
        year={String(stop.year)}
        kicker="What changes now"
        line={<span data-effect-line>{delta === 0 ? 'Support holds.' : delta < 0 ? `Support falls by ${-delta}.` : `Support rises by ${delta}.`}</span>}
      />
      <section className="in-plate in-plate--screws eu-plate" aria-label="The support of the peoples, now">
        <span className="in-label">Support of the peoples</span>
        <div className="eu-big">
          <span className="in-num">
            <Odometer from={before} to={after} decimals={0} />
          </span>
          {delta !== 0 && <span className="eu-delta">{`${delta > 0 ? '+' : '−'}${Math.abs(delta)} by your choice`}</span>}
          <Verdict state={after >= 55 ? 'good' : after >= 45 ? 'watch' : 'bad'} word={supportWord(after)} />
        </div>
      </section>
      <ul data-effects className="eu-effects">
        {gains.map((gain) => (
          <li key={gain.id} data-gain={gain.id}>
            <span className="font-semibold">{gain.when}.</span> <span className="text-good">+ {gain.brings}</span>
          </li>
        ))}
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <div className="in-plate eu-plate">
        <SovereigntyGauge architecture={standing} founding={founding} />
        <BalassaGauge architecture={standing} founding={founding} />
      </div>
      <Primary onClick={onNext}>Let the years pass</Primary>
    </section>
  )
}

// ---------------------------------------------------------------- the years run

const YEAR_MS = 650

function foundingName(id: string): string {
  const name = FOUNDING_MEMBERS.find((m) => m.id === id)?.name ?? id
  return name.charAt(0).toUpperCase() + name.slice(1)
}

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

function RunScreen({
  road,
  run,
  from,
  to,
  onDone,
}: {
  readonly road: EuropeResult
  readonly run: EuropeRun
  readonly from: number
  readonly to: number
  readonly onDone: () => void
}) {
  const [year, setYear] = useState(from)
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  }, [onDone])
  useEffect(() => {
    if (year >= to) {
      const id = setTimeout(() => done.current(), YEAR_MS * 1.6)
      return () => clearTimeout(id)
    }
    const id = setTimeout(() => setYear((y) => y + 1), YEAR_MS)
    return () => clearTimeout(id)
  }, [year, to])

  const record = useMemo(() => historyOn(run.seed, startOf(run)), [run])
  const economy = road.outcome.years.find((y) => y.year === year)
  const past = record.outcome.years.find((y) => y.year === year)
  // Before the euro, the founding economy: unemployment and inflation, member by member.
  const early = economy === undefined && road.founding !== null ? road.founding.outcome.years.find((y) => y.year === year) : undefined
  const earlyPast = early === undefined ? undefined : record.founding?.years.find((y) => y.year === year)
  const support = (year < 1991 && road.founding !== null ? road.founding.support : road.support).find((s) => s.year === year + 1)?.support ?? {}
  const event = EUROPE_STOPS.filter((s) => s.year <= year && s.year > from).at(-1)

  // One sentence: the worst-hit member this year, against history.
  let say = ''
  if (economy !== undefined) {
    const worst = [...economy.members].filter((m) => m.inArea && m.id !== 'rest').sort((a, b) => b.unemployment - a.unemployment)[0]
    const then = past?.members.find((m) => m.id === worst?.id)
    if (worst !== undefined) say = `${capital(memberName(worst.id))}: ${worst.unemployment.toFixed(0)} % jobless in your Europe.${then !== undefined ? ` In history: ${then.unemployment.toFixed(0)} %.` : ''}`
  } else if (early !== undefined) {
    const worst = [...early.members].filter((m) => m.member).sort((a, b) => b.unemployment - a.unemployment)[0]
    const then = earlyPast?.members.find((m) => m.id === worst?.id)
    if (worst !== undefined) say = `${foundingName(worst.id)}: ${worst.unemployment.toFixed(0)} % jobless in your Europe.${then !== undefined ? ` In history: ${then.unemployment.toFixed(0)} %.` : ''}`
  } else {
    const value = unionSupport(support)
    if (value > 0) say = `The peoples’ support: ${supportWord(value).toLowerCase()}.`
  }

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
            {event !== undefined ? `${event.title}. ${event.moment}` : 'Your Europe, as you built it.'}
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
                {earlyPast !== undefined && (
                  <span>
                    <span className="eu-swatch eu-swatch--mark" aria-hidden="true" /> history
                  </span>
                )}
              </p>
              <ul data-run-members className="eu-run-rows">
                {early.members
                  .filter((m) => m.member)
                  .map((m) => {
                    const then = earlyPast?.members.find((p) => p.id === m.id)
                    return (
                      <li key={m.id} data-run-member={m.id} className="eu-run-row">
                        <span className="eu-country">{rowName(foundingName(m.id))}</span>
                        <span className="eu-run-bars">
                          <Bar tone="jobs" value={m.unemployment} max={20} mark={then?.unemployment} text={`${m.unemployment.toFixed(0)} %`} />
                          <Bar thin tone="infl" value={Math.max(0, m.inflation)} max={20} text={`${m.inflation.toFixed(0)} %`} />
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
                  <span className="eu-swatch eu-swatch--borrow" aria-hidden="true" /> Borrowing cost
                </span>
                {past !== undefined && (
                  <span>
                    <span className="eu-swatch eu-swatch--mark" aria-hidden="true" /> history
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
                        <Bar tone="jobs" value={m.unemployment} max={30} mark={then?.unemployment} text={`${m.unemployment.toFixed(0)} %`} />
                        <Bar thin tone="borrow" value={Math.max(0, m.spread) / 100} max={10} text={`+${(Math.max(0, m.spread) / 100).toFixed(1)}`} />
                      </span>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </div>
        {say !== '' && (
          <p className="eu-stage-say" aria-live="polite" data-run-say="">
            {say}
          </p>
        )}
        <button type="button" data-skip onClick={() => done.current()} className="in-key">
          Skip
        </button>
      </div>
    </section>
  )
}

/**
 * A country's name in a bar row, short enough for a phone's column:
 * "Belgium and th…" and "The United Kin…" were cut in the captures.
 */
function rowName(name: string): string {
  const short: Readonly<Record<string, string>> = {
    'the united kingdom': 'Britain',
    'the netherlands': 'Netherlands',
    'belgium and the rest': 'Belgium & co.',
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

function RecapScreen({
  era,
  run,
  next,
  onContinue,
}: {
  readonly era: EraId
  readonly run: EuropeRun
  readonly next: number | null
  readonly onContinue: () => void
}) {
  const { from, to } = ERAS[era]
  const road = useMemo(() => playEurope(run, to), [run, to])
  const standing = standingOf(road)
  const support = unionSupport(road.final.support)
  const record = historyOn(run.seed, startOf(run)).outcome
  const founding = era === 'founding' ? road.founding : null
  const early = useMemo(
    () => (founding === null ? null : foundingRecap(founding.outcome, historyOn(run.seed, 1950).founding ?? founding.outcome, founding.standing)),
    [founding, run.seed],
  )
  const striking =
    early !== null
      ? early
      : era === 'maastricht'
      ? {
          text:
            standing.nationalCurrency === 0
              ? `Your Europe enters 1999 with one money, ${PEOPLES[supportWord(support)] ?? 'its peoples divided'}.`
              : `Your Europe enters 1999 without one money, ${PEOPLES[supportWord(support)] ?? 'its peoples divided'}.`,
          good: support >= 55,
        }
      : strikingLine(road.outcome, record, from, to)
  const later = useMemo(() => theoryOfEra(era, road.outcome, standing), [era, road.outcome, standing])
  const theory = early?.theory ?? later
  // A failure says why: its chain of causes, each with the theory that predicted it.
  // A proposal finally refused says why too, and comes first.
  const chain = useMemo(() => {
    const refused = refusalOfEra(road, from, to)
    const economic = striking.good || era === 'founding' || era === 'maastricht' ? [] : economicChain(road.outcome, from, Math.min(to, LAST_YEAR), standing)
    return [...(refused === null ? [] : [refused]), ...economic].slice(0, 3)
  }, [striking.good, era, road, from, to, standing])
  const foundingStanding = founding?.standing ?? null
  return (
    <section data-screen="recap" data-era={era} className="eu-screen">
      <Top
        year={`${from}–${to}`}
        kicker={ERAS[era].title}
        line={
          <span data-striking className={`eu-striking ${striking.good ? 'text-good' : 'text-bad'}`}>
            {striking.text}
          </span>
        }
      />
      <div className="in-plate eu-plate">
        <Verdict state={striking.good ? 'good' : 'bad'} word={striking.good ? 'Well built' : 'Strained'} />
        <SupportGauge value={support} />
        <SovereigntyGauge architecture={standing} founding={foundingStanding} />
        <BalassaGauge architecture={standing} founding={foundingStanding} />
      </div>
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
      <Primary onClick={onContinue}>{next === null ? 'See your Europe against history' : `Continue — ${next}`}</Primary>
    </section>
  )
}

// ---------------------------------------------------------------- final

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
    return () => cancelAnimationFrame(frame)
  }, [to, still])
  const shown = still ? to : counted
  return <span className="in-num text-2xl">{shown > 0 ? `+${shown}` : shown}</span>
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
  const mine = useMemo(() => roadVerdict(road) + (road.founding?.verdict ?? 0), [road])
  const better = mine < history.score
  const early = useMemo(
    () => (road.founding === null ? null : foundingRecap(road.founding.outcome, history.founding ?? road.founding.outcome, road.founding.standing)),
    [road.founding, history.founding],
  )
  const lessons = useMemo(() => {
    // The founding era gives its trade lesson and the most telling of its money lessons.
    const out: Array<{ id: string; name: string; line: string }> =
      early === null || road.founding === null ? [] : [early.theory, ...foundingLessons(road.founding.outcome).slice(0, 1)]
    const named = new Set<LessonId>()
    for (const era of ['maastricht', 'euro', 'future'] as const) {
      const theory = theoryOfEra(era, road.outcome, standing, named)
      if (theory === null || out.some((l) => l.id === theory.id)) continue
      // The trinity is named once: the founding era's realignments or attacks already did.
      if (theory.id === 'triangle' && out.some((l) => l.id === 'realignments' || l.id === 'quartet')) continue
      out.push(theory)
      named.add(theory.id as LessonId)
    }
    return out
  }, [road, standing, early])
  const euro = standing.nationalCurrency === 0
  const gap = Math.round(history.score - mine)
  // Worse than history: why, in three links at most (part 5).
  const why = useMemo(() => {
    if (better) return []
    const refused = refusalOfEra(road, start, LAST_YEAR)
    return [...(refused === null ? [] : [refused]), ...economicChain(road.outcome, 1999, LAST_YEAR, standing)].slice(0, 3)
  }, [better, road, start, standing])
  // The choices that moved the score most, each against history's at the same stop (QUESTIONS #53).
  const movers = useMemo(() => weightiestChoices(run), [run])
  const [first, ...rest] = euro ? chapters : []
  return (
    <section data-screen="final" data-final-recap className="eu-screen">
      <Top
        year={`${start}–2024`}
        kicker="Your Europe against history"
        line={
          <span data-final-verdict className={`eu-striking ${better ? 'text-good' : 'text-bad'}`}>
            {road.outcome.broken ? 'The euro did not survive your Europe.' : better ? 'Better than the Europe that was built.' : 'Worse than the Europe that was built.'}
          </span>
        }
      />
      <section className="in-plate in-plate--screws eu-plate" aria-label="Against history">
        <p data-final-score data-gap={gap} className="flex items-end gap-2 text-sm text-ink">
          <span className="in-label">Against history</span> <CountUp to={gap} /> <span className="text-ink-soft">points</span>
        </p>
        <ul data-eras className="eu-list">
          {road.founding !== null && history.founding !== null && (
            <li data-era={1950}>
              <span className="text-ink-soft">1950–1990</span>
              <span className="text-ink">
                {sameGain(integrationGain(road.founding.outcome, 1990), integrationGain(history.founding, 1990)) ? (
                  <>
                    Market +{integrationGain(road.founding.outcome, 1990).toFixed(0)} % <span className="text-ink-soft">· same market as history</span>
                  </>
                ) : (
                  <>
                    Market +{integrationGain(road.founding.outcome, 1990).toFixed(0)} % <span className="text-ink-soft">· history +{integrationGain(history.founding, 1990).toFixed(0)} %</span>
                  </>
                )}
              </span>
            </li>
          )}
          {(['euro', 'future'] as const).map((era) => {
            const { from, to } = ERAS[era]
            const worst = worstOf(road.outcome, from, to)
            const record = peakOf(history.outcome, worst.member, from, to)
            return (
              <li key={era} data-era={from}>
                <span className="text-ink-soft">
                  {from}–{to}
                </span>
                <span className="text-ink">
                  {memberName(worst.member)} {worst.value.toFixed(0)} % <span className="text-ink-soft">· history {record.toFixed(0)} %</span>
                </span>
              </li>
            )
          })}
          {road.final.left.length > 0 && (
            <li data-left className="text-bad">
              Voted to leave: {road.final.left.map(polityName).join(', ')}.
            </li>
          )}
        </ul>
        {movers.length > 0 && (
          <div data-movers className="text-sm">
            <p className="text-ink-soft">What moved it most, each against history’s choice:</p>
            <ul className="eu-list mt-1">
              {movers.map((m) => (
                <li key={m.stop.id} data-mover={m.stop.id}>
                  <span className="text-ink">
                    {m.stop.year} · {m.cards.map((c) => c.label).join(', ')}
                  </span>
                  <span className={`in-num ${m.points > 0 ? 'text-good' : 'text-bad'}`}>
                    {m.points > 0 ? '+' : '−'}
                    {Math.round(Math.abs(m.points))}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
      {why.length > 0 && (
        <ol data-why className="in-plate eu-plate eu-chain">
          {why.map((link) => (
            <li key={link.text} data-cause={link.theory}>
              {link.text} <b>({link.theory})</b>
            </li>
          ))}
        </ol>
      )}
      <div className="in-plate eu-plate">
        <SupportGauge value={unionSupport(road.final.support)} />
        <BalassaGauge architecture={standing} />
        <p data-rodrik={rodrik(standing).corner} className="eu-note">
          <span className="font-semibold text-ink">Pick two of three.</span> {rodrikLine(rodrik(standing))}
        </p>
      </div>
      {lessons.length > 0 && (
        <div data-lessons className="in-plate eu-plate">
          <Lesson lesson={lessons[0]} />
          {lessons.length > 1 && (
            // The rest folds, and says how many it holds (CLAUDE.md: a folded panel shows its state).
            <details data-more-lessons className="text-sm text-ink-soft">
              <summary className="cursor-pointer">{lessons.length - 1 === 1 ? 'One more theory you lived' : `${lessons.length - 1} more theories you lived`}</summary>
              <div className="mt-2 space-y-2">
                {lessons.slice(1).map((lesson) => (
                  <Lesson key={lesson.id} lesson={lesson} />
                ))}
              </div>
            </details>
          )}
        </div>
      )}
      {first !== undefined && <Primary onClick={() => onChair(first, standing)}>Take the ECB chair — {first.years}</Primary>}
      <div className="flex flex-wrap justify-center gap-x-5 gap-y-2">
        {rest.map((chapter) => (
          <button key={chapter.id} type="button" data-play-chapter={chapter.id} onClick={() => onChair(chapter, standing)} className="eu-link">
            Or {chapter.years}
          </button>
        ))}
        <Link to="/campaign/sandbox" data-open-sandbox className="eu-link">
          The sandbox
        </Link>
        <button type="button" data-restart onClick={onRestart} className="eu-link">
          Build it again
        </button>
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

  const { run } = state
  const view = useMemo(
    () => (state.phase === 'moment' || state.phase === 'cards' ? nextStop(run) : null),
    [state.phase, run],
  )
  const segment = useMemo(() => (state.phase === 'run' || state.phase === 'recap' ? segmentOf(run) : null), [state.phase, run])
  const segmentRoad = useMemo(() => (segment === null ? null : playEurope(run, segment.to)), [segment, run])
  const lastStop = EUROPE_STOPS.find((s) => s.id === run.decisions.at(-1)?.stop)
  const chapters = CHAPTERS.filter((chapter) => chapter.scenario !== null)

  const restart = (): void => move({ phase: 'arrival', run: { seed: `${run.seed}+`, decisions: [] }, selected: [], recapped: [] })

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
          <MomentScreen view={view} seed={run.seed} onNext={() => move({ ...state, phase: 'cards', selected: [] })} />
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
            onPropose={() => {
              const next = decisionWith(run, { stop: view.stop.id, cards: state.selected })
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
          <RunScreen key={`${segment.from}-${segment.to}`} road={segmentRoad} run={run} from={segment.from} to={segment.to} onDone={afterYears} />
        )
      break
    case 'recap': {
      const era = segment === null ? null : eraToRecap(state, segment.to)
      screen =
        era === null || segment === null ? null : (
          <RecapScreen
            era={era}
            run={run}
            next={segment.next?.stop.year ?? null}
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
