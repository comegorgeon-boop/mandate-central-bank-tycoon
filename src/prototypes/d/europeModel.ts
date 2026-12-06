/**
 * Prototype D, Build Europe: the 2010 stop reached on history's road, and what
 * the cockpit reads from it.
 */
import {
  cardAvailable,
  cardsOn,
  historyDecision,
  nextStop,
  playEurope,
  previewOf,
  voteAt,
  type EuropeRun,
  type HistoryMemberId,
  type HistoryOutcome,
  type ReformCard,
  type StopView,
} from '../../simulation/index.ts'
import { historyOn, memberName, sovereigntyShare, strikingLine, unionSupport } from '../../features/campaign/europe/europeView.ts'

export const EU_SEED = 'cockpit-1'
export const COUNTRIES: readonly HistoryMemberId[] = ['de', 'fr', 'it', 'es', 'nl', 'gr']
export const AHEAD = 2014

/** History's road, decided stop by stop, until the stop at 2010. */
export function reach2010(): { readonly run: EuropeRun; readonly view: StopView } {
  let run: EuropeRun = { seed: EU_SEED, decisions: [] }
  let view = nextStop(run)
  while (view !== null && view.stop.year < 2010) {
    run = { ...run, decisions: [...run.decisions, historyDecision(view.stop, view.facts)] }
    view = nextStop(run)
  }
  if (view === null) throw new Error('No stop at 2010 on this road')
  return { run, view }
}

export function cardsAt(view: StopView): readonly ReformCard[] {
  return cardsOn(view).filter((c) => cardAvailable(c, view.standing, view.founding))
}

export interface CountryNow {
  readonly id: HistoryMemberId
  readonly name: string
  readonly unemployment: number
  /** Borrowing cost over Germany's, percentage points. */
  readonly spread: number
  /** Growth against trend, points: the change in the output gap. */
  readonly growth: number
}

const short = (id: HistoryMemberId) => (id === 'nl' ? 'Neth.' : memberName(id))

export function countriesIn(outcome: HistoryOutcome, year: number): readonly CountryNow[] {
  const y = outcome.years.find((x) => x.year === year)
  const prev = outcome.years.find((x) => x.year === year - 1)
  return COUNTRIES.map((id) => {
    const m = y?.members.find((x) => x.id === id)
    const p = prev?.members.find((x) => x.id === id)
    return {
      id,
      name: short(id),
      unemployment: m?.unemployment ?? 0,
      spread: (m?.spread ?? 0) / 100,
      growth: m !== undefined && p !== undefined ? m.outputGap - p.outputGap : 0,
    }
  })
}

const decided = (run: EuropeRun, view: StopView, ids: readonly string[]): EuropeRun => ({
  ...run,
  decisions: [...run.decisions, { stop: view.stop.id, cards: ids.length === 0 ? ['nothing'] : ids, onRefusal: 'revote' }],
})

export interface Peak {
  readonly id: HistoryMemberId
  readonly name: string
  readonly unemployment: number
  readonly spread: number
}

function peaks(outcome: HistoryOutcome, from: number, to: number): readonly Peak[] {
  return COUNTRIES.map((id) => {
    let u = 0
    let s = 0
    for (const y of outcome.years) {
      if (y.year < from || y.year > to) continue
      const m = y.members.find((x) => x.id === id)
      if (m === undefined) continue
      u = Math.max(u, m.unemployment)
      s = Math.max(s, m.spread / 100)
    }
    return { id, name: short(id), unemployment: u, spread: s }
  })
}

export interface EuropeLive {
  readonly passes: number
  readonly supportNow: number
  readonly supportAfter: number
  readonly sovereigntyNow: number
  readonly sovereigntyAfter: number
  /** Peaks to 2014 with the ticked reforms, and with nothing. */
  readonly yours: readonly Peak[]
  readonly nothing: readonly Peak[]
}

export function liveOf(run: EuropeRun, view: StopView, ids: readonly string[], nothing: readonly Peak[]): EuropeLive {
  const preview = previewOf(view, ids)
  const after: Record<string, number> = { ...(view.state.support as Record<string, number>) }
  for (const o of preview.odds) after[o.polity] = o.supportAfter
  const outcome = playEurope(decided(run, view, ids), AHEAD).outcome
  return {
    passes: preview.passes,
    supportNow: unionSupport(view.state.support),
    supportAfter: unionSupport(after),
    sovereigntyNow: sovereigntyShare(view.standing),
    sovereigntyAfter: sovereigntyShare(preview.to),
    yours: peaks(outcome, view.stop.year, AHEAD),
    nothing,
  }
}

export function nothingPeaks(run: EuropeRun, view: StopView): readonly Peak[] {
  return peaks(playEurope(decided(run, view, []), AHEAD).outcome, view.stop.year, AHEAD)
}

export interface EuropeEffect {
  readonly yours: HistoryOutcome
  readonly history: HistoryOutcome
  readonly passed: boolean | null
  readonly line: { readonly text: string; readonly good: boolean }
}

export function effectOf(run: EuropeRun, view: StopView, ids: readonly string[]): EuropeEffect {
  const next = decided(run, view, ids)
  const yours = playEurope(next, AHEAD).outcome
  const history = historyOn(EU_SEED).outcome
  const vote = voteAt(next, view.stop.id)
  return {
    yours,
    history,
    passed: vote === null ? null : vote.step.passed,
    line: strikingLine(yours, history, view.stop.year, AHEAD),
  }
}
