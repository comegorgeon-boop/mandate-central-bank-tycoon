import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  CHAPTERS,
  HISTORY_MEMBERS,
  LADDER,
  LAST_YEAR,
  TREATY_TABLES,
  ladderPosition,
  rodrik,
  rodrikLine,
  rungOf,
  treatyDebate,
  NO_ARCHITECTURE,
  type Architecture,
  type Chapter,
  type Difficulty,
  type HistoryOutcome,
} from '../../../simulation/index.ts'
import {
  FOUNDING,
  HISTORY,
  HISTORY_SCORE,
  STOPS,
  advice,
  allLessons,
  architectureOf,
  betterThanRecord,
  brokenBy,
  currentChoice,
  foundingArchitecture,
  historyOption,
  nameOf,
  outcomeOf,
  peakOf,
  projectionLine,
  recapWorthy,
  scoreOf,
  segmentAfter,
  shockRows,
  sovereigntyShare,
  strikingLine,
  theoryOf,
  withPick,
  worstOf,
  type Segment,
  type StoryOption,
  type StoryPicks,
} from './script.ts'
import { loadStory, saveStory, type StoryPhase, type StoryState } from './storyStorage.ts'

/**
 * The euro campaign, screen by screen (docs/STORYBOARD-EURO.md).
 *
 * Four rules on every screen: one thing; the year, what is happening and one
 * primary button at the top; history as a landmark, never an order; theory
 * after the experience, never before the choice.
 */

const DIFFICULTY_CARDS: readonly { readonly id: Difficulty; readonly name: string; readonly line: string }[] = [
  { id: 'easy', name: 'Easy', line: 'An adviser tells you what to sign. Follow them and the union holds.' },
  { id: 'medium', name: 'Medium', line: 'You see what each choice will cause.' },
  { id: 'hard', name: 'Hard', line: 'You only have the debate, like the governments.' },
]

function Top({ year, kicker, line }: { readonly year: string; readonly kicker?: string; readonly line: ReactNode | null }) {
  return (
    <header className="mb-6">
      {kicker !== undefined && (
        <p data-kicker className="text-xs font-semibold uppercase tracking-[0.14em] text-onwood-soft">
          {kicker}
        </p>
      )}
      <h1 data-story-year className="font-display text-5xl font-bold leading-none text-onwood">
        {year}
      </h1>
      {line !== null && (
        <p data-story-line className="mt-3 text-lg text-onwood">
          {line}
        </p>
      )}
    </header>
  )
}

function Primary({
  children,
  onClick,
  disabled = false,
}: {
  readonly children: ReactNode
  readonly onClick: () => void
  readonly disabled?: boolean
}) {
  return (
    <button
      type="button"
      data-primary
      onClick={onClick}
      disabled={disabled}
      className="mt-6 w-full rounded-lg bg-accent px-4 py-3 text-lg font-semibold text-on-accent disabled:cursor-not-allowed disabled:bg-inset disabled:text-onwood-soft"
    >
      {children}
    </button>
  )
}

function Gauge({ label, share, word }: { readonly label: string; readonly share: number; readonly word: string }) {
  return (
    <figure data-gauge={label} className="mt-4" aria-label={`${label}: ${word}`}>
      <figcaption className="flex justify-between text-xs text-onwood-soft">
        <span>{label}</span>
        <span className="font-semibold text-onwood">{word}</span>
      </figcaption>
      <div className="mt-1 h-2 rounded-full bg-inset">
        <div
          className="h-2 rounded-full bg-accent transition-[width] duration-500"
          style={{ width: `${Math.max(2, Math.min(100, share * 100))}%` }}
        />
      </div>
    </figure>
  )
}

function sovereigntyWord(share: number): string {
  if (share < 0.08) return 'Little'
  if (share < 0.2) return 'Some'
  if (share < 0.35) return 'A lot'
  return 'Most'
}

function SovereigntyGauge({ architecture }: { readonly architecture: Architecture }) {
  const share = sovereigntyShare(architecture)
  return <Gauge label="Sovereignty given up" share={share} word={sovereigntyWord(share)} />
}

function BalassaGauge({ architecture }: { readonly architecture: Architecture }) {
  return (
    <Gauge
      label="Balassa’s ladder"
      share={(ladderPosition(architecture) + 1) / LADDER.length}
      word={rungOf(architecture)}
    />
  )
}

// ---------------------------------------------------------------- screen 0

function DifficultyScreen({ initial, onDone }: { readonly initial: Difficulty; readonly onDone: (d: Difficulty) => void }) {
  const [value, setValue] = useState<Difficulty>(initial)
  return (
    <section data-screen="difficulty">
      <Top year="Build the euro" line="How much help do you want at the table?" />
      <div className="grid gap-3">
        {DIFFICULTY_CARDS.map((card) => (
          <button
            key={card.id}
            type="button"
            data-story-difficulty={card.id}
            aria-pressed={value === card.id}
            onClick={() => setValue(card.id)}
            className={`rounded-lg border-2 px-4 py-4 text-left ${
              value === card.id ? 'border-edge-accent bg-inset' : 'border-edge-room'
            }`}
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

// ---------------------------------------------------------------- screen 1

const STEPS: readonly { readonly icon: string; readonly line: string }[] = [
  { icon: 'M4 20h16M6 16l9-9 3 3-9 9H6v-3z', line: 'You choose the rules.' },
  { icon: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', line: 'Time moves on, and the crises come.' },
  { icon: 'M12 4v16M5 8h14M7 8l-3 6h6l-3-6zm10 0-3 6h6l-3-6z', line: 'You see if your euro holds, against history.' },
]

function ArrivalScreen({
  onSit,
  otherModes,
}: {
  readonly onSit: () => void
  readonly otherModes: ReactNode | null
}) {
  return (
    <section data-screen="arrival">
      <Top year="1991 — Maastricht" line={null} />
      <div className="space-y-1 text-base text-onwood">
        <p>Twelve European countries are about to give up their money for a common one.</p>
        <p>You write its rules.</p>
        <p>The euro area will live by them for thirty years — crises included.</p>
      </div>
      <p data-mission className="mt-6 rounded-lg border-2 border-edge-accent px-4 py-3 text-lg font-semibold text-onwood">
        Your goal: build the best euro area you can. Not necessarily history’s.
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
      <Primary onClick={onSit}>Take your seat at the table</Primary>
      <p className="mt-4 text-center text-sm">
        <Link
          to="/campaign/prologue/ems"
          data-play-prologue="ems"
          className="text-onwood-soft underline underline-offset-2"
        >
          Why a common currency? Live the 1992 crisis first
        </Link>
      </p>
      {otherModes}
    </section>
  )
}

// ---------------------------------------------------------- screens 2 to 5, 8

function OptionCard({
  option,
  chosen,
  advised,
  projection,
  onChoose,
}: {
  readonly option: StoryOption
  readonly chosen: boolean
  readonly advised: boolean
  readonly projection: string | null
  readonly onChoose: () => void
}) {
  return (
    <button
      type="button"
      data-option={option.id}
      aria-pressed={chosen}
      onClick={onChoose}
      className={`w-full rounded-lg border-2 px-4 py-3 text-left ${chosen ? 'border-edge-accent bg-inset' : 'border-edge-room'}`}
    >
      <span className="flex flex-wrap items-center gap-2">
        <span className="text-lg font-semibold text-onwood">{option.label}</span>
        {option.history === true && (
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
      <span className="mt-1 block text-sm text-good-onwood">+ {option.brings}</span>
      <span className="block text-sm text-bad-onwood">− {option.costs}</span>
      {projection !== null && (
        <span data-projection className="mt-1 block text-xs text-onwood-soft">
          {projection}
        </span>
      )}
    </button>
  )
}

function ChoiceScreen({
  picks,
  difficulty,
  onSign,
}: {
  readonly picks: StoryPicks
  readonly difficulty: Difficulty
  readonly onSign: (option: string) => void
}) {
  const choice = currentChoice(picks)
  const [chosen, setChosen] = useState<string | null>(null)
  const advised = useMemo(() => (difficulty === 'easy' ? advice(picks) : null), [difficulty, picks])
  const projections = useMemo(
    () =>
      difficulty === 'medium' && choice !== null
        ? Object.fromEntries(choice.options.map((option) => [option.id, projectionLine(picks, option)]))
        : null,
    [difficulty, picks, choice],
  )
  if (choice === null) return null
  const founding = picks.founding.length < FOUNDING.length
  const stop = founding ? null : STOPS[picks.stops.length]!
  const preview = chosen === null ? picks : withPick(picks, chosen)
  const architecture = founding ? foundingArchitecture(preview.founding) : architectureOf(preview)
  return (
    <section data-screen="choice" data-choice={choice.id}>
      <Top
        year={founding ? '1991' : String(stop!.year)}
        kicker={founding ? `Maastricht · choice ${picks.founding.length + 1} of ${FOUNDING.length}` : 'A decision'}
        line={
          <>
            <span className="font-semibold">{choice.name}.</span> {choice.what}
          </>
        }
      />
      <SovereigntyGauge architecture={architecture} />
      {advised !== null && (
        <p data-adviser-line className="mt-4 text-sm text-onwood">
          The adviser: <span className="font-semibold">“{advised.label}.”</span>
        </p>
      )}
      <div className="mt-4 space-y-3">
        {choice.options.map((option) => (
          <OptionCard
            key={option.id}
            option={option}
            chosen={chosen === option.id}
            advised={advised?.id === option.id}
            projection={projections?.[option.id] ?? null}
            onChoose={() => setChosen(option.id)}
          />
        ))}
      </div>
      <Primary onClick={() => chosen !== null && onSign(chosen)} disabled={chosen === null}>
        {chosen === null ? 'Choose an option' : 'Sign this choice'}
      </Primary>
    </section>
  )
}

// ---------------------------------------------------------------- screen 6

function TreatyScreen({ picks, onLaunch }: { readonly picks: StoryPicks; readonly onLaunch: () => void }) {
  const architecture = foundingArchitecture(picks.founding)
  const debate = useMemo(() => {
    const lines = treatyDebate(NO_ARCHITECTURE, architecture, {
      year: 1999,
      crisis: false,
      spread: { member: 'Italy', value: 0 },
      unemployment: { member: 'Spain', value: 15 },
    })
    const pro = lines.find((line) => line.side === 'for')
    const con = lines.find((line) => line.side === 'against' && line.adviser !== pro?.adviser)
    return [pro, con].filter((line) => line !== undefined)
  }, [architecture])
  return (
    <section data-screen="treaty">
      <Top year="1991" kicker="The Maastricht Treaty — your version" line="Signed. Here it is next to the one history signed." />
      <table data-treaty className="w-full text-left text-sm">
        <thead>
          <tr className="text-2xs uppercase tracking-wide text-onwood-faint">
            <th className="py-1 font-normal" />
            <th className="py-1 font-normal">Yours</th>
            <th className="py-1 font-normal">History</th>
          </tr>
        </thead>
        <tbody>
          {FOUNDING.map((choice, index) => {
            const mine = choice.options.find((option) => option.id === picks.founding[index])
            const record = historyOption(choice)
            return (
              <tr key={choice.id} data-treaty-row={choice.id} className="border-t border-edge-room">
                <th className="py-2 pr-2 font-normal text-onwood-soft">{choice.name}</th>
                <td className={`py-2 pr-2 font-semibold ${mine?.id === record.id ? 'text-onwood' : 'text-accent-onwood'}`}>
                  {mine?.label}
                </td>
                <td className="py-2 text-onwood-soft">{record.label}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <SovereigntyGauge architecture={architecture} />
      <ul className="mt-5 space-y-2">
        {debate.map((line) => (
          <li key={line.adviser} data-adviser={line.adviser} className="border-l-2 border-edge-room pl-3 text-sm text-onwood">
            <span className="font-semibold">{line.label}:</span> {line.line}
          </li>
        ))}
      </ul>
      <Primary onClick={onLaunch}>Launch the euro — 1999</Primary>
    </section>
  )
}

// ---------------------------------------------------------------- screen 7

const YEAR_MS = 650

function RunScreen({
  outcome,
  segment,
  onDone,
}: {
  readonly outcome: HistoryOutcome
  readonly segment: Segment
  readonly onDone: () => void
}) {
  const stopAt = brokenBy(outcome, segment.to) ?? segment.to
  const [year, setYear] = useState(segment.from)
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  }, [onDone])
  useEffect(() => {
    if (year >= stopAt) {
      const id = setTimeout(() => done.current(), YEAR_MS * 1.6)
      return () => clearTimeout(id)
    }
    const id = setTimeout(() => setYear((y) => y + 1), YEAR_MS)
    return () => clearTimeout(id)
  }, [year, stopAt])

  const at = outcome.years.find((y) => y.year === year)
  const members = (at?.members ?? []).filter((m) => m.inArea)
  const events = TREATY_TABLES.filter((table) => table.year <= year && table.year >= segment.from).slice(-1)
  const event = events[0]
  return (
    <section data-screen="run" data-run-year={year}>
      <Top
        year={String(year)}
        kicker="Time moves on"
        line={event !== undefined && event.year > segment.from ? `${event.title}. ${event.moment}` : 'Your rules, in force.'}
      />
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
          const m = members.find((candidate) => candidate.id === profile.id)
          if (m === undefined) return null
          return (
            <li key={profile.id} data-run-member={profile.id} className="grid grid-cols-[6rem_1fr] items-center gap-2">
              <span className="truncate text-sm text-onwood">{profile.name}</span>
              <span className="block">
                <span
                  className="block h-3 rounded-sm bg-accent transition-[width] duration-500"
                  style={{ width: `${Math.min(100, (m.unemployment / 30) * 100)}%` }}
                />
                <span
                  className="mt-0.5 block h-1 rounded-sm bg-bad-onwood transition-[width] duration-500"
                  style={{ width: `${Math.min(100, (Math.max(0, m.spread) / 1000) * 100)}%` }}
                />
              </span>
            </li>
          )
        })}
      </ul>
      <button
        type="button"
        data-skip
        onClick={() => done.current()}
        className="mt-8 w-full rounded-lg border border-edge-room px-4 py-2 text-sm text-onwood-soft"
      >
        Skip
      </button>
    </section>
  )
}

// ---------------------------------------------------------------- screen 8, the shock

function ShockScreen({ picks, onAnswer }: { readonly picks: StoryPicks; readonly onAnswer: () => void }) {
  const stop = STOPS[picks.stops.length]!
  const table = TREATY_TABLES[stop.table]!
  const rows = useMemo(() => shockRows(picks), [picks])
  const top = Math.max(1, ...rows.flatMap((row) => [row.yours, row.record]))
  return (
    <section data-screen="shock">
      <Top year={String(stop.year)} kicker={table.title} line={table.moment} />
      <p className="text-sm text-onwood-soft">The worst unemployment ahead, if you add nothing:</p>
      <ul data-shock className="mt-3 space-y-3">
        {rows.map((row) => (
          <li key={row.member} data-shock-member={row.member}>
            <p className="text-sm font-semibold text-onwood">{nameOf(row.member)}</p>
            <div className="grid grid-cols-[4.5rem_1fr_2.5rem] items-center gap-2 text-xs">
              <span className="text-onwood">Your euro</span>
              <span className="block h-3 rounded-sm bg-accent" style={{ width: `${(row.yours / top) * 100}%` }} />
              <span className="tabular-nums text-onwood">{row.yours.toFixed(0)} %</span>
              <span className="text-onwood-soft">History</span>
              <span className="block h-3 rounded-sm bg-onwood-soft" style={{ width: `${(row.record / top) * 100}%` }} />
              <span className="tabular-nums text-onwood-soft">{row.record.toFixed(0)} %</span>
            </div>
          </li>
        ))}
      </ul>
      <Primary onClick={onAnswer}>Answer the crisis</Primary>
    </section>
  )
}

// ---------------------------------------------------------------- screen 9

function RecapScreen({
  picks,
  outcome,
  segment,
  next,
  onContinue,
}: {
  readonly picks: StoryPicks
  readonly outcome: HistoryOutcome
  readonly segment: Segment
  readonly next: number | null
  readonly onContinue: () => void
}) {
  const architecture = architectureOf(picks)
  const theory = useMemo(() => theoryOf(picks, outcome, picks.stops.length), [picks, outcome])
  const good = betterThanRecord(outcome, segment)
  return (
    <section data-screen="recap">
      <Top
        year={`${segment.from}–${Math.min(segment.to, brokenBy(outcome, segment.to) ?? segment.to)}`}
        kicker="What your euro lived"
        line={
          <span data-striking className={`font-semibold ${good ? 'text-good-onwood' : 'text-bad-onwood'}`}>
            {strikingLine(outcome, segment)}
          </span>
        }
      />
      <SovereigntyGauge architecture={architecture} />
      <BalassaGauge architecture={architecture} />
      {theory !== null && (
        <p data-theory className="mt-5 border-l-2 border-edge-accent pl-3 text-sm text-onwood">
          <span className="font-semibold">{theory.name}.</span> {theory.line}
        </p>
      )}
      <Primary onClick={onContinue}>{next === null ? 'See your euro against history' : `Continue — ${next}`}</Primary>
    </section>
  )
}

// ---------------------------------------------------------------- final

const ROADS = { history: HISTORY_SCORE }

function FinalScreen({
  picks,
  outcome,
  chapters,
  onChair,
  onRestart,
}: {
  readonly picks: StoryPicks
  readonly outcome: HistoryOutcome
  readonly chapters: readonly Chapter[]
  readonly onChair: (chapter: Chapter) => void
  readonly onRestart: () => void
}) {
  const architecture = architectureOf(picks)
  const score = scoreOf(picks)
  const better = score < ROADS.history
  const lessons = useMemo(() => allLessons(picks, outcome), [picks, outcome])
  const eras = STOPS.map((_, k) => segmentAfter(k))
    .concat([segmentAfter(STOPS.length)])
    .filter((segment) => recapWorthy(segment, outcome) && segment.from <= (brokenBy(outcome, LAST_YEAR) ?? LAST_YEAR))
  const [first, ...rest] = chapters
  return (
    <section data-screen="final" data-final-recap>
      <Top
        year="1999–2024"
        kicker="Your euro against history"
        line={
          <span data-final-verdict className={`font-semibold ${better ? 'text-good-onwood' : 'text-bad-onwood'}`}>
            {outcome.broken
              ? 'The euro did not survive your architecture.'
              : better
                ? 'Better than what was actually built.'
                : 'Worse than what was actually built.'}
          </span>
        }
      />
      <ul data-eras className="space-y-1 text-sm">
        {eras.map((segment) => {
          const worst = worstOf(outcome, segment.from, segment.to)
          const record = peakOf(HISTORY, worst.member, segment.from, segment.to)
          return (
            <li key={segment.from} data-era={segment.from} className="flex justify-between border-t border-edge-room py-1">
              <span className="text-onwood-soft">
                {segment.from}–{segment.to}
              </span>
              <span className="text-onwood">
                {nameOf(worst.member)} {worst.value.toFixed(0)} %{' '}
                <span className="text-onwood-soft">· history {record.toFixed(0)} %</span>
              </span>
            </li>
          )
        })}
      </ul>
      <p data-final-score className="mt-4 text-sm text-onwood">
        Score <span className="font-semibold">{Math.round(100 - score)}</span>{' '}
        <span className="text-onwood-soft">· history {Math.round(100 - ROADS.history)}</span>
      </p>
      <BalassaGauge architecture={architecture} />
      <p data-rodrik={rodrik(architecture).corner} className="mt-3 text-sm text-onwood-soft">
        <span className="font-semibold text-onwood">Pick two of three.</span> {rodrikLine(rodrik(architecture))}
      </p>
      {lessons.length > 0 && (
        <ul data-lessons className="mt-5 space-y-2">
          {lessons.map((lesson) => (
            <li key={lesson.id} data-lesson={lesson.id} className="border-l-2 border-edge-room pl-3 text-sm text-onwood">
              <span className="font-semibold">{lesson.name}.</span> {lesson.line}
            </li>
          ))}
        </ul>
      )}
      {first !== undefined && (
        <Primary onClick={() => onChair(first)}>Take the ECB chair — {first.years}</Primary>
      )}
      <div className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm">
        {rest.map((chapter) => (
          <button
            key={chapter.id}
            type="button"
            data-play-chapter={chapter.id}
            onClick={() => onChair(chapter)}
            className="text-accent-onwood underline underline-offset-2"
          >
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

/** What follows the years just run: a recap, a stop, or the end. */
function afterRun(state: StoryState, outcome: HistoryOutcome): StoryPhase {
  const segment = segmentAfter(state.picks.stops.length)
  if (recapWorthy(segment, outcome)) return 'recap'
  return afterRecap(state, outcome)
}

function afterRecap(state: StoryState, outcome: HistoryOutcome): StoryPhase {
  const segment = segmentAfter(state.picks.stops.length)
  if (brokenBy(outcome, segment.to) !== null) return 'final'
  const stop = STOPS[state.picks.stops.length]
  if (stop === undefined) return 'final'
  return stop.shock ? 'shock' : 'choice'
}

export function EuroStory({
  difficulty,
  difficultyChosen,
  onDifficulty,
  onChair,
  otherModes,
}: {
  readonly difficulty: Difficulty
  readonly difficultyChosen: boolean
  readonly onDifficulty: (difficulty: Difficulty) => void
  readonly onChair: (chapter: Chapter, architecture: Architecture) => void
  /** The small "other modes" menu, for players who have played before. */
  readonly otherModes: ReactNode | null
}) {
  const [state, setState] = useState<StoryState>(() => loadStory(difficultyChosen))
  const outcome = useMemo(() => outcomeOf(state.picks), [state.picks])
  const root = useRef<HTMLDivElement>(null)
  const move = (next: StoryState): void => {
    setState(next)
    saveStory(next)
  }
  const go = (phase: StoryPhase): void => move({ ...state, phase })

  useEffect(() => {
    root.current?.scrollIntoView?.({ block: 'start' })
  }, [state.phase, state.picks])

  const segment = segmentAfter(state.picks.stops.length)
  const chapters = CHAPTERS.filter((chapter) => chapter.scenario !== null)

  let screen: ReactNode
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
      screen = <ArrivalScreen onSit={() => go('choice')} otherModes={otherModes} />
      break
    case 'choice':
      screen = (
        <ChoiceScreen
          key={`${state.picks.founding.length}-${state.picks.stops.length}`}
          picks={state.picks}
          difficulty={difficulty}
          onSign={(option) => {
            const picks = withPick(state.picks, option)
            const foundingDone = state.picks.founding.length < FOUNDING.length && picks.founding.length === FOUNDING.length
            if (foundingDone) move({ ...state, picks, phase: 'treaty' })
            else if (picks.founding.length < FOUNDING.length) move({ ...state, picks, phase: 'choice' })
            else move({ ...state, picks, phase: 'run' })
          }}
        />
      )
      break
    case 'treaty':
      screen = <TreatyScreen picks={state.picks} onLaunch={() => go('run')} />
      break
    case 'run':
      screen = (
        <RunScreen
          key={segment.from}
          outcome={outcome}
          segment={segment}
          onDone={() => go(afterRun(state, outcome))}
        />
      )
      break
    case 'recap': {
      const after = afterRecap(state, outcome)
      screen = (
        <RecapScreen
          picks={state.picks}
          outcome={outcome}
          segment={segment}
          next={after === 'final' ? null : (STOPS[state.picks.stops.length]?.year ?? null)}
          onContinue={() => go(after)}
        />
      )
      break
    }
    case 'shock':
      screen = <ShockScreen picks={state.picks} onAnswer={() => go('choice')} />
      break
    case 'final':
      screen = (
        <FinalScreen
          picks={state.picks}
          outcome={outcome}
          chapters={chapters}
          onChair={(chapter) => onChair(chapter, architectureOf(state.picks))}
          onRestart={() => move({ phase: 'arrival', picks: { founding: [], stops: [] } })}
        />
      )
      break
  }
  return (
    <div ref={root} data-story-phase={state.phase} className="scroll-mt-4">
      {screen}
    </div>
  )
}
