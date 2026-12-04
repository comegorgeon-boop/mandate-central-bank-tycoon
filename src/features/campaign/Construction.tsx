import { useMemo, useState } from 'react'
import {
  HISTORICAL_CHOICES,
  HISTORY_MEMBERS,
  LAUNCH_ARCHITECTURE,
  LEVERS,
  LEVER_MAX,
  MEMBERS,
  QUALIFIED_MAJORITY,
  TREATY_TABLES,
  choicesFrom,
  eraEnd,
  finalSovereignty,
  putToCouncil,
  rungOf,
  runHistory,
  sovereigntyCost,
  withLever,
  withinOneStep,
  type Architecture,
  type HistoryMemberId,
  type HistoryOutcome,
  type Lever,
  type TableDecision,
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
        <polyline points={line(yours)} fill="none" strokeWidth="2.5" className="stroke-accent" />
      </svg>
      <p className="flex gap-4 text-2xs text-onwood-soft">
        <span className="text-accent-onwood">━ yours</span>
        <span>┅ the real architecture</span>
      </p>
    </figure>
  )
}

function EraRecap({
  outcome,
  index,
}: {
  readonly outcome: HistoryOutcome
  readonly index: number
}) {
  const table = TREATY_TABLES[index]
  if (table === undefined) return null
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
      <EraChart outcome={outcome} member={yours.member} until={end} />
    </section>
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
  return (
    <section data-final-recap className="mt-6 rounded-lg bg-inset p-4">
      <h3 className="font-display text-xl font-semibold text-onwood">
        {outcome.broken ? 'The euro did not survive your architecture.' : 'The euro, 1999–2024, as you built it.'}
      </h3>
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

function Table({
  index,
  base,
  onSign,
}: {
  readonly index: number
  readonly base: Architecture
  readonly onSign: (decision: TableDecision) => void
}) {
  const table = TREATY_TABLES[index]
  const [proposal, setProposal] = useState<Architecture>(base)
  const [admitted, setAdmitted] = useState<boolean | null>(null)
  const council = useMemo(
    () => putToCouncil(base, proposal, table?.severity ?? 0),
    [base, proposal, table?.severity],
  )
  if (table === undefined) return null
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

      <ul className="mt-4 space-y-2">
        {LEVERS.map((lever) => {
          const level = proposal[lever]
          const canUp = level < LEVER_MAX[lever] && withinOneStep(base, withLever(proposal, lever, 1))
          const canDown = level > 0 && withinOneStep(base, withLever(proposal, lever, -1))
          return (
            <li key={lever} data-lever={lever} className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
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
}: {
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

  const sign = (decision: TableDecision): void => {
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
    <div data-construction>
      {outcome !== null && lastPlayed >= 0 && <EraRecap key={lastPlayed} outcome={outcome} index={lastPlayed} />}
      {finished && outcome !== null ? (
        <FinalRecap outcome={outcome} decisions={decisions} onRestart={restart} />
      ) : (
        <Table key={played} index={played} base={base} onSign={sign} />
      )}
    </div>
  )
}
