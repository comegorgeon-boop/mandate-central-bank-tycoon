import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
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
  type LessonId,
  type OnRefusal,
  type ReformCard,
  type StopView,
  economicChain,
  refusalLink,
  foundingLessons,
} from '../../../simulation/index.ts'
import { BalassaGauge, Primary, SovereigntyGauge, SupportGauge, Top, supportWord } from './pieces.tsx'
import {
  PolityName,
  historyOn,
  memberName,
  peakOf,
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
} from './europeView.ts'
import { loadEurope, saveEurope, type EuropePhase, type EuropeState } from './europeStorage.ts'
import { prefersReducedMotion } from '../../settings/settings.ts'

/**
 * Build Europe, from Maastricht to 2024 (docs/CAMPAGNE-EUROPE.md, part 3).
 * A stop is at most four screens — the moment, the reforms, the
 * ratification (big treaties only), the immediate effect — then the years
 * run to the next stop, with a recap at the end of each era.
 */

const DIFFICULTY_CARDS: readonly { readonly id: Difficulty; readonly name: string; readonly line: string }[] = [
  { id: 'easy', name: 'Easy', line: 'An adviser tells you what to sign. Follow them and your Europe beats history.' },
  { id: 'medium', name: 'Medium', line: 'You see what each reform will cause, and its real chances.' },
  { id: 'hard', name: 'Hard', line: 'You have the debate and the polls, like the governments.' },
]

function DifficultyScreen({ initial, onDone }: { readonly initial: Difficulty; readonly onDone: (d: Difficulty) => void }) {
  const [value, setValue] = useState<Difficulty>(initial)
  return (
    <section data-screen="difficulty">
      <Top year="Build Europe" line="How much help do you want?" />
      <div className="grid gap-3">
        {DIFFICULTY_CARDS.map((card) => (
          <button
            key={card.id}
            type="button"
            data-story-difficulty={card.id}
            aria-pressed={value === card.id}
            onClick={() => setValue(card.id)}
            className={`rounded-lg border-2 px-4 py-4 text-left ${value === card.id ? 'border-edge-accent bg-inset' : 'border-edge-room'}`}
          >
            <span className="block text-xl font-semibold text-onwood">{card.name}</span>
            <span className="mt-1 block text-sm text-onwood-soft">{card.line}</span>
          </button>
        ))}
      </div>
      <Primary onClick={() => onDone(value)}>Continue</Primary>
    </section>
  )
}

const STEPS: readonly { readonly icon: string; readonly line: string }[] = [
  { icon: 'M4 20h16M6 16l9-9 3 3-9 9H6v-3z', line: 'You propose reforms.' },
  { icon: 'M5 12l4 4L19 6', line: 'The countries ratify them — or not.' },
  { icon: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', line: 'Time moves on, crises come, and you compare with history.' },
]

function ArrivalScreen({ onStart, otherModes }: { readonly onStart: (start: 1950 | 1991) => void; readonly otherModes: ReactNode | null }) {
  return (
    <section data-screen="arrival">
      <Top year="1950" kicker="Build Europe" line={null} />
      <div className="space-y-1 text-base text-onwood">
        <p>Five years after the war, Europe is ruined and divided.</p>
        <p>You propose what it becomes.</p>
        <p>Your Europe then lives to 2024 — crises included.</p>
      </div>
      <p data-mission className="mt-6 rounded-lg border-2 border-edge-accent px-4 py-3 text-lg font-semibold text-onwood">
        Your goal: build the best Europe you can. Not necessarily history’s.
      </p>
      <ol className="mt-6 space-y-3">
        {STEPS.map((step, index) => (
          <li key={step.line} data-step={index + 1} className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-inset">
              <svg viewBox="0 0 24 24" className="h-6 w-6 text-accent-onwood" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden>
                <path d={step.icon} strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span className="text-base text-onwood">{step.line}</span>
          </li>
        ))}
      </ol>
      <Primary onClick={() => onStart(1950)}>Start in 1950</Primary>
      <p className="mt-4 text-center text-sm">
        <button type="button" data-start-maastricht onClick={() => onStart(1991)} className="text-onwood-soft underline underline-offset-2">
          Or start at Maastricht, in 1991
        </button>
      </p>
      {/* Said once, as on the mandate's setup screen (QUESTIONS #54). */}
      <p data-honesty className="mt-4 text-center text-sm text-onwood-soft">
        The game enlarges your choices’ effects so you can feel them; their direction is real.
      </p>
      {otherModes}
    </section>
  )
}

/** The per-country detail, behind a gesture (part 4). */
function ByCountry({ support }: { readonly support: Readonly<Partial<Record<string, number>>> }) {
  const rows = POLITIES.filter((p) => support[p.id] !== undefined).sort((a, b) => (support[a.id] ?? 0) - (support[b.id] ?? 0))
  return (
    <details data-by-country className="mt-2 text-sm text-onwood-soft">
      <summary className="cursor-pointer">By country · lowest {polityName(rows[0]?.id ?? 'uk')}</summary>
      <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1">
        {rows.map((p) => (
          <li key={p.id} data-country={p.id} className="flex justify-between">
            <span className="truncate">{rowName(PolityName(p.id))}</span>
            <span className="tabular-nums text-onwood">{Math.round(support[p.id] ?? 0)}</span>
          </li>
        ))}
      </ul>
    </details>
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
  const rows = useMemo(() => {
    if (!stop.crisis || stop.year < 1999) return []
    const to = Math.min(stop.year + 3, LAST_YEAR)
    const yours = runHistory(view.road.choices, HISTORICAL_SHOCKS, to)
    return shockRows(yours, historyOn(seed).outcome, stop.year, to)
  }, [stop, view.road, seed])
  const top = Math.max(1, ...rows.flatMap((row) => [row.yours, row.record]))
  return (
    <section data-screen="moment" data-stop={stop.id}>
      <Top year={String(stop.year)} kicker={stop.title} line={momentOf(view)} />
      {rows.length > 0 && (
        <>
          <p className="text-sm text-onwood-soft">The worst unemployment ahead, if you add nothing:</p>
          <ul data-shock className="mt-3 space-y-3">
            {rows.map((row) => (
              <li key={row.member} data-shock-member={row.member}>
                <p className="text-sm font-semibold text-onwood">{memberName(row.member)}</p>
                <div className="grid grid-cols-[5.5rem_1fr_2.5rem] items-center gap-2 text-xs">
                  <span className="text-onwood">Your Europe</span>
                  <span className="block h-3 rounded-sm bg-accent" style={{ width: `${(row.yours / top) * 100}%` }} />
                  <span className="tabular-nums text-onwood">{row.yours.toFixed(0)} %</span>
                  <span className="text-onwood-soft">History</span>
                  <span className="block h-3 rounded-sm bg-onwood-soft" style={{ width: `${(row.record / top) * 100}%` }} />
                  <span className="tabular-nums text-onwood-soft">{row.record.toFixed(0)} %</span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      <SupportGauge value={unionSupport(view.state.support)} />
      <SovereigntyGauge architecture={view.standing} founding={view.founding} />
      <Primary onClick={onNext}>Choose the response</Primary>
      {PROLOGUE[stop.id] !== undefined && (
        <p className="mt-3 text-center text-sm">
          <Link to={`/campaign/prologue/${PROLOGUE[stop.id]!.chapter}`} data-play-prologue={PROLOGUE[stop.id]!.chapter} className="text-onwood-soft underline underline-offset-2">
            {PROLOGUE[stop.id]!.line}
          </Link>
        </p>
      )}
      <p data-record className="mt-4 text-sm text-onwood-soft">
        {stop.record}
      </p>
    </section>
  )
}

// ---------------------------------------------------------------- 2. the reforms

function ReformCardButton({
  card,
  chosen,
  exclusive,
  advised,
  projection,
  onToggle,
}: {
  readonly card: ReformCard
  readonly chosen: boolean
  /** One of a group that excludes each other: a round mark (◉/○), not a box. */
  readonly exclusive: boolean
  readonly advised: boolean
  readonly projection: string | null
  readonly onToggle: () => void
}) {
  return (
    <button
      type="button"
      data-option={card.id}
      data-exclusive={exclusive || undefined}
      aria-pressed={chosen}
      onClick={onToggle}
      className={`w-full rounded-lg border-2 px-4 py-3 text-left ${chosen ? 'border-edge-accent bg-inset' : 'border-edge-room'}`}
    >
      <span className="flex flex-wrap items-center gap-2">
        <span aria-hidden className="text-lg text-accent-onwood">
          {exclusive ? (chosen ? '◉' : '○') : chosen ? '☑' : '☐'}
        </span>
        <span className="text-lg font-semibold text-onwood">{card.label}</span>
        {card.history === true && (
          <span data-history-mark className="rounded-full border border-edge-room px-2 text-2xs uppercase tracking-wide text-onwood-soft">
            What history chose
          </span>
        )}
        {advised && (
          <span data-advised className="rounded-full bg-accent px-2 text-2xs font-semibold uppercase tracking-wide text-on-accent">
            Adviser’s pick
          </span>
        )}
      </span>
      <span className="mt-1 block text-sm text-good-onwood">+ {card.brings}</span>
      <span className="block text-sm text-bad-onwood">− {card.costs}</span>
      {projection !== null && (
        <span data-projection className="mt-1 block text-xs text-onwood-soft">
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
  // Cards of one group exclude each other: they wear round marks, and the line says so.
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

  const supportAfter = useMemo(() => {
    const after: Record<string, number> = { ...view.state.support } as Record<string, number>
    for (const o of preview.odds) after[o.polity] = o.supportAfter
    return unionSupport(after)
  }, [view.state.support, preview.odds])

  const proposesNothing = selected.length === 0 || selected.every((id) => id === 'nothing')
  const moves = preview.odds.length > 0
  const label = selected.length === 0 ? 'Choose at least one card' : proposesNothing ? 'Propose nothing' : !moves ? 'Confirm' : preview.treaty ? 'Propose the treaty' : 'Propose the law'
  const advisedNames = cardsOf(stop)
    .filter((card) => advised.includes(card.id))
    .map((card) => (POLITIES.some((p) => card.label.startsWith(p.name)) ? card.label : card.label.charAt(0).toLowerCase() + card.label.slice(1)))
  const polls = Math.max(0, Math.min(1, preview.passes + hashGaussian(0, 0.15, run.seed, stop.id, selected.join('+'))))
  return (
    <section data-screen="cards" data-choice={stop.id}>
      <Top year={String(stop.year)} kicker={stop.title} line={exclusive.size > 0 ? 'Sign one or more. Round marks: only one of them.' : 'Sign one or more. Each reform costs support.'} />
      <SupportGauge value={supportAfter} />
      <ByCountry support={view.state.support} />
      <SovereigntyGauge architecture={preview.to} founding={preview.foundingTo ?? view.founding} />
      {difficulty === 'easy' && (
        <p data-adviser-line className="mt-4 text-sm text-onwood">
          The adviser: <span className="font-semibold">{advisedNames.length === 0 ? 'propose nothing.' : `sign ${advisedNames.length > 1 ? `${advisedNames.slice(0, -1).join(', ')} and ${advisedNames.at(-1)}` : advisedNames[0]}.`}</span>
        </p>
      )}
      {moves && difficulty === 'medium' && (
        <p data-odds className="mt-4 text-sm text-onwood">
          This package passes: <span className="font-semibold">{Math.round(preview.passes * 100)} %</span>
        </p>
      )}
      {moves && difficulty === 'hard' && (
        <p data-polls className="mt-4 text-sm text-onwood">
          The polls say: <span className="font-semibold">about {Math.round(polls * 20) * 5} %</span>
        </p>
      )}
      <div className="mt-4 space-y-3">
        {cards.map((card) => (
          <ReformCardButton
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
        <ul className="mt-5 space-y-2">
          {debate.map((line) => (
            <li key={line.adviser} data-adviser={line.adviser} className="border-l-2 border-edge-room pl-3 text-sm text-onwood">
              <span className="font-semibold">{line.label}:</span> {line.line}
            </li>
          ))}
        </ul>
      )}
      <Primary onClick={onPropose} disabled={selected.length === 0}>
        {label}
      </Primary>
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
  return (
    <section data-screen="vote" data-passed={passed}>
      <Top year={String(stop.year)} kicker={step.result.treaty ? 'The ratification' : 'The Council votes'} line={why} />
      <ul data-votes className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
        {step.result.votes.map((v) => (
          <li key={v.polity} data-vote={v.polity} data-yes={v.yes} className="flex justify-between border-t border-edge-room py-1">
            <span className="truncate text-onwood">{rowName(PolityName(v.polity))}</span>
            <span className={v.yes ? 'text-good-onwood' : 'font-semibold text-bad-onwood'}>
              {v.yes ? 'Yes' : 'No'} <span className="text-2xs text-onwood-soft">{METHOD[v.method]}</span>
            </span>
          </li>
        ))}
      </ul>
      {choosing && (
        <div className="mt-5 space-y-3">
          {remedies(step).map((id) => (
            <button
              key={id}
              type="button"
              data-option={id}
              data-remedy={id}
              aria-pressed={remedy === id}
              onClick={() => setRemedy(id)}
              className={`w-full rounded-lg border-2 px-4 py-3 text-left ${remedy === id ? 'border-edge-accent bg-inset' : 'border-edge-room'}`}
            >
              <span className="block text-lg font-semibold text-onwood">{REMEDY[id].label}</span>
              <span className="block text-sm text-onwood-soft">{REMEDY[id].line}</span>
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
    <section data-screen="effect">
      <Top
        year={String(stop.year)}
        kicker="What changes now"
        line={
          <span data-effect-line>
            {delta === 0 ? 'Support holds.' : delta < 0 ? `Support falls by ${-delta}.` : `Support rises by ${delta}.`}
          </span>
        }
      />
      <ul data-effects className="space-y-2 text-base text-onwood">
        {gains.map((gain) => (
          <li key={gain.id} data-gain={gain.id}>
            <span className="font-semibold">{gain.when}.</span> <span className="text-good-onwood">+ {gain.brings}</span>
          </li>
        ))}
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <SupportGauge value={after} />
      <SovereigntyGauge architecture={standing} founding={founding} />
      <BalassaGauge architecture={standing} founding={founding} />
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

function RunScreen({
  road,
  from,
  to,
  onDone,
}: {
  readonly road: EuropeResult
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

  const economy = road.outcome.years.find((y) => y.year === year)
  // Before the euro, the founding economy: unemployment and inflation, member by member.
  const early = economy === undefined && road.founding !== null ? road.founding.outcome.years.find((y) => y.year === year) : undefined
  const support = (year < 1991 && road.founding !== null ? road.founding.support : road.support).find((s) => s.year === year + 1)?.support ?? {}
  const event = EUROPE_STOPS.filter((s) => s.year <= year && s.year > from).at(-1)
  return (
    <section data-screen="run" data-run-year={year}>
      <Top year={String(year)} kicker="Time moves on" line={event !== undefined ? `${event.title}. ${event.moment}` : 'Your Europe, as you built it.'} />
      {early !== undefined ? (
        <>
          <div className="flex justify-end gap-4 text-2xs text-onwood-soft">
            <span className="flex items-center gap-1">
              <span className="inline-block h-2 w-3 rounded-sm bg-accent" /> Unemployment
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block h-1 w-3 rounded-sm bg-bad-onwood" /> Inflation
            </span>
          </div>
          <ul data-run-members className="mt-2 space-y-2">
            {early.members
              .filter((m) => m.member)
              .map((m) => (
                <li key={m.id} data-run-member={m.id} className="grid grid-cols-[7rem_1fr] items-center gap-2">
                  <span className="truncate text-sm text-onwood">{rowName(foundingName(m.id))}</span>
                  <span className="block">
                    <span className="block h-3 rounded-sm bg-accent transition-[width] duration-500" style={{ width: `${Math.min(100, (m.unemployment / 25) * 100)}%` }} />
                    <span className="mt-0.5 block h-1 rounded-sm bg-bad-onwood transition-[width] duration-500" style={{ width: `${Math.min(100, (Math.max(0, m.inflation) / 25) * 100)}%` }} />
                  </span>
                </li>
              ))}
          </ul>
        </>
      ) : economy === undefined ? (
        <>
          <p className="text-2xs text-onwood-soft">Support of each people</p>
          <ul data-run-members className="mt-2 space-y-2">
            {POLITIES.filter((p) => support[p.id] !== undefined).map((p) => (
              <li key={p.id} data-run-member={p.id} className="grid grid-cols-[7rem_1fr] items-center gap-2">
                <span className="truncate text-sm text-onwood">{rowName(PolityName(p.id))}</span>
                <span className="block h-3 rounded-sm bg-accent transition-[width] duration-500" style={{ width: `${support[p.id] ?? 0}%` }} />
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <div className="flex justify-end gap-4 text-2xs text-onwood-soft">
            <span className="flex items-center gap-1">
              <span className="inline-block h-2 w-3 rounded-sm bg-accent" /> Unemployment
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block h-1 w-3 rounded-sm bg-bad-onwood" /> Cost of borrowing
            </span>
          </div>
          <ul data-run-members className="mt-2 space-y-2">
            {HISTORY_MEMBERS.map((profile) => {
              const m = economy.members.find((candidate) => candidate.id === profile.id && candidate.inArea)
              if (m === undefined) return null
              return (
                <li key={profile.id} data-run-member={profile.id} className="grid grid-cols-[7rem_1fr] items-center gap-2">
                  <span className="truncate text-sm text-onwood">{rowName(profile.name)}</span>
                  <span className="block">
                    <span className="block h-3 rounded-sm bg-accent transition-[width] duration-500" style={{ width: `${Math.min(100, (m.unemployment / 30) * 100)}%` }} />
                    <span className="mt-0.5 block h-1 rounded-sm bg-bad-onwood transition-[width] duration-500" style={{ width: `${Math.min(100, (Math.max(0, m.spread) / 1000) * 100)}%` }} />
                  </span>
                </li>
              )
            })}
          </ul>
        </>
      )}
      <button type="button" data-skip onClick={() => done.current()} className="mt-8 w-full rounded-lg border border-edge-room px-4 py-2 text-sm text-onwood-soft">
        Skip
      </button>
    </section>
  )
}

/**
 * A country's name in a bar row, short enough for a phone's 7rem column:
 * "Belgium and th…" and "The United Kin…" were cut in the captures.
 */
function rowName(name: string): string {
  const short: Readonly<Record<string, string>> = {
    'the united kingdom': 'Britain',
    'the netherlands': 'Netherlands',
    'belgium and the rest': 'Belgium & co.',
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
    <section data-screen="recap" data-era={era}>
      <Top
        year={`${from}–${to}`}
        kicker={ERAS[era].title}
        line={
          <span data-striking className={`font-semibold ${striking.good ? 'text-good-onwood' : 'text-bad-onwood'}`}>
            {striking.text}
          </span>
        }
      />
      <SupportGauge value={support} />
      <SovereigntyGauge architecture={standing} founding={foundingStanding} />
      <BalassaGauge architecture={standing} founding={foundingStanding} />
      {chain.length > 0 ? (
        <ol data-why className="mt-5 space-y-1 border-l-2 border-edge-accent pl-3 text-sm text-onwood">
          {chain.map((link) => (
            <li key={link.text} data-cause={link.theory}>
              {link.text} <span className="font-semibold">({link.theory})</span>
            </li>
          ))}
        </ol>
      ) : (
        theory !== null && (
          <p data-theory className="mt-5 border-l-2 border-edge-accent pl-3 text-sm text-onwood">
            <span className="font-semibold">{theory.name}.</span> {theory.line}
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
    <p data-lesson={lesson.id} className="border-l-2 border-edge-room pl-3 text-sm text-onwood">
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
  return <span className="font-semibold tabular-nums">{shown > 0 ? `+${shown}` : shown}</span>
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
    <section data-screen="final" data-final-recap>
      <Top
        year={`${start}–2024`}
        kicker="Your Europe against history"
        line={
          <span data-final-verdict className={`font-semibold ${better ? 'text-good-onwood' : 'text-bad-onwood'}`}>
            {road.outcome.broken ? 'The euro did not survive your Europe.' : better ? 'Better than the Europe that was built.' : 'Worse than the Europe that was built.'}
          </span>
        }
      />
      <ul data-eras className="space-y-1 text-sm">
        {road.founding !== null && history.founding !== null && (
          <li data-era={1950} className="flex justify-between border-t border-edge-room py-1">
            <span className="text-onwood-soft">1950–1990</span>
            <span className="text-onwood">
              {sameGain(integrationGain(road.founding.outcome, 1990), integrationGain(history.founding, 1990)) ? (
                <>
                  Market +{integrationGain(road.founding.outcome, 1990).toFixed(0)} % <span className="text-onwood-soft">· same market as history</span>
                </>
              ) : (
                <>
                  Market +{integrationGain(road.founding.outcome, 1990).toFixed(0)} % <span className="text-onwood-soft">· history +{integrationGain(history.founding, 1990).toFixed(0)} %</span>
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
            <li key={era} data-era={from} className="flex justify-between border-t border-edge-room py-1">
              <span className="text-onwood-soft">
                {from}–{to}
              </span>
              <span className="text-onwood">
                {memberName(worst.member)} {worst.value.toFixed(0)} % <span className="text-onwood-soft">· history {record.toFixed(0)} %</span>
              </span>
            </li>
          )
        })}
        {road.final.left.length > 0 && (
          <li data-left className="border-t border-edge-room py-1 text-bad-onwood">
            Voted to leave: {road.final.left.map(polityName).join(', ')}.
          </li>
        )}
      </ul>
      {why.length > 0 && (
        <ol data-why className="mt-4 space-y-1 border-l-2 border-edge-accent pl-3 text-sm text-onwood">
          {why.map((link) => (
            <li key={link.text} data-cause={link.theory}>
              {link.text} <span className="font-semibold">({link.theory})</span>
            </li>
          ))}
        </ol>
      )}
      <p data-final-score data-gap={gap} className="mt-4 text-sm text-onwood">
        Against history: <CountUp to={gap} /> <span className="text-onwood-soft">points</span>
      </p>
      {movers.length > 0 && (
        <div data-movers className="mt-2 text-sm">
          <p className="text-onwood-soft">What moved it most, each against history’s choice:</p>
          <ul className="mt-1 space-y-1">
            {movers.map((m) => (
              <li key={m.stop.id} data-mover={m.stop.id} className="flex justify-between gap-3 border-t border-edge-room py-1">
                <span className="text-onwood">
                  {m.stop.year} · {m.cards.map((c) => c.label).join(', ')}
                </span>
                <span className={`tabular-nums font-semibold ${m.points > 0 ? 'text-good-onwood' : 'text-bad-onwood'}`}>
                  {m.points > 0 ? '+' : '−'}
                  {Math.round(Math.abs(m.points))}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <SupportGauge value={unionSupport(road.final.support)} />
      <BalassaGauge architecture={standing} />
      <p data-rodrik={rodrik(standing).corner} className="mt-3 text-sm text-onwood-soft">
        <span className="font-semibold text-onwood">Pick two of three.</span> {rodrikLine(rodrik(standing))}
      </p>
      {lessons.length > 0 && (
        <div data-lessons className="mt-5">
          <Lesson lesson={lessons[0]} />
          {lessons.length > 1 && (
            // The rest folds, and says how many it holds (CLAUDE.md: a folded panel shows its state).
            <details data-more-lessons className="mt-2 text-sm text-onwood-soft">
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
      <div className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm">
        {rest.map((chapter) => (
          <button key={chapter.id} type="button" data-play-chapter={chapter.id} onClick={() => onChair(chapter, standing)} className="text-accent-onwood underline underline-offset-2">
            Or {chapter.years}
          </button>
        ))}
        <Link to="/campaign/sandbox" data-open-sandbox className="text-accent-onwood underline underline-offset-2">
          The sandbox
        </Link>
        <button type="button" data-restart onClick={onRestart} className="text-onwood-soft underline underline-offset-2">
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
          <RunScreen key={`${segment.from}-${segment.to}`} road={segmentRoad} from={segment.from} to={segment.to} onDone={afterYears} />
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
    <div ref={root} data-story-phase={state.phase === 'moment' && view === null ? 'final' : state.phase} className="scroll-mt-4">
      {screen}
    </div>
  )
}
