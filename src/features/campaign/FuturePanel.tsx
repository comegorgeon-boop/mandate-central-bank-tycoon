import { useMemo, useState } from 'react'
import {
  FUTURE_FIRST,
  FUTURE_LAST,
  HISTORY_MEMBERS,
  readFuture,
  finalSovereignty,
  withInvestmentPlan,
  type FutureEvent,
  type HistoryChoices,
} from '../../simulation/index.ts'

/**
 * The future chapter (BRIEF phase 3, era 6): 2025–2040 on invented, seeded
 * shocks, run on the architecture the player has — built at the tables, or
 * in the sandbox. "Another future" draws a new seed; the same seed always
 * replays the same years.
 */

function memberName(id: string | undefined): string {
  return HISTORY_MEMBERS.find((member) => member.id === id)?.name ?? 'one member'
}

function eventLine(event: FutureEvent): string {
  switch (event.kind) {
    case 'recession':
      return 'A recession everyone shares.'
    case 'regional':
      return `A slump that hits ${memberName(event.member)} alone.`
    case 'energy':
      return 'Energy prices jump.'
    case 'bust':
      return 'A property bust turns into bank losses.'
    case 'revision':
      return `A hidden deficit comes to light in ${memberName(event.member)}.`
  }
}

export function FuturePanel({ choices, label }: { readonly choices: HistoryChoices; readonly label: string }) {
  const [draw, setDraw] = useState(1)
  const seed = `future-${draw}`
  const reading = useMemo(() => readFuture(choices, seed), [choices, seed])
  const planned = useMemo(() => withInvestmentPlan(choices), [choices])
  const plan = useMemo(() => readFuture(planned, seed), [planned, seed])
  const planSovereignty = (finalSovereignty(planned) - finalSovereignty(choices)) / 10
  const ending = reading.brokenBefore !== null
    ? `There is no union left: it broke in ${reading.brokenBefore}.`
    : reading.broken
    ? 'The union breaks.'
    : reading.exits.length > 0
      ? `${reading.exits.map(memberName).join(' and ')} ${reading.exits.length === 1 ? 'leaves' : 'leave'}.`
      : 'The union holds.'

  return (
    <section data-future aria-labelledby="future-heading" className="mt-8 rounded-lg bg-inset p-4">
      <h2 id="future-heading" className="text-sm font-semibold uppercase tracking-wide text-onwood-soft">
        {FUTURE_FIRST}–{FUTURE_LAST}: shocks nobody has seen
      </h2>
      <p className="mt-1 text-xs text-onwood-soft">{label}</p>
      {reading.events.length === 0 && (
        <p data-future-calm className="mt-3 text-sm text-onwood">A calm future: no crisis at all. Insurance only costs its price.</p>
      )}
      <ol data-future-events className="mt-3 space-y-1 text-sm text-onwood">
        {reading.events.map((event) => (
          <li key={`${event.year}-${event.kind}`}>
            <span className="tabular-nums text-onwood-faint">{event.year}</span> {eventLine(event)}
          </li>
        ))}
      </ol>
      <p data-future-ending className="mt-3 text-sm text-onwood">
        <strong>{ending}</strong> Unemployment peaks at{' '}
        <span className="tabular-nums">{reading.peak.value.toFixed(1)} %</span> in {memberName(reading.peak.member)} (
        {reading.peak.year}). Cost of the future: <span className="tabular-nums">{reading.cost.toFixed(1)}</span>.
      </p>
      {planSovereignty > 0 && (
        <p data-future-plan className="mt-2 text-xs text-onwood-soft">
          The 2024 report’s road — borrowing together to invest, from {FUTURE_FIRST}: cost of the same future{' '}
          <span className="tabular-nums">{plan.cost.toFixed(1)}</span>, for{' '}
          <span className="tabular-nums">{planSovereignty}</span> more sovereignty given up.
          {reading.brokenBefore === null && plan.broken !== reading.broken ? (plan.broken ? ' The union breaks on it.' : ' The union holds on it.') : ''}
        </p>
      )}
      <button
        type="button"
        data-future-again
        onClick={() => setDraw((current) => current + 1)}
        className="mt-3 text-sm font-semibold text-accent-onwood underline underline-offset-2"
      >
        Another future
      </button>
    </section>
  )
}
