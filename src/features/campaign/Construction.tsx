import { useEffect, useMemo, useRef, useState } from 'react'
import {
  HISTORICAL_CHOICES,
  REFERENCE_STRATEGIES,
  verdict,
  HISTORY_MEMBERS,
  LAUNCH_ARCHITECTURE,
  LEVERS,
  LEVER_MAX,
  MEMBERS,
  QUALIFIED_MAJORITY,
  TREATY_TABLES,
  admissionCard,
  choicesFrom,
  type AdmissionCard,
  FIRST_YEAR,
  eraEnd,
  finalSovereignty,
  treatyDebate,
  lessonsOf,
  putToCouncil,
  rungOf,
  runHistory,
  sovereigntyCost,
  withLever,
  BORN_OF,
  newAtTable,
  onTheTable,
  signable,
  eraPreview,
  tableAdvice,
  tableHelp,
  type Architecture,
  type DebateContext,
  type HistoryMemberId,
  type HistoryOutcome,
  type Lesson,
  type LessonId,
  type Lever,
  type TableDecision,
  type Difficulty,
  type EraReading,
  type TableAdvice,
} from '../../simulation/index.ts'
import { LEVER_COPY, LEVER_TRADE } from './copy.ts'
import { loadConstruction, saveConstruction } from './storage.ts'

/**
 * Build the union (BRIEF phase 3 A): treaty table, then the years run to the
 * next table on what was signed, then the era is compared with the same model
 * run on the architecture actually built, at its real dates. (The model is
 * calibrated on the record — docs/EURO.md — but the comparison is model
 * against model, and the copy says "the real architecture", never "what
 * really happened".) The player is the architect; the ECB follows its rule.
 */

const HISTORY = runHistory(HISTORICAL_CHOICES)

/**
 * What the treaty checks and what it misses (BRIEF phase 3: the criteria,
 * real convergence, McKinnon's openness). Figures only; no verdict.
 */
function AdmissionFacts({ card }: { readonly card: AdmissionCard }) {
  const pct = (value: number) => `${value.toFixed(1)} %`
  return (
    <div data-admission-card className="mt-2 grid gap-3 rounded-md bg-inset p-3 text-xs sm:grid-cols-2">
      <div>
        <p className="text-2xs uppercase tracking-[0.12em] text-onwood-faint">The criteria, {card.year}</p>
        <ul className="mt-1 space-y-0.5 text-onwood">
          {card.criteria.map((criterion) => (
            <li key={criterion.id} data-criterion={criterion.id} data-met={criterion.met ? 'yes' : 'no'}>
              <span className={criterion.met ? 'text-good-onwood' : 'text-bad-onwood'}>{criterion.met ? 'Met' : 'Missed'}</span>{' '}
              {criterion.label}: <span className="tabular-nums">{criterion.id === 'longRate' ? `${criterion.value.toFixed(1)} pt` : pct(criterion.value)}</span>
              {criterion.id === 'debt' && criterion.met && criterion.value > criterion.limit ? ' (over 60, but falling)' : ''}
            </li>
          ))}
        </ul>
      </div>
      <div>
        <p className="text-2xs uppercase tracking-[0.12em] text-onwood-faint">What they do not measure</p>
        <ul data-admission-real className="mt-1 space-y-0.5 text-onwood">
          <li>
            Out of work: <span className="tabular-nums">{card.unemploymentGap >= 0 ? '+' : ''}{card.unemploymentGap.toFixed(1)}</span> pt
            against the area.
          </li>
          <li>
            Prices still catching up: <span className="tabular-nums">+{card.catchUp.toFixed(1)}</span> pt a year — the one rate
            will be low for it.
          </li>
          <li>
            Trade with the area: <span className="tabular-nums">{Math.round(card.openness * 100)} %</span> of output —{' '}
            {card.openness >= 0.5 ? 'its own exchange rate was doing little for it.' : 'its own exchange rate still mattered.'}
          </li>
        </ul>
      </div>
    </div>
  )
}

function nameOf(id: HistoryMemberId): string {
  return HISTORY_MEMBERS.find((m) => m.id === id)?.name ?? id
}

/** The worst unemployment of any member between two years, and who. */
function worst(outcome: HistoryOutcome, from: number, to: number) {
  let best = { member: 'de' as HistoryMemberId, value: 0, year: from }
  for (const y of outcome.years) {
    if (y.year < from || y.year > to) continue
    for (const m of y.members) {
      if (!m.joined) continue
      if (m.unemployment > best.value) best = { member: m.id, value: m.unemployment, year: y.year }
    }
  }
  return best
}

function unemploymentOf(outcome: HistoryOutcome, member: HistoryMemberId, year: number): number {
  return outcome.years.find((y) => y.year === year)?.members.find((m) => m.id === member)?.unemployment ?? 0
}

/** Two lines: the member that suffers most in your history, yours and the record's. */
function EraChart({
  outcome,
  member,
  until,
}: {
  readonly outcome: HistoryOutcome
  readonly member: HistoryMemberId
  readonly until: number
}) {
  const years = outcome.years.filter((y) => y.year <= until).map((y) => y.year)
  const yours = years.map((year) => unemploymentOf(outcome, member, year))
  const real = years.map((year) => unemploymentOf(HISTORY, member, year))
  const top = Math.max(30, ...yours, ...real)
  const W = 320
  const H = 120
  const x = (i: number) => 4 + (i / Math.max(1, years.length - 1)) * (W - 8)
  const y = (v: number) => H - 4 - (v / top) * (H - 8)
  const line = (values: readonly number[]) => values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
  return (
    <figure data-era-chart className="mt-3">
      <figcaption className="text-xs text-onwood-soft">
        Unemployment in {nameOf(member)}, {years[0]}–{until}
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        role="img"
        aria-label={`Unemployment in ${nameOf(member)}: yours peaks at ${Math.max(...yours).toFixed(0)} %, the real architecture at ${Math.max(...real).toFixed(0)} %.`}
      >
        <line x1="4" y1={H - 4} x2={W - 4} y2={H - 4} className="stroke-edge-room" strokeWidth="1" />
        <polyline points={line(real)} fill="none" strokeWidth="2" strokeDasharray="4 3" className="stroke-onwood-faint" />
        {/* Drawn as the years run (the shared `animate-draw`; reduced motion
            collapses it): an era you signed for should feel played, not
            printed. Keyed on the era so each signature draws it again. */}
        <polyline
          key={until}
          points={line(yours)}
          fill="none"
          strokeWidth="2.5"
          pathLength={1}
          className="animate-draw stroke-accent"
        />
      </svg>
      <p className="flex gap-4 text-2xs text-onwood-soft">
        <span className="text-accent-onwood">━ yours</span>
        <span>┅ the real architecture</span>
      </p>
    </figure>
  )
}

/** The theories this run has lived up to era `index`, named once each. */
function lessonsUpTo(outcome: HistoryOutcome, decisions: readonly TableDecision[], index: number) {
  const named = new Set<LessonId>()
  let current: readonly Lesson[] = []
  for (let era = 0; era <= index; era += 1) {
    const table = TREATY_TABLES[era]
    const built = decisions[era]?.architecture ?? LAUNCH_ARCHITECTURE
    if (table === undefined) break
    current = lessonsOf(outcome, table.year, eraEnd(era), built, named)
    for (const lesson of current) named.add(lesson.id)
  }
  return current
}

function EraRecap({
  outcome,
  index,
  decisions,
}: {
  readonly outcome: HistoryOutcome
  readonly index: number
  readonly decisions: readonly TableDecision[]
}) {
  const table = TREATY_TABLES[index]
  if (table === undefined) return null
  const lessons = lessonsUpTo(outcome, decisions, index)
  const end = eraEnd(index)
  const yours = worst(outcome, table.year, end)
  const real = worst(HISTORY, table.year, end)
  const realSame = HISTORY.years
    .filter((y) => y.year >= table.year && y.year <= end)
    .reduce((m, y) => Math.max(m, unemploymentOf(HISTORY, yours.member, y.year)), 0)
  const exits = outcome.years
    .filter((y) => y.year >= table.year && y.year <= end)
    .flatMap((y, i, all) =>
      y.members.filter((m) => m.exited && !(all[i - 1]?.members.find((p) => p.id === m.id)?.exited ?? false)),
    )
  const brokeIn = outcome.years.find((y) => y.broken && y.year >= table.year && y.year <= end)?.year
  const better = yours.value < realSame - 0.5
  const worse = yours.value > realSame + 0.5

  return (
    <section data-era-recap className="mt-6 rounded-lg border-l-4 border-edge-accent bg-inset p-4">
      <h3 className="text-2xs font-semibold uppercase tracking-[0.14em] text-onwood-faint">
        {table.year}–{end} on your architecture
      </h3>
      {brokeIn !== undefined ? (
        <p data-broken className="mt-1 font-display text-xl font-semibold text-bad-onwood">
          The union broke in {brokeIn}.
        </p>
      ) : (
        <p className="mt-1 text-base text-onwood">
          Worst slump: {nameOf(yours.member)} at <strong>{yours.value.toFixed(0)} %</strong> unemployment
          {' — '}
          <span className={better ? 'text-good-onwood' : worse ? 'text-bad-onwood' : 'text-onwood-soft'}>
            {better ? 'below' : worse ? 'above' : 'about'} the {realSame.toFixed(0)} % on the real architecture.
          </span>
        </p>
      )}
      {exits.length > 0 && (
        <p data-exits className="mt-1 text-sm text-bad-onwood">
          {exits.map((m) => nameOf(m.id)).join(' and ')} left the euro.
        </p>
      )}
      {real.member !== yours.member && brokeIn === undefined && (
        <p className="mt-1 text-xs text-onwood-soft">
          On the real architecture, the worst was {nameOf(real.member)} at {real.value.toFixed(0)} %.
        </p>
      )}
      {/* Two years make a flat line in an empty box: the first era's chart
          said nothing (campaign first-five walk). Drawn from three years. */}
      {outcome.years.filter((y) => y.year <= end).length >= 3 && (
        <EraChart outcome={outcome} member={yours.member} until={end} />
      )}
      {lessons.length > 0 && (
        <ul data-lessons className="mt-4 space-y-2 border-t border-edge-room pt-3">
          {lessons.map((lesson) => (
            <li key={lesson.id + lesson.line} data-lesson={lesson.id}>
              <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-accent-onwood">{lesson.name}</p>
              <p className="text-sm text-onwood-soft">{lesson.line}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/**
 * Where the euro the player built stands, on the same history, against three
 * roads computed by the same model: the expert's, the one actually built, and
 * a bare Maastricht. Lower is better — the verdict counts output lost,
 * unemployment, exits, a breakup and the sovereignty spent (BRIEF phase 3 B:
 * "le stratège doit être récompensé de façon spectaculaire, l'erreur
 * stratégique doit faire mal" — here, at a glance).
 */
const ROADS = (() => {
  const cost = (choices: typeof HISTORICAL_CHOICES) => verdict(runHistory(choices), choices)
  return {
    expert: cost(REFERENCE_STRATEGIES.expert),
    history: cost(HISTORICAL_CHOICES),
    bare: cost(REFERENCE_STRATEGIES.naive),
  }
})()

function verdictLine(yours: number): string {
  if (yours <= ROADS.expert) return 'Better than the expert’s road. Few euros survive history this well.'
  if (yours < ROADS.history) return 'Better than what was actually built.'
  if (yours < (ROADS.history + ROADS.bare) / 2) return 'Worse than what was actually built.'
  return 'Close to a bare Maastricht: the union paid for every institution it lacked.'
}

function RoadScale({ yours }: { readonly yours: number }) {
  const top = Math.max(ROADS.bare, yours) * 1.05
  const at = (value: number) => `${Math.min(100, (value / top) * 100)}%`
  const ticks: readonly number[] = [ROADS.expert, ROADS.history, ROADS.bare]
  const marks: readonly [string, number][] = [
    ['Expert', ROADS.expert],
    ['Bare Maastricht', ROADS.bare],
  ]
  return (
    <figure data-road-scale className="mt-4" aria-label={`Your euro on the scale of roads: ${verdictLine(yours)}`}>
      {/* History above the bar: the expert's road and history sit close on
          this scale, and side by side their labels ran into each other. */}
      <p className="relative h-4 text-2xs text-onwood-soft">
        <span className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: at(ROADS.history) }}>
          History
        </span>
      </p>
      <div className="relative h-8">
        <div className="absolute inset-x-0 top-3 h-2 rounded-full bg-linear-to-r from-good-onwood via-edge-room to-bad-onwood" />
        {ticks.map((value) => (
          <div key={value} className="absolute top-2 h-4 w-px bg-onwood-soft" style={{ left: at(value) }} />
        ))}
        <div
          data-road-you
          className="absolute top-0 h-8 w-1.5 -translate-x-1/2 rounded bg-accent"
          style={{ left: at(yours) }}
        />
      </div>
      <figcaption className="relative mt-1 h-4 text-2xs text-onwood-soft">
        {marks.map(([label, value], index) => (
          <span
            key={label}
            className={`absolute whitespace-nowrap ${index === 0 ? '-translate-x-1/2' : '-translate-x-full'}`}
            style={{ left: at(value) }}
          >
            {label}
          </span>
        ))}
      </figcaption>
    </figure>
  )
}

function FinalRecap({
  outcome,
  decisions,
  onRestart,
}: {
  readonly outcome: HistoryOutcome
  readonly decisions: readonly TableDecision[]
  readonly onRestart: () => void
}) {
  const sovereignty = finalSovereignty(choicesFrom(decisions))
  const yours = verdict(outcome, choicesFrom(decisions))
  return (
    <section data-final-recap className="mt-6 rounded-lg bg-inset p-4">
      <h3 className="font-display text-xl font-semibold text-onwood">
        {outcome.broken ? 'The euro did not survive your architecture.' : 'The euro, 1999–2024, as you built it.'}
      </h3>
      <p data-final-verdict className={`mt-1 text-base font-semibold ${yours < ROADS.history ? 'text-good-onwood' : 'text-bad-onwood'}`}>
        {verdictLine(yours)}
      </p>
      <RoadScale yours={yours} />
      <dl className="mt-3 grid grid-cols-3 gap-2 font-mono text-sm">
        <div>
          <dt className="text-2xs uppercase text-onwood-faint">Worst slump</dt>
          <dd data-final-peak className="tabular-nums text-onwood">
            {outcome.peakUnemployment.value.toFixed(0)} %
          </dd>
          <dd className="text-2xs text-onwood-soft">real build {HISTORY.peakUnemployment.value.toFixed(0)} %</dd>
        </div>
        <div>
          <dt className="text-2xs uppercase text-onwood-faint">Left the euro</dt>
          <dd data-final-exits className="tabular-nums text-onwood">
            {outcome.exits.length}
          </dd>
          <dd className="text-2xs text-onwood-soft">real build 0</dd>
        </div>
        <div>
          <dt className="text-2xs uppercase text-onwood-faint">Sovereignty</dt>
          <dd className="tabular-nums text-onwood">{sovereignty / 10}</dd>
          <dd className="text-2xs text-onwood-soft">real build {finalSovereignty(HISTORICAL_CHOICES) / 10}</dd>
        </div>
      </dl>
      <button
        type="button"
        onClick={onRestart}
        className="mt-4 rounded-md border border-edge-room px-3 py-1.5 text-sm text-onwood hover:border-edge-accent"
      >
        Build it again
      </button>
    </section>
  )
}

/** The adviser's package in one sentence. */
function describeAdvice(base: Architecture, advice: TableAdvice, admission: HistoryMemberId | undefined): string {
  const steps = LEVERS.filter((lever) => advice.architecture[lever] !== base[lever]).map(
    (lever) => `${LEVER_COPY[lever].name} to ${LEVER_COPY[lever].levels[advice.architecture[lever]]?.toLowerCase()}`,
  )
  const door =
    admission === undefined ? '' : `${advice.admitted === false ? 'Refuse' : 'Admit'} ${nameOf(admission)}. `
  return `${door}${steps.length === 0 ? 'Sign nothing this time.' : `${steps.join(', ')}.`}`
}

/** One era, read: the worst-hit member, and who left. */
function readingLine(reading: EraReading): string {
  const left = reading.broken
    ? ', and the union breaks'
    : reading.exits.length > 0
      ? `, and ${reading.exits.map(nameOf).join(' and ')} leave${reading.exits.length === 1 ? 's' : ''}`
      : ''
  return `unemployment peaks at ${reading.worst.unemployment.toFixed(1)} % in ${nameOf(reading.worst.member)}${left}`
}

/** The player's own state the year before a table, for the advisers. */
function contextFor(decisions: readonly TableDecision[], year: number, crisis: boolean): DebateContext {
  const outcome = runHistory(choicesFrom(decisions))
  const at = outcome.years.find((y) => y.year === Math.max(FIRST_YEAR, year - 1)) ?? outcome.years[0]
  const inside = (at?.members ?? []).filter((m) => m.inArea)
  const top = (read: (m: (typeof inside)[number]) => number) =>
    inside.reduce((a, b) => (read(b) > read(a) ? b : a), inside[0])
  const spread = top((m) => m.spread)
  const jobless = top((m) => m.unemployment)
  return {
    year,
    crisis,
    spread: { member: nameOf(spread?.id ?? 'de'), value: spread?.spread ?? 0 },
    unemployment: { member: nameOf(jobless?.id ?? 'de'), value: jobless?.unemployment ?? 0 },
  }
}

function Table({
  index,
  base,
  decisions,
  difficulty,
  onSign,
}: {
  readonly index: number
  readonly base: Architecture
  readonly decisions: readonly TableDecision[]
  readonly difficulty: Difficulty
  readonly onSign: (decision: TableDecision) => void
}) {
  const table = TREATY_TABLES[index]
  const [proposal, setProposal] = useState<Architecture>(base)
  const [admitted, setAdmitted] = useState<boolean | null>(null)
  const council = useMemo(
    () => putToCouncil(base, proposal, table?.severity ?? 0),
    [base, proposal, table?.severity],
  )
  const context = useMemo(
    () => contextFor(decisions, table?.year ?? FIRST_YEAR, table?.crisis ?? false),
    [decisions, table?.year, table?.crisis],
  )
  const debate = useMemo(() => treatyDebate(base, proposal, context), [base, proposal, context])
  const help = tableHelp(difficulty)
  const advice = useMemo(
    () => (help === 'adviser' ? tableAdvice(decisions, index) : null),
    [help, decisions, index],
  )
  const preview = useMemo(
    () =>
      help === 'preview'
        ? eraPreview(decisions, index, {
            architecture: proposal,
            ...(table?.admission === undefined ? {} : { admitted: admitted ?? true }),
          })
        : null,
    [help, decisions, index, proposal, table?.admission, admitted],
  )
  if (table === undefined) return null
  const card = table.admission === undefined ? null : admissionCard(table.admission, table.year, choicesFrom(decisions))
  const changed = LEVERS.some((lever) => proposal[lever] !== base[lever])
  const needsAdmission = table.admission !== undefined && admitted === null
  const canSign = council.passed && !needsAdmission

  const step = (lever: Lever, delta: number): void => {
    setProposal((current) => withLever(current, lever, delta))
  }

  return (
    <section data-table={table.year} className="mt-6">
      <p className="text-2xs uppercase tracking-[0.14em] text-onwood-faint">
        Treaty table · {table.year} · {table.crisis ? 'a crisis' : 'calm'}
      </p>
      <h2 className="font-display text-2xl font-semibold text-onwood">{table.title}</h2>
      <p className="mt-1 text-sm text-onwood-soft">{table.moment}</p>

      {table.admission !== undefined && (
        <div data-admission className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-sm text-onwood">Let {nameOf(table.admission)} in?</span>
          {[true, false].map((choice) => (
            <button
              key={String(choice)}
              type="button"
              aria-pressed={admitted === choice}
              onClick={() => setAdmitted(choice)}
              className={`rounded-md border px-3 py-1 text-sm ${
                admitted === choice ? 'border-edge-accent bg-accent text-on-accent' : 'border-edge-room text-onwood'
              }`}
            >
              {choice ? 'Admit' : 'Refuse'}
            </button>
          ))}
        </div>
      )}
      {card !== null && <AdmissionFacts card={card} />}

      {/* Easy's adviser comes first, under the moment and the admission: it
          is this screen's order, and it sat below five levers, ~1,700 px down
          a phone (first-five walk, campaign). */}
      {advice !== null && (
        <div data-table-adviser className="mt-4 rounded-md border-l-4 border-edge-accent bg-inset p-3">
          <p className="text-2xs uppercase tracking-[0.12em] text-onwood-faint">Your adviser</p>
          <p className="text-sm text-onwood">{describeAdvice(base, advice, table.admission)}</p>
          <button
            type="button"
            data-follow-adviser
            onClick={() => onSign(advice)}
            className="mt-2 rounded-md border border-edge-accent bg-accent px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-on-accent"
          >
            Do it
          </button>
        </div>
      )}

      <ul className="mt-4 space-y-2">
        {/* Only what history has put on the table (BRIEF, PHASE 2bis, point
            8): an institution arrives with the crisis that asked for it,
            and says so the first time it is there. */}
        {LEVERS.filter((lever) => onTheTable(lever, index)).map((lever) => {
          const level = proposal[lever]
          const canUp = level < LEVER_MAX[lever] && signable(base, withLever(proposal, lever, 1), index)
          const canDown = level > 0 && signable(base, withLever(proposal, lever, -1), index)
          const arrived = newAtTable(lever, index) ? BORN_OF[lever] : undefined
          return (
            <li key={lever} data-lever={lever} className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                {arrived !== undefined && (
                  <p data-born-of={lever} className="text-2xs font-semibold uppercase tracking-[0.12em] text-accent-onwood">
                    New on the table · {arrived.why}
                  </p>
                )}
                <p className="text-sm text-onwood">
                  {LEVER_COPY[lever].name}:{' '}
                  <span data-level className={level !== base[lever] ? 'font-semibold text-accent-onwood' : ''}>
                    {LEVER_COPY[lever].levels[level]}
                  </span>
                </p>
                <p className="text-xs text-onwood-soft">{LEVER_TRADE[lever]}</p>
              </div>
              <button
                type="button"
                aria-label={`Less ${LEVER_COPY[lever].name}`}
                disabled={!canDown}
                onClick={() => step(lever, -1)}
                className="h-8 w-8 rounded-md border border-edge-room text-onwood disabled:cursor-not-allowed disabled:border-transparent disabled:text-onwood-faint"
              >
                −
              </button>
              <button
                type="button"
                aria-label={`More ${LEVER_COPY[lever].name}`}
                disabled={!canUp}
                onClick={() => step(lever, 1)}
                className="h-8 w-8 rounded-md border border-edge-room text-onwood disabled:cursor-not-allowed disabled:border-transparent disabled:text-onwood-faint"
              >
                +
              </button>
            </li>
          )
        })}
      </ul>
      <p className="mt-2 text-xs text-onwood-soft">One step per lever per table.</p>


      {preview !== null && (
        <div data-era-preview className="mt-4 space-y-1 text-sm text-onwood">
          {changed ? (
            <>
              <p>
                {preview.from}–{preview.to}, as proposed: {readingLine(preview.signed)}. Signing nothing:{' '}
                {readingLine(preview.nothing)}.
              </p>
              <p data-era-preview-rest className="text-onwood-soft">
                To {preview.rest.to}, if nothing more is signed: {readingLine(preview.rest.signed)}, against{' '}
                {readingLine(preview.rest.nothing)}.
              </p>
            </>
          ) : (
            <p>
              Signing nothing: {preview.from}–{preview.to}, {readingLine(preview.nothing)}; to {preview.rest.to},{' '}
              {readingLine(preview.rest.nothing)}.
            </p>
          )}
        </div>
      )}

      {debate.length > 0 &&
        (() => {
          const voices = (
            <ul data-debate className="mt-4 space-y-2">
              {debate.map((line) => (
                <li key={line.adviser} data-adviser={line.adviser} className="border-l-2 border-edge-room pl-3">
                  <p className="text-2xs uppercase tracking-[0.12em] text-onwood-faint">
                    {line.label} · {line.side === 'for' ? 'for' : 'against'}
                  </p>
                  <p className="text-sm text-onwood">{line.line}</p>
                </li>
              ))}
            </ul>
          )
          // On easy the adviser above has already named the package, so the
          // debate it settled folds to one line that says how many voices
          // wait inside (campaign first-five walk, phase 5: the table was
          // 420 words). Medium and hard keep it open — there it is the help.
          return help === 'adviser' ? (
            <details data-debate-folded className="mt-4 text-sm text-onwood-soft">
              <summary className="cursor-pointer">
                The debate · {debate.length} voices
              </summary>
              {voices}
            </details>
          ) : (
            voices
          )
        })()}

      <p className="mt-3 text-sm text-onwood">
        Sovereignty given up: <strong data-sovereignty>{sovereigntyCost(proposal) / 10}</strong> · {rungOf(proposal)}
      </p>

      {changed && (
        <div data-council className="mt-2">
          <p className="text-xs text-onwood-soft">
            The Council, by share of the area ({Math.round(QUALIFIED_MAJORITY * 100)} % needed):
          </p>
          <ul className="mt-1 flex flex-wrap gap-1 text-xs">
            {council.votes.map((vote) => (
              <li
                key={vote.member}
                data-vote={vote.yes ? 'yes' : 'no'}
                className={`rounded px-2 py-0.5 ${
                  vote.yes ? 'bg-good-surface text-good-onwood' : 'bg-bad-surface text-bad-onwood'
                }`}
              >
                {MEMBERS.find((m) => m.id === vote.member)?.short ?? vote.member} {vote.yes ? 'yes' : 'no'}
              </li>
            ))}
          </ul>
          {!council.passed && (
            <p role="status" className="mt-1 text-xs text-bad-onwood">
              Blocked at {Math.round(council.yes * 100)} %. Change the package, or sign nothing.
            </p>
          )}
        </div>
      )}

      <button
        type="button"
        data-sign
        disabled={!canSign}
        onClick={() =>
          onSign({
            architecture: proposal,
            ...(table.admission === undefined ? {} : { admitted: admitted ?? true }),
          })
        }
        className="mt-4 rounded-md border border-edge-accent bg-accent px-4 py-2 text-sm font-semibold text-on-accent shadow-panel transition-colors hover:bg-accent-onwood disabled:cursor-not-allowed disabled:border-edge-room disabled:bg-inset disabled:text-onwood-faint"
      >
        {changed ? 'Sign' : 'Sign nothing'} and run to {eraEnd(index)}
      </button>
    </section>
  )
}

export function Construction({
  onChange,
  difficulty = 'medium',
}: {
  /** What the table tells the player: adviser, model or debate. */
  readonly difficulty?: Difficulty
  /** Told after every signature and restart, with the decisions so far. */
  readonly onChange?: (decisions: readonly TableDecision[]) => void
}) {
  const [decisions, setDecisions] = useState<readonly TableDecision[]>(() => loadConstruction())
  const outcome = useMemo(() => (decisions.length === 0 ? null : runHistory(choicesFrom(decisions))), [decisions])
  const played = decisions.length
  const lastPlayed = played - 1
  const brokenBy = outcome?.years.find((y) => y.broken && y.year <= eraEnd(lastPlayed))
  const finished = played >= TREATY_TABLES.length || brokenBy !== undefined
  const base = decisions[decisions.length - 1]?.architecture ?? LAUNCH_ARCHITECTURE

  // After a signature, bring the years just run into view: the recap and the
  // next table appeared mid-page, below where the player was looking.
  const root = useRef<HTMLDivElement>(null)
  const signedHere = useRef(false)
  useEffect(() => {
    if (!signedHere.current) return
    signedHere.current = false
    root.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }, [played])

  const sign = (decision: TableDecision): void => {
    signedHere.current = true
    const next = [...decisions, decision]
    setDecisions(next)
    saveConstruction(next)
    onChange?.(next)
  }
  const restart = (): void => {
    setDecisions([])
    saveConstruction([])
    onChange?.([])
  }

  return (
    <div data-construction ref={root} className="scroll-mt-4">
      {outcome !== null && lastPlayed >= 0 && <EraRecap key={lastPlayed} outcome={outcome} index={lastPlayed} decisions={decisions} />}
      {finished && outcome !== null ? (
        <FinalRecap outcome={outcome} decisions={decisions} onRestart={restart} />
      ) : (
        <Table key={played} index={played} base={base} decisions={decisions} difficulty={difficulty} onSign={sign} />
      )}
    </div>
  )
}
