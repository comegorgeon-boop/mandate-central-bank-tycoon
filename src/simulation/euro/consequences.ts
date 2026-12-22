/**
 * Build Europe's consequences, tied back to the choice that made them
 * (QUESTIONS #61; BRIEF priority 1, point 1: "Votre union bancaire de 2008
 * vient d'arrêter la panique en Espagne").
 *
 * Every claim here is a counterfactual the engine runs, never a sentence
 * written ahead of the numbers:
 * - a reform the player signed, and that stands, is weighed against the same
 *   run without that one card (every other decision kept, same seed, so the
 *   same hidden leans and the same shocks);
 * - a reform history signed that the player turned down is weighed against
 *   the same run with history's card added at that stop;
 * - a line is said only when the gap passes a bar fixed before measuring
 *   (`BARS`), and at most one or two per screen, the strongest.
 *
 * Also the crisis fork: at a crisis stop, the cards on the table signed one
 * at a time, each read on one scale (the worst jobless rate to the horizon,
 * if it passes), with the odds and the support it costs beside it.
 *
 * Pure functions, no React, no network; seeded through the run.
 */

import type { Architecture } from './architecture.ts'
import { FOUNDING_MEMBERS, type FoundingOutcome } from './founding.ts'
import { HISTORICAL_SHOCKS, HISTORY_MEMBERS, LAST_YEAR, runHistory, type HistoryChoices, type HistoryOutcome } from './history.ts'
import { verdict } from './strategies.ts'
import { FUTURE_LAST, readFuture } from './future.ts'
import {
  STOPS,
  futureOf,
  scoreOfResult,
  type ScoreParts,
  type WeighedChoice,
  applyCards,
  cardAvailable,
  cardsOn,
  cardsOf,
  continueWithHistory,
  historyDecision,
  nextStop,
  playEurope,
  previewOf,
  proposalsOf,
  standingOf,
  startOf,
  toggleCard,
  type EuropeDecision,
  type EuropeResult,
  type EuropeRun,
  type EuropeStop,
  type ReformCard,
  type StopView,
} from './europe.ts'
import { POLITIES, roadVerdict, type PolityId } from './support.ts'
import { foundingEconomyOf } from './foundingRoad.ts'
import { admitted as admittedGain } from './strategies.ts'

/**
 * The bars a gap must pass to be said, chosen before any count was taken,
 * each from a step the screens already treat as news:
 * - unemployment and inflation: 3 points, the "much" of the cards' projection
 *   line (`projectionLine`), after rounding to whole percent as shown;
 * - a borrowing cost: 1.5 points over Germany, three-quarters of the 2-point
 *   level from which the years' screen names one (`NERVOUS_BP`);
 * - support: 2 points in one country, the smallest change the effect screen's
 *   chips show as more than noise (the defeat costs 1 to 4);
 * - output per head (before 1999, QUESTIONS #63): 2 % of a country's level,
 *   about a year of its growth per head after 1973 (1.8–2.4 % in the record
 *   the founding model is held to). Trade, the CAP and enlargement move
 *   levels of output, not jobless rates: measured on jobs and prices alone,
 *   the treaty of Rome, the CAP and the single market all read "no change".
 */
export const BARS = { jobs: 3, inflation: 3, spreadBp: 150, support: 2, output: 2 } as const

/**
 * A score gap worth a word where no reading passes its bar: the cards' own
 * step (`SCORE_STEP` on the cards screen, "a little"), and five of them for
 * "much" (QUESTIONS #63).
 */
export const SCORE_WORD = { little: 1, much: 5 } as const

/** The score gap to 2024 that makes a fork without a gap in jobs: the cards' "much" (`projectionLine`, 5 × `SCORE_STEP`). */
export const FORK_SCORE = 5

/** The horizon of a crisis fork: four years, as the cards' projection reads, and at least into the euro's first years. */
export const forkHorizon = (year: number): number => Math.min(LAST_YEAR, Math.max(year + 4, 2003))

/** One choice in the ledger: what the player signed (and that stands), or turned down where history signed. */
export interface LedgerEntry {
  readonly stop: EuropeStop
  readonly index: number
  /**
   * `instead`: a card that changes nothing by itself — the road the union
   * takes if nobody proposes otherwise ("Admit Greece", "Admit them in 2004",
   * "Promise it for later") — weighed against the road not taken at that
   * stop. Without it, the same run is the same run, and the screen said "no
   * change" beside a "Keep Greece out" that saved the euro (QUESTIONS #63).
   */
  readonly kind: 'signed' | 'declined' | 'instead'
  /** The card signed, or history's card turned down (the first, where history signed several). */
  readonly card: ReformCard
  /** `instead`: the card the arm signs in its place. */
  readonly alternative?: ReformCard
  /** How many of history's cards were turned down at once. */
  readonly count: number
  /** The same run without that card (signed), or with history's added (declined). */
  readonly arm: EuropeRun
  /**
   * Signed: without this card the rest of the package fails its vote (an
   * opt-out that brought a government round). What the line then measures is
   * the whole treaty it carried, and the lead says so.
   */
  readonly carried: boolean
  /**
   * History signed the same card at this stop (tester round 6): its effect
   * against "the same road without it" is large, and the same against history
   * is nil, so the line says so, and the total against history never shows it.
   */
  readonly shared?: boolean
}

export interface Gap {
  readonly series: 'jobs' | 'inflation' | 'spread' | 'exit' | 'break' | 'output'
  /** Who: a member of the economy ("Spain"). */
  readonly who: string
  /** The member's id in its economy (founding or euro years); absent for a breakup. */
  readonly id?: string
  /** Below this, an unemployment rate is the amplifier's, not an economy's: half the member's structural rate. */
  readonly floor?: number
  readonly year: number
  readonly yours: number
  readonly theirs: number
  /** How far past its bar: 1 is just over. An exit or a breakup weighs 4 and 5. */
  readonly strength: number
  /** Better on your road. */
  readonly good: boolean
}

export interface TiedLine {
  readonly entry: LedgerEntry
  /** The gap quoted. The line's word (`good`) is the score's, not this gap's sign (tester round 6). */
  readonly gap: Gap
  /** "“Banking union now”, 2008" (signed), "Turning down “The Pact”, 1997" (declined). */
  readonly lead: string
  /** "Spain at 10 % jobless in 2012, not 22 % without it." */
  readonly text: string
  readonly good: boolean
}

// ---------------------------------------------------------------- small helpers

const pct = (value: number): string => {
  const n = Math.round(value)
  return `${n < 0 ? '\u2212' : ''}${Math.abs(n)}\u00a0%`
}
const points = (bp: number): string => (Math.max(0, bp) / 100).toFixed(1)
const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)
const euroName = (id: string): string => capital(HISTORY_MEMBERS.find((m) => m.id === id)?.name ?? id)
const foundingName = (id: string): string => capital(FOUNDING_MEMBERS.find((m) => m.id === id)?.name ?? id)
const polityName = (id: PolityId): string => capital(POLITIES.find((p) => p.id === id)?.name ?? id)

const stopById = (id: string): EuropeStop | undefined => STOPS.find((s) => s.id === id)
const moves = (card: ReformCard): boolean =>
  card.raise !== undefined || card.cap !== undefined || card.found !== undefined || card.adoptsMajority === true || card.social !== undefined

/** A card that changes nothing by itself: signing it is signing the road the union takes anyway. */
export const inert = (card: ReformCard): boolean =>
  !moves(card) &&
  card.optOuts === undefined &&
  card.refuseEuro === undefined &&
  card.refuseEntry === undefined &&
  card.admitAt === undefined &&
  card.depart === undefined &&
  card.kind !== 'nothing'

/** A small cache: the same arm is asked for on every screen of a stop. */
const CACHE = new Map<string, EuropeResult>()
const keyOf = (run: EuropeRun, lastYear: number): string => `${run.seed}|${startOf(run)}|${lastYear}|${JSON.stringify(run.decisions)}`
export function played(run: EuropeRun, lastYear: number = LAST_YEAR): EuropeResult {
  const key = keyOf(run, lastYear)
  const hit = CACHE.get(key)
  if (hit !== undefined) return hit
  const result = playEurope(run, lastYear)
  if (CACHE.size > 400) CACHE.delete(CACHE.keys().next().value!)
  CACHE.set(key, result)
  return result
}

/** `scoreOfRun` on the cached road (to 2024, and the years after it). */
function scoreOf(run: EuropeRun): number {
  return scoreOfResult(played(run), run.seed)
}

/** `scorePartsOf` on the cached road. */
function partsOf(run: EuropeRun): ScoreParts {
  const result = played(run)
  const early = result.founding?.outcome
  const euro = result.outcome
  const output = (early?.outputLost ?? 0) + euro.outputLost
  const jobs = 0.5 * ((early?.excessUnemployment ?? 0) + euro.excessUnemployment)
  const prices = 0.5 * ((early?.inflationCost ?? 0) + euro.inflationCost)
  const trade = -(early?.tradeGain ?? 0) - euro.tradeGain - admittedGain(euro)
  const total = roadVerdict(result) + (result.founding?.verdict ?? 0)
  return { output, jobs, prices, trade, other: total - output - jobs - prices - trade, future: futureOf(result, run.seed).cost }
}

const VIEWS = new Map<string, StopView | null>()
/** The stop as it opened for a decision: the run before it, opened. */
function viewBefore(run: EuropeRun, index: number): StopView | null {
  const before: EuropeRun = { ...run, decisions: run.decisions.slice(0, index) }
  const key = keyOf(before, -1)
  if (VIEWS.has(key)) return VIEWS.get(key) ?? null
  const view = nextStop(before)
  if (VIEWS.size > 400) VIEWS.delete(VIEWS.keys().next().value!)
  VIEWS.set(key, view)
  return view
}

/** Whether a signed card's reform stands on the run: it passed (perhaps at the second vote), or went to no vote. */
function stands(run: EuropeRun, result: EuropeResult, index: number, card: ReformCard): boolean {
  // An opt-out goes to the vote with its package, and stands if the package passed.
  if (!moves(card)) return card.optOuts === undefined || passedAt(run, result, index) === true
  const { proposalOf, foundingOf } = proposalsOf(run.decisions)
  const stop = stopById(run.decisions[index]!.stop)!
  const own = stop.year < 1991 ? (foundingOf[index] ?? -1) : (proposalOf[index] ?? -1)
  if (own === -1) return false
  const steps: ReadonlyArray<{ index: number; passed: boolean; parts?: readonly string[]; laws?: readonly string[]; decreed?: readonly string[] }> = stop.year < 1991 ? (result.founding?.steps ?? []) : result.steps
  return steps.some((s) => s.index === own && ((s.passed && (s.parts === undefined || s.parts.includes(card.id))) || (s.laws?.includes(card.id) ?? false) || (s.decreed?.includes(card.id) ?? false)))
}

/**
 * What a decision left standing on a played road, as one key (QUESTIONS #69): every vote its package met
 * (first and second, passed or not, what stood as a law, the opt-outs granted), and the cards that change the
 * road without a vote (an entry refused, a member pushed out). Two decisions with the same key leave the same
 * road: "Another answer to the no" when no no was said, or when both answers led to the same second vote,
 * was the same road under two names (tester round 8).
 */
export function stoodKey(run: EuropeRun, index: number): string {
  const result = played(run)
  const decision = run.decisions[index]
  if (decision === undefined) return ''
  const stop = stopById(decision.stop)
  if (stop === undefined) return ''
  const { proposalOf, foundingOf } = proposalsOf(run.decisions)
  const own = stop.year < 1991 ? (foundingOf[index] ?? -1) : (proposalOf[index] ?? -1)
  const steps: ReadonlyArray<{ index: number; attempt: number; passed: boolean; parts?: readonly string[]; laws?: readonly string[]; granted: readonly string[] }> =
    stop.year < 1991 ? (result.founding?.steps ?? []) : result.steps
  const votes = own === -1 ? [] : steps.filter((st) => st.index === own).map((st) => `${st.attempt}:${st.passed}:${[...(st.parts ?? [])].sort().join('+')}:${[...(st.laws ?? [])].sort().join('+')}:${[...st.granted].sort().join('+')}`)
  const unvoted = cardsOf(stop)
    .filter((c) => decision.cards.includes(c.id) && !moves(c) && !inert(c) && c.optOuts === undefined && c.kind !== 'nothing')
    .map((c) => c.id)
    .sort()
  return `${votes.join('|')}#${unvoted.join('+')}`
}

/** The cards of a decision that did not stand on the run: refused at the vote (and not saved by a second one). */
export function refusedCards(run: EuropeRun, index: number): ReformCard[] {
  const decision = run.decisions[index]
  const stop = decision === undefined ? undefined : stopById(decision.stop)
  if (decision === undefined || stop === undefined) return []
  const result = played(run)
  return cardsOf(stop).filter((c) => decision.cards.includes(c.id) && moves(c) && !stands(run, result, index, c))
}

/** Whether the first vote at that decision's stop passed on the run (null: nothing went to a vote there). */
function passedAt(run: EuropeRun, result: EuropeResult, index: number): boolean | null {
  const { proposalOf, foundingOf } = proposalsOf(run.decisions)
  const stop = stopById(run.decisions[index]!.stop)!
  const own = stop.year < 1991 ? (foundingOf[index] ?? -1) : (proposalOf[index] ?? -1)
  if (own === -1) return null
  const steps: ReadonlyArray<{ index: number; attempt: number; passed: boolean }> = stop.year < 1991 ? (result.founding?.steps ?? []) : result.steps
  return steps.find((s) => s.index === own && s.attempt === 0)?.passed ?? null
}

// ---------------------------------------------------------------- the ledger

/**
 * What the player chose, as the ledger keeps it: each signed card that
 * stands, and at each stop where the player left out cards history signed
 * (and that were on the table), one entry for turning them down.
 */
export function ledgerOf(run: EuropeRun, onlyStop: string | null = null): LedgerEntry[] {
  const result = played(run)
  const out: LedgerEntry[] = []
  run.decisions.forEach((decision, index) => {
    const stop = stopById(decision.stop)
    if (stop === undefined || (onlyStop !== null && stop.id !== onlyStop)) return
    const signed = cardsOf(stop).filter((c) => decision.cards.includes(c.id) && c.kind !== 'nothing')
    const view = viewBefore(run, index)
    const opened = view !== null && view.stop.id === stop.id ? view : null
    const onTable = opened === null ? [] : cardsOn(opened).filter((c) => cardAvailable(c, opened.standing, opened.founding, opened.state))
    const withCards = (cards: readonly string[], onRefusal?: EuropeRun['decisions'][number]['onRefusal']): EuropeRun => ({
      ...run,
      decisions: run.decisions.map((d, j) => (j === index ? { ...d, cards: cards.length === 0 ? ['nothing'] : [...cards], onRefusal: d.onRefusal ?? onRefusal ?? 'revote' } : d)),
    })
    const mine = decision.cards.filter((id) => id !== 'nothing')
    // History's cards on the table that the player left out (QUESTIONS #61).
    const record = opened === null ? null : historyDecision(stop, opened.facts)
    const turned = record === null ? [] : cardsOf(stop).filter((c) => record.cards.includes(c.id) && c.kind !== 'nothing' && onTable.some((o) => o.id === c.id) && !decision.cards.includes(c.id))
    const swapped = new Set<string>()
    for (const card of signed) {
      if (!stands(run, result, index, card)) continue
      // One card chosen over history's in the same "Pick one": one entry, against history's card.
      // "Aids to farm incomes" read Better against guaranteed prices and Worse against no CAP at
      // once, on one screen (tester round 5, QUESTIONS #63).
      const rival = card.group === undefined ? undefined : turned.find((h) => h.group === card.group)
      if (rival !== undefined) {
        swapped.add(rival.id)
        out.push({ stop, index, kind: 'instead', card, alternative: rival, count: 1, arm: withCards(toggleCard(stop, mine, rival.id), record?.onRefusal), carried: false })
        continue
      }
      if (inert(card)) {
        // A card that only keeps the road: against the road not taken at this stop, the
        // alternative that moves the score most (in its "Pick one" if it has one). Political
        // union is no alternative to a card that changes nothing: it is on every table.
        const grouped = card.group !== undefined && onTable.some((o) => o.group === card.group && o.id !== card.id)
        const pool = onTable.filter((c) => c.id !== card.id && c.kind !== 'nothing' && c.kind !== 'union' && !inert(c) && (!grouped || c.group === card.group))
        let best: { alt: ReformCard; arm: EuropeRun; weight: number } | null = null
        const score = scoreOf(run)
        for (const alt of pool) {
          // An alternative already signed beside it is no road not taken (toggling it would drop it).
          if (mine.includes(alt.id)) continue
          const arm = withCards(toggleCard(stop, mine.filter((id) => id !== card.id), alt.id))
          const weight = Math.abs(scoreOf(arm) - score)
          if (best === null || weight > best.weight) best = { alt, arm, weight }
        }
        if (best !== null) {
          if (turned.some((h) => h.id === best.alt.id)) swapped.add(best.alt.id)
          out.push({ stop, index, kind: 'instead', card, alternative: best.alt, count: 1, arm: best.arm, carried: false })
        }
        continue
      }
      const rest = mine.filter((id) => id !== card.id)
      const arm = withCards(rest)
      const carried = (moves(card) || card.optOuts !== undefined) && passedAt(run, result, index) === true && passedAt(arm, played(arm), index) === false
      const shared = record !== null && record.cards.includes(card.id)
      out.push({ stop, index, kind: 'signed', card, count: 1, arm, carried, ...(shared ? { shared } : {}) })
    }
    const left = turned.filter((c) => !swapped.has(c.id))
    if (left.length === 0 || record === null) return
    let cards = [...mine]
    for (const card of left) cards = toggleCard(stop, cards, card.id)
    // History's card changes nothing by itself, and adding it displaced nothing: the same road, not a choice.
    const effective = (ids: readonly string[]): string =>
      cardsOf(stop)
        .filter((c) => ids.includes(c.id) && !inert(c) && c.kind !== 'nothing')
        .map((c) => c.id)
        .sort()
        .join('+')
    if (effective(cards) === effective(mine)) return
    // One road not taken, said once: "Vote by majority" against no vote and "Turning down the veto"
    // were the same arm.
    if (out.some((e) => e.index === index && effective(e.arm.decisions[index]!.cards) === effective(cards))) return
    out.push({ stop, index, kind: 'declined', card: left[0]!, count: left.length, arm: withCards(cards, record.onRefusal), carried: false })
  })
  return out
}

// ---------------------------------------------------------------- the gaps

/**
 * The strongest gap between two roads, from `from` to `to`, among the readings
 * the years' screen shows, and output per head before 1999. Past 2024 (`to`
 * up to 2040, with the run's `seed`), the years after the last stop
 * (`futureOf`): read only where nothing passes its bar by 2024.
 */
export function strongestGap(
  yours: EuropeResult,
  arm: EuropeResult,
  from: number,
  to: number,
  seed: string | null = null,
  want: boolean | null = null,
  accept: ((gap: Gap) => boolean) | null = null,
): Gap | null {
  const shown = gapWithin(yours.founding?.outcome ?? null, arm.founding?.outcome ?? null, yours.outcome, arm.outcome, from, Math.min(to, LAST_YEAR), want, accept)
  if (shown !== null || seed === null || to <= LAST_YEAR) return shown
  return gapWithin(null, null, futureOf(yours, seed).outcome, futureOf(arm, seed).outcome, Math.max(from, LAST_YEAR + 1), Math.min(to, FUTURE_LAST), want, accept)
}

/**
 * The gap a line quotes for a choice whose score moved (tester round 6: "A
 * smaller core" read "much better" on its card and "Worse" after, because the
 * line's sign was one country's gap and the card's was the score). The sign
 * is the score's; the gap quoted agrees with it where one does, and where
 * only gaps against it pass their bar, the strongest is quoted as its price
 * (or, for a choice that lost, its one gain).
 */
export function signedGap(yours: EuropeResult, arm: EuropeResult, from: number, to: number, seed: string | null, score: number): { readonly gap: Gap | null; readonly against: boolean } {
  if (Math.abs(score) < SCORE_WORD.little) return { gap: strongestGap(yours, arm, from, to, seed), against: false }
  const good = score > 0
  const agreeing = strongestGap(yours, arm, from, to, seed, good)
  if (agreeing !== null) return { gap: agreeing, against: false }
  const other = strongestGap(yours, arm, from, to, seed, !good)
  return { gap: other, against: other !== null }
}

function gapWithin(
  early: FoundingOutcome | null,
  earlyArm: FoundingOutcome | null,
  euroYours: HistoryOutcome,
  euroArm: HistoryOutcome,
  from: number,
  to: number,
  want: boolean | null = null,
  accept: ((gap: Gap) => boolean) | null = null,
): Gap | null {
  let best: Gap | null = null
  const offer = (gap: Gap): void => {
    if (!quotable(gap) || (want !== null && gap.good !== want) || (accept !== null && !accept(gap))) return
    if (best === null || gap.strength > best.strength) best = gap
  }
  // Output per head: what trade, the CAP and enlargement move (to 1998, the founding economy's end), member or not.
  for (const year of (early?.years ?? []).filter((y) => y.year >= from && y.year <= Math.min(to, 1998))) {
    const other = earlyArm?.years.find((y) => y.year === year.year)
    if (other === undefined) continue
    for (const m of year.members) {
      const a = other.members.find((x) => x.id === m.id)
      if (a === undefined || a.income <= 0) continue
      const rel = Math.round((m.income / a.income - 1) * 100)
      if (Math.abs(rel) >= BARS.output) offer({ series: 'output', id: m.id, who: foundingName(m.id), year: year.year, yours: m.income, theirs: a.income, strength: Math.abs(rel) / BARS.output, good: rel > 0 })
    }
  }
  // The founding economy, as the years' screen draws it (to 1990).
  for (const year of (early?.years ?? []).filter((y) => y.year >= from && y.year <= Math.min(to, 1990))) {
    const other = earlyArm?.years.find((y) => y.year === year.year)
    if (other === undefined) continue
    for (const m of year.members) {
      const a = other.members.find((x) => x.id === m.id)
      if (a === undefined || !m.member || !a.member) continue
      const jobs = Math.round(m.unemployment) - Math.round(a.unemployment)
      if (Math.abs(jobs) >= BARS.jobs)
        offer({ series: 'jobs', id: m.id, who: foundingName(m.id), year: year.year, yours: m.unemployment, theirs: a.unemployment, strength: Math.abs(jobs) / BARS.jobs, good: jobs < 0, floor: (FOUNDING_MEMBERS.find((f) => f.id === m.id)?.natural ?? 2) / 2 })
      const prices = Math.round(m.inflation) - Math.round(a.inflation)
      if (Math.abs(prices) >= BARS.inflation)
        offer({ series: 'inflation', id: m.id, who: foundingName(m.id), year: year.year, yours: m.inflation, theirs: a.inflation, strength: Math.abs(prices) / BARS.inflation, good: prices < 0 })
    }
  }
  // The euro years' economy.
  for (const year of euroYours.years.filter((y) => y.year >= from && y.year <= to)) {
    const other = euroArm.years.find((y) => y.year === year.year)
    if (other === undefined) continue
    if (year.broken !== other.broken) {
      offer({ series: 'break', who: 'the euro', year: year.year, yours: year.broken ? 1 : 0, theirs: other.broken ? 1 : 0, strength: 5, good: !year.broken })
      continue
    }
    for (const m of year.members) {
      if (m.id === 'rest') continue
      const a = other.members.find((x) => x.id === m.id)
      if (a === undefined) continue
      if (m.exited !== a.exited && m.joined && a.joined) {
        offer({ series: 'exit', id: m.id, who: euroName(m.id), year: year.year, yours: m.exited ? 1 : 0, theirs: a.exited ? 1 : 0, strength: 4, good: !m.exited })
        continue
      }
      if (!m.inArea || !a.inArea) continue
      const jobs = Math.round(m.unemployment) - Math.round(a.unemployment)
      if (Math.abs(jobs) >= BARS.jobs)
        offer({ series: 'jobs', id: m.id, who: euroName(m.id), year: year.year, yours: m.unemployment, theirs: a.unemployment, strength: Math.abs(jobs) / BARS.jobs, good: jobs < 0, floor: (HISTORY_MEMBERS.find((h) => h.id === m.id)?.naturalUnemployment ?? 4) / 2 })
      const spread = m.spread - a.spread
      // Spreads are read over Germany: Germany's own figure is no gap (tester round 12: "Germany borrows at 3.1 points over Germany").
      if (m.id !== 'de' && Math.abs(spread) >= BARS.spreadBp && Math.max(m.spread, a.spread) >= 200)
        offer({ series: 'spread', id: m.id, who: euroName(m.id), year: year.year, yours: m.spread, theirs: a.spread, strength: Math.abs(spread) / BARS.spreadBp, good: spread < 0 })
      const prices = Math.round(m.inflation) - Math.round(a.inflation)
      if (Math.abs(prices) >= BARS.inflation)
        offer({ series: 'inflation', id: m.id, who: euroName(m.id), year: year.year, yours: m.inflation, theirs: a.inflation, strength: Math.abs(prices) / BARS.inflation, good: prices < 0 })
    }
  }
  return best
}

/**
 * Whether a gap's two figures can be quoted. Build Europe enlarges the
 * player's departure from history (×2, QUESTIONS #54), and far from the
 * record that reads as deflation of 4 % or unemployment of 1 %: the
 * direction is the model's, the level is the amplifier's; so is a borrowing
 * cost past the record's widest. Such a pair is not
 * quoted as a consequence (QUESTIONS #61); the next strongest gap is.
 */
/** 1.25 × the record's worst jobless year in the model's members (Greece 2013, 27.5 %). */
const JOBS_QUOTABLE = 34

const SPREAD_RECORD: Readonly<Record<string, number>> = { it: 400, es: 435, gr: 2100 }

function quotable(gap: Gap): boolean {
  // Above a quarter over the record's worst year (Greece, 27.5 % in 2013, docs/EURO.md) a jobless rate is the
  // amplifier's level, not a figure to quote (tester round 7's random roads: "Spain at 52 % jobless").
  if (gap.series === 'jobs') return Math.min(gap.yours, gap.theirs) >= (gap.floor ?? 2) && Math.max(gap.yours, gap.theirs) <= JOBS_QUOTABLE
  if (gap.series === 'inflation') return Math.min(gap.yours, gap.theirs) >= 0
  // Past twice a member's widest on record (docs/EURO.md: Italy about 400 bp in 2012, Spain 435, Greece 2,100) the
  // level is the amplifier's (tester round 7: "Italy borrows at 18.0 points over Germany in 2012").
  if (gap.series === 'spread') return Math.max(gap.yours, gap.theirs) <= 2 * (SPREAD_RECORD[gap.id ?? ''] ?? 450)
  return true
}

/** The first year of an exit or a breakup on whichever road has it, to name the year it happens. */
function firstYear(result: EuropeResult, gap: Gap): number {
  const id = HISTORY_MEMBERS.find((m) => capital(m.name) === gap.who)?.id
  const year = result.outcome.years.find((y) => (gap.series === 'break' ? y.broken : y.members.some((m) => m.id === id && m.exited)))
  return year?.year ?? gap.year
}

/** "Germany’s", "the Netherlands’". */
const possessive = (who: string): string => (/s$/.test(who) ? `${who}’` : `${who}’s`)

/** A plural name takes a plural verb: "the Baltic states borrow", not "borrows" (tester round 5). */
const plural = (who: string): boolean => /states$/i.test(who)
const verb = (who: string, one: string, many: string): string => (plural(who) ? many : one)

/** "in 2013", or past the last stop "in 2031, after the last stop": years the screens never ran. */
const when = (year: number): string => (year > LAST_YEAR ? `in ${year}, after the last stop` : `in ${year}`)

/** What the other road is called: "without it" (signed), "with it" (declined), "the other way" (instead). */
function otherOf(kind: LedgerEntry['kind']): string {
  return kind === 'signed' ? 'without it' : kind === 'declined' ? 'with it' : 'the other way'
}

/**
 * The clause after the lead: what the gap is, against the other road. Where
 * the union has no single currency, an exit or a breakup is the union's, not
 * "the euro's" (tester round 5: a Europe without the euro still talked of it).
 */
function gapText(gap: Gap, kind: LedgerEntry['kind'] | { readonly other: string }, yours: EuropeResult, arm: EuropeResult): string {
  const other = typeof kind === 'string' ? otherOf(kind) : kind.other
  const money = (result: EuropeResult): boolean => result.outcome.years.some((y) => y.currency === 'euro')
  const thing = money(yours) || money(arm) ? 'the euro' : 'the union'
  switch (gap.series) {
    case 'jobs':
      return `${gap.who} at ${pct(gap.yours)} jobless ${when(gap.year)}, not ${pct(gap.theirs)} ${other}.`
    case 'inflation':
      return `${gap.who} at ${pct(gap.yours)} inflation ${when(gap.year)}, not ${pct(gap.theirs)} ${other}.`
    case 'spread':
      return `${gap.who} ${verb(gap.who, 'borrows', 'borrow')} at ${points(gap.yours)} points over Germany ${when(gap.year)}, not ${points(gap.theirs)} ${other}.`
    case 'output': {
      const rel = Math.round((gap.yours / gap.theirs - 1) * 100)
      return `${possessive(gap.who)} output per head ${Math.abs(rel)}\u00a0% ${rel > 0 ? 'higher' : 'lower'} ${when(gap.year)} than ${other}.`
    }
    case 'exit': {
      const [stay, leave, it] = plural(gap.who) ? ['stay', 'leave', 'they'] : ['stays', 'leaves', 'it']
      return gap.good
        ? `${gap.who} ${stay} in ${thing}; ${other}, ${it} ${leave} in ${firstYear(arm, gap)}.`
        : `${gap.who} ${leave} ${thing} in ${firstYear(yours, gap)}; ${other}, ${it} ${stay}.`
    }
    case 'break': {
      // A road without the euro cannot "hold" it (tester round 7: "The euro holds; with it, it breaks apart in 2013"
      // on a road that refused it): it is the other road's euro that breaks, or holds.
      // "With history's choice, it breaks apart in 2022" (round-11 strategist): the euro held in history; a breakup on
      // history's road is this run's votes and the model's, and said so (QUESTIONS #76).
      const real = /history/.test(other) ? ' in the model (in history it held)' : ''
      if (gap.good && !money(yours)) return `There is no euro to break; ${other}, it breaks apart in ${firstYear(arm, gap)}${real}.`
      if (!gap.good && !money(arm)) return `${capital(thing)} breaks apart in ${firstYear(yours, gap)}; ${other}, there is none to break.`
      return gap.good ? `${thing} holds; ${other}, it breaks apart in ${firstYear(arm, gap)}${real}.` : `${thing} breaks apart in ${firstYear(yours, gap)}; ${other}, it holds.`
    }
  }
}

/** "“Banking union now”, 2008", "Turning down “The Pact”, 1997", "“Admit Greece”, 2001, rather than “Keep Greece out”". */
export function leadOf(entry: LedgerEntry): string {
  const name = `“${entry.card.label}”`
  if (entry.kind === 'signed') return entry.carried ? `${name}, which carried the ${entry.stop.year} treaty` : entry.shared === true ? `${name}, ${entry.stop.year}, as history did` : `${name}, ${entry.stop.year}`
  if (entry.kind === 'instead') return `${name}, ${entry.stop.year}, rather than “${entry.alternative?.label ?? 'the other road'}”`
  return entry.count > 1 ? `Turning down history’s choice, ${entry.stop.year}` : `Turning down ${name}, ${entry.stop.year}`
}

/** "Its price: …" where the gap goes against the choice's score: the sign is the score's, the cost still said. */
const againstWord = (good: boolean): string => (good ? 'its price' : 'its one gain')

function lineOf(entry: LedgerEntry, gap: Gap, yours: EuropeResult, arm: EuropeResult, score: number, against: boolean): TiedLine {
  const good = Math.abs(score) >= SCORE_WORD.little ? score > 0 : gap.good
  const text = gapText(gap, entry.kind, yours, arm)
  return { entry, gap, lead: leadOf(entry), text: against ? `${capital(againstWord(good))}: ${text}` : capital(text), good }
}

/**
 * The years' screen from `from` to `to`: the one or two strongest gaps the
 * player's earlier choices make in those years, each tied to its choice. A
 * choice made at the stop these years follow counts too: its first effects
 * land here. Played on the run as decided so far.
 */
export function tiedBackLines(run: EuropeRun, from: number, to: number, limit = 2): TiedLine[] {
  return fresh(gapsOver(run, from, to), seenBefore(run), limit)
}

/** Every choice's strongest gap from `from` (or its own date, if later) to `to`, unranked. */
function gapsOver(run: EuropeRun, from: number, to: number): TiedLine[] {
  const yours = played(run)
  const found: TiedLine[] = []
  for (const entry of ledgerOf(run)) {
    // A card that carried its treaty has the treaty's effect: the treaty's own cards tell it later.
    if (entry.stop.year > to || entry.carried) continue
    const arm = played(entry.arm)
    const score = scoreOf(entry.arm) - scoreOf(run)
    const { gap, against } = signedGap(yours, arm, Math.max(from, entry.stop.effective ?? entry.stop.year), to, null, score)
    if (gap !== null) found.push(lineOf(entry, gap, yours, arm, score, against))
  }
  return found
}

const keyOfEntry = (entry: LedgerEntry): string => `${entry.stop.id}|${entry.card.id}|${entry.kind}`

/**
 * The choices the years' screen before this one named: the run without its
 * last decision, over the years that led to it. One level only (that screen's
 * own exclusions are not replayed), so a reload costs one screen, not twenty.
 */
function seenBefore(run: EuropeRun): Set<string> {
  const years = run.decisions.map((d) => stopById(d.stop)?.year ?? 0)
  if (years.length < 2) return new Set()
  const before: EuropeRun = { ...run, decisions: run.decisions.slice(0, -1) }
  return new Set(strongest(gapsOver(before, years.at(-2)!, years.at(-1)! - 1), 2).map((line) => keyOfEntry(line.entry)))
}

/**
 * The strongest lines, choices not named on the screen before first: the
 * euro of 1992 is the strongest gap on most screens of a road that signed
 * it, and a line said on every screen stops being read. If every choice with
 * a gap was named just before, the strongest is said again.
 */
function fresh(lines: readonly TiedLine[], seen: ReadonlySet<string>, limit: number): TiedLine[] {
  const out = strongest(lines.filter((line) => !seen.has(keyOfEntry(line.entry))), limit)
  return out.length > 0 ? out : strongest(lines, 1)
}

/** The strongest lines, one per choice and at most one per country and reading. */
function strongest(lines: readonly TiedLine[], limit: number): TiedLine[] {
  const out: TiedLine[] = []
  for (const line of [...lines].sort((a, b) => b.gap.strength - a.gap.strength || a.entry.stop.year - b.entry.stop.year)) {
    if (out.some((o) => o.entry === line.entry || (o.gap.who === line.gap.who && o.gap.series === line.gap.series))) continue
    out.push(line)
    if (out.length >= limit) break
  }
  return out
}

/**
 * At a crisis stop from 1999, before the response is chosen: the strongest
 * gap an earlier choice makes in the crisis ahead (the stop's year and the
 * three after, as the moment's plate reads it, nothing added here), a
 * choice the years just run did not name first.
 */
export function momentTieBack(run: EuropeRun, view: StopView): TiedLine | null {
  if (!view.stop.crisis || view.stop.year < 1999) return null
  const to = Math.min(view.stop.year + 3, LAST_YEAR)
  const last = stopById(run.decisions.at(-1)?.stop ?? '')?.year
  const seen = last === undefined ? new Set<string>() : new Set(tiedBackLines(run, last, view.stop.year - 1).map((line) => keyOfEntry(line.entry)))
  // Nor the choice the last crisis's moment named (one level, as `seenBefore`).
  const previous = run.decisions.length === 0 ? null : stopById(run.decisions.at(-1)!.stop)
  if (previous !== null && previous !== undefined && previous.crisis && previous.year >= 1999) {
    const before: EuropeRun = { ...run, decisions: run.decisions.slice(0, -1) }
    const said = strongest(gapsOver(before, previous.year + 1, Math.min(previous.year + 3, LAST_YEAR)), 1)[0]
    if (said !== undefined) seen.add(keyOfEntry(said.entry))
  }
  // The crisis ahead: from the year after the stop, so the line is news the years have not told.
  return fresh(gapsOver(run, view.stop.year + 1, to), seen, 1)[0] ?? null
}

// ---------------------------------------------------------------- the immediate reaction

export interface SupportGap {
  readonly polity: PolityId
  readonly who: string
  readonly change: number
}

export interface ImmediateLine {
  readonly entry: LedgerEntry
  readonly lead: string
  /** The economy's strongest gap to 2024, if one passes its bar. */
  readonly gap: Gap | null
  /** The support it moved at once, in the country where it moved most, if past its bar. */
  readonly support: SupportGap | null
  /** "Support in Germany +3; Spain at 10 % jobless in 2012, not 22 % without it." */
  readonly text: string
  readonly good: boolean
  /** The 2024 score's change from this choice (positive: better), for ranking. */
  readonly score: number
}

const supportAt = (result: EuropeResult, year: number): Partial<Record<PolityId, number>> =>
  ((year < 1991 && result.founding !== null ? result.founding.support : result.support).find((s) => s.year === year)?.support ?? {})

/** The score part a choice moved most, in words: what the score line says it did. */
const PART_WORDS: Readonly<Record<keyof ScoreParts, readonly [string, string]>> = {
  output: ['less output lost', 'more output lost'],
  jobs: ['fewer out of work', 'more out of work'],
  prices: ['steadier prices', 'dearer prices'],
  trade: ['more gained from the market', 'less gained from the market'],
  // "Long run, much worse: sovereignty given up" read as a tautology (round-11 strategist): the score's price on it,
  // and that nothing in jobs, prices or trade made up for it (QUESTIONS #76). The part also holds exits and a breakup.
  other: ['less sovereignty given up or fewer exits, which the score prices', 'the score’s price on sovereignty given up or exits, with no gain in jobs, prices or trade to match'],
  future: ['the shocks after 2024 cushioned', 'the shocks after 2024 harder'],
}

/**
 * Where no reading passes its bar: the score to 2040, in the cards' words,
 * with the part that moved most. Null below the cards' "a little".
 */
function scoreClause(run: EuropeRun, arm: EuropeRun): string | null {
  const gain = scoreOf(arm) - scoreOf(run)
  if (Math.abs(gain) < SCORE_WORD.little) return null
  const mine = partsOf(run)
  const theirs = partsOf(arm)
  const keys = Object.keys(mine) as Array<keyof ScoreParts>
  // Lower is better: a part is a gain where the other road pays more of it.
  const lead = [...keys].sort((a, b) => Math.sign(gain) * ((theirs[b] - mine[b]) - (theirs[a] - mine[a])))[0]!
  const much = Math.abs(gain) >= SCORE_WORD.much ? 'much ' : 'a little '
  const word = PART_WORDS[lead][gain > 0 ? 0 : 1]
  return `long run, ${much}${gain > 0 ? 'better' : 'worse'}: ${word}`
}

/**
 * The effect screen of the stop just decided: for each choice made there
 * (each signed card that stands, turning history down, and a card that only
 * keeps the road against the road not taken), what moved because of it: the
 * support at once, the economy to 2024 (to 2040 where nothing moves before),
 * and where no reading passes its bar, the score in words (QUESTIONS #63: a
 * choice said to change nothing was then credited +6 on the final screen).
 * At most `limit`, the strongest first.
 */
export function immediateLines(run: EuropeRun, stopId: string, limit = 2): ImmediateLine[] {
  const yours = played(run)
  const stop = stopById(stopId)
  if (stop === undefined) return []
  const mine = scoreOf(run)
  const out: ImmediateLine[] = []
  const nextYear = viewBefore(run, run.decisions.length)?.stop.year ?? Number.POSITIVE_INFINITY
  for (const entry of ledgerOf(run, stopId)) {
    const arm = played(entry.arm)
    const score = scoreOf(entry.arm) - mine
    const { gap, against } = signedGap(yours, arm, entry.card.effective ?? stop.effective ?? stop.year, FUTURE_LAST, run.seed, score)
    const now = supportAt(yours, stop.year + 1)
    const then = supportAt(arm, stop.year + 1)
    let support: SupportGap | null = null
    for (const id of Object.keys(now) as PolityId[]) {
      const change = Math.round((now[id] ?? 0) - (then[id] ?? now[id] ?? 0))
      if (Math.abs(change) >= BARS.support && (support === null || Math.abs(change) > Math.abs(support.change))) support = { polity: id, who: polityName(id), change }
    }
    const scored = gap === null || against ? scoreClause(run, entry.arm) : null
    if (gap === null && support === null && scored === null) continue
    const parts: string[] = []
    if (support !== null) parts.push(`support in ${support.who} ${support.change > 0 ? '+' : '\u2212'}${Math.abs(support.change)}`)
    if (scored !== null) parts.push(scored)
    const good = Math.abs(score) >= SCORE_WORD.little ? score > 0 : gap !== null ? gap.good : (support?.change ?? 0) > 0
    // A year past the next stop depends on what is signed there: said, so that a later screen quoting
    // the same year with a different figure is not a contradiction (tester round 6: Germany 5 %, then 3 %).
    const later = gap !== null && gap.year >= nextYear ? ', if nothing more is signed' : ''
    if (gap !== null) parts.push(`${against ? `${againstWord(good)}: ` : ''}${gapText(gap, entry.kind, yours, arm).replace(/\.$/, '')}${later}`)
    out.push({
      entry,
      lead: leadOf(entry),
      gap,
      support,
      text: `${capital(parts.join('; '))}.`,
      good,
      score,
    })
  }
  // Two cards of one package can carry the same gap (an opt-out without which the treaty fails): said once.
  const said = new Set<string>()
  return out
    .sort((a, b) => (b.gap?.strength ?? 0) - (a.gap?.strength ?? 0) || Math.abs(b.score) - Math.abs(a.score))
    .filter((line) => {
      const key = line.gap === null ? `support:${line.entry.card.id}` : `${line.gap.who}|${line.gap.series}|${line.gap.year}|${line.gap.yours.toFixed(2)}`
      if (said.has(key)) return false
      said.add(key)
      return true
    })
    .slice(0, limit)
}

/**
 * The choices that counted, for the final screen: every entry of the ledger,
 * weighed on the score to 2040 against the same arm the effect screen and the
 * years' lines used, so one choice has one number everywhere (tester round 5:
 * "A smaller core" saved the euro on its own screen and was missing here;
 * history's own Maastricht package read −13 "against history's choice",
 * for the cohesion funds left out). A card that carried its treaty is
 * weighed with it, not alone.
 */
export function countedChoices(run: EuropeRun, limit = 3): WeighedChoice[] {
  const mine = scoreOf(run)
  const mineParts = partsOf(run)
  const out: WeighedChoice[] = []
  for (const entry of ledgerOf(run)) {
    if (entry.carried) continue
    const theirs = partsOf(entry.arm)
    const points = scoreOf(entry.arm) - mine
    const parts: ScoreParts = {
      output: theirs.output - mineParts.output,
      jobs: theirs.jobs - mineParts.jobs,
      prices: theirs.prices - mineParts.prices,
      trade: theirs.trade - mineParts.trade,
      other: theirs.other - mineParts.other,
      future: theirs.future - mineParts.future,
    }
    const label =
      entry.kind === 'signed'
        ? entry.card.label
        : entry.kind === 'instead'
          ? `${entry.card.label}, not \u201c${entry.alternative?.label ?? ''}\u201d`
          : entry.count > 1
            ? 'Turning down history\u2019s choice'
            : `Turning down \u201c${entry.card.label}\u201d`
    // A choice that decided whether the euro held or a member stayed is never left off the list:
    // "A smaller core" was called decisive on its own screen and missing from the final one
    // (tester round 5, QUESTIONS #63).
    // Judged as on the choice's own screen: the road up to that stop, with and without it.
    const upTo = (r: EuropeRun): EuropeRun => ({ ...r, decisions: r.decisions.slice(0, entry.index + 1) })
    const gap = strongestGap(played(upTo(run)), played(upTo(entry.arm)), entry.card.effective ?? entry.stop.effective ?? entry.stop.year, FUTURE_LAST, run.seed)
    const fate = gap !== null && (gap.series === 'break' || gap.series === 'exit')
    out.push({ stop: entry.stop, cards: [entry.card], points, parts, label, key: `${entry.stop.id}|${entry.kind}|${entry.card.id}`, fate })
  }
  const ranked = out.filter((w) => Math.abs(w.points) >= 0.5 || w.fate === true).sort((a, b) => Math.abs(b.points) - Math.abs(a.points) || a.stop.year - b.stop.year)
  // The fates first, then the heaviest of the rest, `limit` in all (more only if more fates).
  const fates = ranked.filter((w) => w.fate === true)
  const rest = ranked.filter((w) => w.fate !== true).slice(0, Math.max(0, limit - fates.length))
  return [...fates, ...rest].sort((a, b) => Math.abs(b.points) - Math.abs(a.points) || a.stop.year - b.stop.year)
}

// ---------------------------------------------------------------- the crisis fork

export interface ForkOption {
  readonly id: string
  readonly label: string
  /** The fork's reading if it passes: the member's worst jobless rate (%) or worst borrowing cost over Germany (basis points) to the horizon. */
  readonly outcome: number
  /** The chance it passes (1 for a card that goes to no vote). */
  readonly passes: number
  /** The union's support after it, minus now (negative: it costs). */
  readonly support: number
  /**
   * The 2024 score with it, if it passes and nothing is signed after, minus
   * the score with nothing (lower is better: negative is a gain). The
   * economy's part only (`verdict`): what a fork's one reading cannot show,
   * Greece's exit sparing Greece and frightening the rest.
   */
  readonly score: number
  readonly history: boolean
}

export interface CrisisFork {
  readonly horizon: number
  /** The member the fork is read on. */
  readonly who: string
  /**
   * What the bars read: the worst jobless rate, or the worst borrowing cost
   * over Germany, whichever the answers move most past its bar (tester round
   * 7: "9 %" under all five answers in 2008, when what they moved was Greece's
   * borrowing cost).
   */
  readonly series: 'jobs' | 'spread'
  readonly options: readonly ForkOption[]
}

/** A fork's figure as its bar prints it: "9 %" jobless, "5.5 pts" over Germany. */
export function forkFigure(series: CrisisFork['series'], value: number): string {
  return series === 'jobs' ? pct(value) : `${points(value)}\u00a0pts`
}

/** The figure as printed, for telling whether two answers show the same. */
const printed = (series: CrisisFork['series'], value: number): number => (series === 'jobs' ? Math.round(value) : Math.round(Math.max(0, value) / 10))

/**
 * The decisive moment at a crisis stop from 1991 (QUESTIONS #61): each card
 * on the table signed alone, and nothing, read on one scale: the worst
 * jobless rate to the horizon, if it passes, of the member the answers move
 * most. "If it passes" is the road with
 * nothing signed here and the card's architecture in force from its date:
 * the vote is a draw the odds beside it tell, not something the fork hides
 * inside its bar. Null where the answers do not part (`FORK_SCORE`, `BARS.jobs`).
 */
export function crisisFork(view: StopView, run: EuropeRun): CrisisFork | null {
  if (!view.stop.crisis || view.stop.year < 1991 || view.founding !== null) return null
  const stop = view.stop
  const horizon = forkHorizon(stop.year)
  const cards = cardsOn(view).filter((c) => cardAvailable(c, view.standing, view.founding, view.state) && c.kind !== 'union')
  const nothingRun: EuropeRun = { ...run, decisions: [...run.decisions, { stop: stop.id, cards: ['nothing'] }] }
  // Played to 2024: the fork reads the horizon, and the score to 2024 says what each answer costs later.
  const base = played(nothingRun)
  const supportNow = mean(view.state.support)
  // Each member's worst jobless rate and worst borrowing cost to the horizon: keys `es:jobs`, `gr:spread`.
  const peaks = (outcome: HistoryOutcome): Map<string, number> => {
    const out = new Map<string, number>()
    for (const year of outcome.years.filter((y) => y.year >= Math.max(1999, stop.year + 1) && y.year <= horizon)) {
      for (const m of year.members) {
        if (!(m.inArea || m.exited) || m.id === 'rest') continue
        out.set(`${m.id}:jobs`, Math.max(out.get(`${m.id}:jobs`) ?? 0, m.unemployment))
        // A borrowing cost past the record's widest is the amplifier's, not a reading (`quotable`).
        if (m.inArea && m.spread <= 2 * (SPREAD_RECORD[m.id] ?? 450)) out.set(`${m.id}:spread`, Math.max(out.get(`${m.id}:spread`) ?? 0, m.spread))
      }
    }
    return out
  }
  const raw: Array<{ card: ReformCard; peaks: Map<string, number>; passes: number; support: number; score: number }> = []
  for (const card of cards) {
    let outcome: HistoryOutcome
    let choices: HistoryChoices = base.choices
    let passes = 1
    let support = 0
    if (card.kind === 'nothing') {
      outcome = base.outcome
    } else if (moves(card)) {
      const preview = previewOf(view, [card.id])
      if (preview.held.includes(card.id)) continue
      passes = preview.passes
      support = mean({ ...view.state.support, ...Object.fromEntries(preview.odds.map((o) => [o.polity, o.supportAfter])) }) - supportNow
      const standing: Architecture = standingOf(base)
      const from = Math.max(card.effective ?? stop.effective ?? stop.year, stop.year)
      const timeline = [...base.choices.timeline.filter((e) => e.from < from), { from, architecture: applyCards(standing, [card]) }]
      choices = { ...base.choices, timeline }
      outcome = runHistory(choices, HISTORICAL_SHOCKS, LAST_YEAR)
    } else {
      const road = played({ ...run, decisions: [...run.decisions, { stop: stop.id, cards: [card.id] }] })
      outcome = road.outcome
      choices = road.choices
    }
    // The score to 2040: the years after the last stop count, as they do in the run's score (QUESTIONS #63).
    const later = (c: HistoryChoices): number => readFuture(c, run.seed).cost
    raw.push({ card, peaks: peaks(outcome), passes, support, score: verdict(outcome, choices) + later(choices) - verdict(base.outcome, base.choices) - futureOf(base, run.seed).cost })
  }
  // The reading: the member and the figure the answers move most, each in units of its bar (3 points of
  // jobless, 1.5 points of borrowing cost), so the fork shows where the choice bites (tester round 7: the
  // 2008, 2010 and 2012 forks printed one jobless rate under every answer). Ties go to the deepest.
  const keys = [...new Set(raw.flatMap((r) => [...r.peaks.keys()]))].filter((key) => raw.every((r) => r.peaks.has(key)))
  const seriesOf = (key: string): CrisisFork['series'] => (key.endsWith(':spread') ? 'spread' : 'jobs')
  const bar = (key: string): number => (seriesOf(key) === 'jobs' ? BARS.jobs : BARS.spreadBp)
  const spreadOf = (key: string): number => {
    const values = raw.map((r) => r.peaks.get(key)!)
    return (Math.max(...values) - Math.min(...values)) / bar(key)
  }
  const distinct = (key: string): number => new Set(raw.map((r) => printed(seriesOf(key), r.peaks.get(key)!))).size
  const deepest = (key: string): number => Math.max(...raw.map((r) => r.peaks.get(key)!)) / bar(key)
  const chosen = [...keys].filter((key) => distinct(key) > 1).sort((a, b) => spreadOf(b) - spreadOf(a) || deepest(b) - deepest(a))[0]
  if (chosen === undefined) return null
  const series = seriesOf(chosen)
  const who = euroName(chosen.split(':')[0]!)
  const options: ForkOption[] = raw.map((r) => ({
    id: r.card.id,
    label: r.card.label,
    outcome: r.peaks.get(chosen)!,
    passes: r.passes,
    support: r.support,
    score: r.score,
    history: r.card.history === true,
  }))
  if (options.length < 2) return null
  // A real fork: the answers part on the figure shown by its bar. Below it, a fork that printed one
  // figure under every answer offered a choice on a figure the choice does not move: none is drawn,
  // and the keys say what each answer does instead (QUESTIONS #67).
  if (spreadOf(chosen) < 1) return null
  return { horizon, who, series, options }
}

function mean(support: Readonly<Partial<Record<PolityId, number>>>): number {
  let total = 0
  let weight = 0
  for (const p of POLITIES) {
    const value = support[p.id]
    if (value === undefined) continue
    total += value * p.population
    weight += p.population
  }
  return weight === 0 ? 0 : total / weight
}

// ---------------------------------------------------------------- the price on a card

/** Support a card's price must cost a people to read "real", then "heavy" (QUESTIONS #61). */
export const PRICE_STEPS = { real: 3, heavy: 8 } as const

/**
 * A card's price in words, from the same preview as its odds: the people
 * that gives up most support for it ("Price: heavy in Britain"), or, where
 * no people pays and one gains, who gains. Null for a card that goes to no
 * vote, or that is held (its reopening line says enough).
 */
export function priceOf(view: StopView, cardId: string, optOuts: readonly string[] = []): string | null {
  // With the opt-outs ticked beside it: "Price: heavy in Britain" on the single currency beside London's opt-out
  // read as if the opt-out did nothing (tester round 9).
  const preview = previewOf(view, [cardId, ...optOuts.filter((id) => id !== cardId)])
  if (preview.held.includes(cardId) || preview.odds.length === 0) return null
  const dearest = [...preview.odds].sort((a, b) => b.cost - a.cost)[0]!
  if (dearest.cost >= 1) {
    const word = dearest.cost >= PRICE_STEPS.heavy ? 'heavy' : dearest.cost >= PRICE_STEPS.real ? 'real' : 'light'
    return `Price: ${word} in ${polityName(dearest.polity)}`
  }
  const gainer = [...preview.odds].sort((a, b) => a.cost - b.cost)[0]!
  return gainer.cost <= -1 ? `Pays: ${polityName(gainer.polity)} gains` : 'Price: hardly any support'
}

/** The years' segments of a finished run, as the screen plays them (for the harness). */
export function segmentsOf(run: EuropeRun): Array<{ readonly from: number; readonly to: number }> {
  const years = run.decisions.map((d) => stopById(d.stop)?.year ?? 0)
  return years.map((from, i) => ({ from, to: i + 1 < years.length ? years[i + 1]! - 1 : LAST_YEAR }))
}

// ---------------------------------------------------------------- the total against history, taken apart

/** One place where the run left history's road, and what that was worth against history's choice there. */
export interface Departure {
  readonly stop: EuropeStop
  /** Cards the player signed that history did not, and history's that the player left out. */
  readonly added: readonly ReformCard[]
  readonly dropped: readonly ReformCard[]
  /** Points against history (positive: better), the score to 2040. */
  readonly points: number
  /** The same points, part by part (positive: better there); they add up to `points`. */
  readonly parts: ScoreParts
  readonly label: string
  readonly key: string
}

export interface Departures {
  /** History's score on this seed minus the run's (positive: better): the final screen's total. */
  readonly total: number
  /** In the order of the stops; their points add up to `total` exactly. */
  readonly items: readonly Departure[]
}

const norm = (ids: readonly string[]): string => [...ids].filter((id) => id !== 'nothing').sort().join('+')

/** The run's first `k` decisions, then history's choices at every stop after (`continueWithHistory`). */
function thenHistory(run: EuropeRun, k: number): EuropeRun {
  return continueWithHistory({ ...run, decisions: run.decisions.slice(0, k) })
}

/**
 * The total against history, taken apart so that the parts add up (tester
 * round 6: "+141 in all, +536 for one choice", the customs union, history's
 * own). Walk from history's road to the run one stop at a time: road k is the
 * run's first k decisions and history's after. Each step changes one stop's
 * decision, and what it moves is what that choice was worth against
 * history's there, the earlier choices yours, the later history's. The steps
 * telescope: they sum to history's score minus yours, exactly. A stop where
 * the player chose as history did is worth nothing and is not listed.
 */
export function departuresFromHistory(run: EuropeRun): Departures {
  const signed = (r: EuropeRun): number => -scoreOf(r)
  let previous = thenHistory(run, 0)
  const start = signed(previous)
  const items: Departure[] = []
  run.decisions.forEach((decision, index) => {
    const stop = stopById(decision.stop)
    const view = viewBefore(run, index)
    if (stop === undefined || view === null) return
    const record = historyDecision(view.stop, view.facts)
    // The same cards and the same answer to a no: the same road, nothing to replay.
    if (norm(decision.cards) === norm(record.cards) && (decision.onRefusal ?? 'abandon') === (record.onRefusal ?? 'abandon')) return
    const next = thenHistory(run, index + 1)
    const prior = previous
    const points = signed(next) - signed(prior)
    previous = next
    // The same road at this stop (what stood, QUESTIONS #69): nothing to count, and the walk stays exact.
    if (stoodKey(next, index) === stoodKey(prior, index) && Math.abs(points) < 0.5) return
    const before = partsOf(prior)
    const after = partsOf(next)
    const parts: ScoreParts = {
      output: before.output - after.output,
      jobs: before.jobs - after.jobs,
      prices: before.prices - after.prices,
      trade: before.trade - after.trade,
      other: before.other - after.other,
      future: before.future - after.future,
    }
    // The road's words: no "Eurobonds" on a road that kept its currencies (tester round 7).
    const { added, dropped, refused } = departureCards(view, stop, decision, record, next, index)
    const label = departureLabel(added, dropped, refused, answerWords(decision, record))
    items.push({ stop, added, dropped, points, parts, label, key: `${stop.id}|${index}` })
  })
  return { total: signed(previous) - start, items }
}

/**
 * Whole numbers that add up to the rounded total (largest remainder): the
 * screen's parts and its total speak the same arithmetic once rounded too.
 */
export function roundedParts(values: readonly number[], total: number): number[] {
  const target = Math.round(total)
  const out = values.map((v) => Math.floor(v))
  let left = target - out.reduce((a, b) => a + b, 0)
  const order = values.map((v, i) => ({ i, r: v - Math.floor(v) })).sort((a, b) => (left >= 0 ? b.r - a.r : a.r - b.r))
  for (let j = 0; left !== 0 && order.length > 0; j = (j + 1) % order.length) {
    const step = left > 0 ? 1 : -1
    out[order[j]!.i]! += step
    left -= step
  }
  return out
}

/**
 * One decision's points as every screen prints them: the exact value rounded
 * once, to the nearest whole point (never "−0"). The effect screen, the era
 * recap and the final screen's row all print this same figure (tester round 8:
 * "+68 on your final score" in 1957 read +67 on the final screen, because the
 * final re-rounded its rows to fit the total: `roundedParts`).
 */
export function wholePoints(value: number): number {
  const n = Math.round(value)
  return n === 0 ? 0 : n
}

/**
 * The final screen's arithmetic: each row is `wholePoints` of its exact value,
 * as it was shown when the decision was made; the total is the exact total
 * rounded once; what rounding each row leaves over is its own row, so the list
 * still adds up to the total. Reverse (QUESTIONS #69, follow-up): use
 * `roundedParts` for the rows again and drop `rounding`.
 */
export function wholeRows(values: readonly number[], total: number): { readonly rows: number[]; readonly total: number; readonly rounding: number } {
  const rows = values.map(wholePoints)
  const whole = wholePoints(total)
  return { rows, total: whole, rounding: whole - rows.reduce((a, b) => a + b, 0) }
}

// ---------------------------------------------------------------- what a card would do, before it is signed

/** How far past its bar a gap must be for a card to carry a warning: twice the bar (tester round 6). */
export const RISK_STRENGTH = 2

/** What a key says before the vote, on the same arms as the line after it (tester round 6). */
/** The #64 outlook (against nothing or your other picks, nothing signed after): kept for the harness's "before". */
export interface OutlookAgainstNothing {
  /** The other road: signing nothing, your other picks without it, or the road not taken. */
  readonly against: 'nothing' | 'without' | ReformCard
  /** The score to 2040 with it, against the other road, if it passes (positive: better). */
  readonly score: number
  /** The worst jobless rate to four years on, with it minus the other road (null before the euro's years). */
  readonly slump: number | null
  /** The strongest gap against the card, past `RISK_STRENGTH`, to 2024. */
  readonly risk: Gap | null
}

/**
 * The road with these cards, if they pass, and nothing signed after: the vote
 * is held (support moves, a no is learnt) but passes whatever its draw
 * (`EuropeDecision.forced`), so the line can say what the card does with the
 * rest of the road's dynamics (the support it costs, the exits that follow)
 * without telling the draw, which the odds on the key tell.
 */
function ifPasses(view: StopView, run: EuropeRun, ids: readonly string[]): EuropeResult {
  const cards = ids.filter((id) => id !== 'nothing')
  return played({ ...run, decisions: [...run.decisions, { stop: view.stop.id, cards: cards.length === 0 ? ['nothing'] : cards, onRefusal: 'abandon', forced: true }] })
}

const passedScore = (road: EuropeResult, seed: string): number => scoreOfResult(road, seed)

function worstJobless(outcome: HistoryOutcome, from: number, to: number): number {
  let worst = 0
  for (const year of outcome.years) {
    if (year.year < from || year.year > to) continue
    for (const m of year.members) if (m.inArea && m.id !== 'rest') worst = Math.max(worst, m.unemployment)
  }
  return worst
}

const OUTLOOKS = new Map<string, OutlookAgainstNothing | null>()

/**
 * A card before the vote, against the road the line after the vote will
 * use: your other picks without it (signing nothing if it is your only one),
 * or, for a card that only keeps the road ("Admit them in 2004"), the road
 * not taken that moves the score most, as the ledger weighs it (tester round
 * 6: "Admit them in 2004 · No change the model sees", when "Deepen first"
 * would have cost ten points). If it passes: the vote's draw is the odds'.
 */
export function outlookAgainstNothing(view: StopView, run: EuropeRun, selected: readonly string[], cardId: string): OutlookAgainstNothing | null {
  const stop = view.stop
  const card = cardsOf(stop).find((c) => c.id === cardId)
  if (card === undefined || card.kind === 'nothing') return null
  const key = `${keyOf(run, -2)}|${stop.id}|${[...selected].sort().join('+')}|${cardId}`
  if (OUTLOOKS.has(key)) return OUTLOOKS.get(key) ?? null
  const remember = (value: OutlookAgainstNothing | null): OutlookAgainstNothing | null => {
    if (OUTLOOKS.size > 600) OUTLOOKS.delete(OUTLOOKS.keys().next().value!)
    OUTLOOKS.set(key, value)
    return value
  }
  const mine = selected.filter((id) => id !== 'nothing')
  const withIds = mine.includes(cardId) ? mine : toggleCard(stop, mine, cardId)
  const early = stop.year < 1991
  const yours = ifPasses(view, run, withIds)
  let other: EuropeResult
  let against: OutlookAgainstNothing['against']
  if (inert(card)) {
    const onTable = cardsOn(view).filter((c) => cardAvailable(c, view.standing, view.founding, view.state))
    const grouped = card.group !== undefined && onTable.some((o) => o.group === card.group && o.id !== card.id)
    const pool = onTable.filter((c) => c.id !== card.id && c.kind !== 'nothing' && c.kind !== 'union' && !inert(c) && (!grouped || c.group === card.group))
    const score = passedScore(yours, run.seed)
    let best: { alt: ReformCard; road: EuropeResult; weight: number } | null = null
    for (const alt of pool) {
      if (withIds.includes(alt.id)) continue
      const road = ifPasses(view, run, toggleCard(stop, withIds.filter((id) => id !== card.id), alt.id))
      const weight = Math.abs(passedScore(road, run.seed) - score)
      if (best === null || weight > best.weight) best = { alt, road, weight }
    }
    if (best === null) return remember(null)
    other = best.road
    against = best.alt
  } else {
    const rest = withIds.filter((id) => id !== cardId)
    // Chosen over history's card in the same "Pick one": against history's card, as the ledger weighs it
    // ("Aids to farm incomes, rather than Guaranteed prices").
    const record = historyDecision(stop, view.facts).cards
    const rival =
      card.group === undefined || record.includes(card.id)
        ? undefined
        : cardsOn(view).find((c) => c.group === card.group && c.id !== card.id && record.includes(c.id) && cardAvailable(c, view.standing, view.founding, view.state))
    if (rival !== undefined) {
      other = ifPasses(view, run, toggleCard(stop, rest, rival.id))
      against = rival
    } else {
      other = ifPasses(view, run, rest)
      against = rest.length === 0 ? 'nothing' : 'without'
    }
  }
  const from = card.effective ?? stop.effective ?? stop.year
  const to = Math.min(stop.year + 4, LAST_YEAR)
  const risk = strongestGap(yours, other, from, LAST_YEAR, null, false)
  return remember({
    against,
    score: passedScore(other, run.seed) - passedScore(yours, run.seed),
    slump: early || to < 1999 ? null : worstJobless(yours.outcome, Math.max(1999, stop.year), to) - worstJobless(other.outcome, Math.max(1999, stop.year), to),
    risk: risk !== null && risk.strength >= RISK_STRENGTH ? risk : null,
  })
}

/** The warning on a key, in words and one year: "Risk: lower output per head in Italy by 1998". */
export function riskLine(gap: Gap, euro = true): string {
  switch (gap.series) {
    case 'jobs':
      return `Risk: far more jobless in ${midSentence(gap.who)} by ${gap.year}`
    case 'inflation':
      return `Risk: far higher prices in ${midSentence(gap.who)} by ${gap.year}`
    case 'spread':
      return `Risk: far dearer borrowing for ${midSentence(gap.who)} by ${gap.year}`
    case 'output':
      return `Risk: lower output per head in ${midSentence(gap.who)} by ${gap.year}`
    case 'exit':
      // A road without the euro: the member leaves the union (tester round 8: "The Baltic states leave the euro"
      // in 1997 and 2008 on a road that had none).
      return `Risk: ${gap.who} ${verb(gap.who, 'leaves', 'leave')} ${euro ? 'the euro' : 'the union'}`
    case 'break':
      return euro ? 'Risk: the euro breaks apart' : 'Risk: the union breaks apart'
  }
}

// ---------------------------------------------------------------- one arithmetic: against history's choice, history after (QUESTIONS #67)

/**
 * Tester round 7: a key read "much worse than signing nothing", the line
 * after the vote "Better", and the final screen −28, for the same choice:
 * three arms (signing nothing with nothing after; the rest of your road kept;
 * history's choice with history after). From #67 every figure about a choice
 * is the final screen's: the choice against history's choice at the same
 * stop, the earlier decisions yours, and history's choices at every stop
 * after (`continueWithHistory`). The key reads it if the vote passes, the line
 * after the vote with the vote as drawn, the final screen sums the same
 * steps. A choice made as history made it counts nothing, and is said so.
 */

/** The road a decision is read on: the run before it, the decision, then history's choices. */
function onHistory(before: EuropeRun, decision: EuropeDecision): EuropeRun {
  return continueWithHistory({ ...before, decisions: [...before.decisions, decision] })
}

/** The cards on a stop's table as this road words them (no "euro" where there is none). */
export function wordsOn(view: StopView | null, stop: EuropeStop): (card: ReformCard) => ReformCard {
  if (view === null || view.stop.id !== stop.id) return (card) => card
  const shown = cardsOn(view)
  return (card) => shown.find((c) => c.id === card.id) ?? (card.noEuro === undefined || view.facts.euro ? card : { ...card, ...card.noEuro })
}

/** The stop as it opened for the decision at `index`, for the words its cards wore. */
export function viewOfDecision(run: EuropeRun, index: number): StopView | null {
  return viewBefore(run, index)
}

/**
 * The final screen's name for a decision against history's: "Aids to farm
 * incomes, not “Guaranteed prices”" where the two exclude each other; "Full
 * portability of rights; “Admit them in 2004” left out" where they do not
 * (tester round 7: two cards of different groups read as alternatives).
 */
export function departureLabel(added: readonly ReformCard[], dropped: readonly ReformCard[], refused: readonly ReformCard[] = [], answer: string | null = null): string {
  const quoted = (cards: readonly ReformCard[]): string => cards.map((c) => `“${c.label}”`).join(', ')
  const names = (cards: readonly ReformCard[]): string => cards.map((c) => c.label).join(', ')
  const lost = added.filter((c) => refused.some((r) => r.id === c.id))
  const kept = added.filter((c) => !lost.includes(c))
  const parts: string[] = []
  // A card is named for what happened to it (tester round 8: "Propose political union" read as a choice that
  // stood after France's no had dropped it; a package refused twice was credited by its cards' names).
  if (kept.length > 0) {
    const rivals = dropped.length === 1 && kept.some((a) => a.group !== undefined && a.group === dropped[0]!.group)
    if (rivals) return `${names(kept)}, not ${quoted(dropped)}${lost.length > 0 ? `; ${quoted(lost)} refused` : ''}`
    parts.push(names(kept))
  }
  if (lost.length > 0) parts.push(`${quoted(lost)} refused`)
  if (dropped.length > 0) parts.push(kept.length === 0 && lost.length === 0 ? `Turning down ${quoted(dropped)}` : `${quoted(dropped)} left out`)
  if (parts.length === 0) return answer ?? 'The same cards as history’s choice'
  const text = parts.join('; ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** What the player answered a no with, against history's answer: "After the no, a second vote, not an opt-out". */
function answerWords(decision: EuropeDecision, record: EuropeDecision): string | null {
  const word: Readonly<Record<string, string>> = { abandon: 'giving up', revote: 'a second vote', optOut: 'an opt-out' }
  const a = decision.onRefusal ?? 'abandon'
  const b = record.onRefusal ?? 'abandon'
  if (a === b) return null
  return `After the no, ${word[a]!}, not ${word[b]!}`
}

/**
 * The cards that make a decision differ from history's there, in the road's words: the player's that
 * history did not sign, and history's that were on the table (on offer and still changing something:
 * tester round 8 read "“Banking union” left out" in 2012 after it passed in 2008, and a "conditional
 * backstop" that was never offered), and which of the player's did not stand.
 */
function departureCards(
  view: StopView,
  stop: EuropeStop,
  decision: EuropeDecision,
  record: EuropeDecision,
  yours: EuropeRun,
  index: number,
): { readonly added: ReformCard[]; readonly dropped: ReformCard[]; readonly refused: ReformCard[] } {
  const words = wordsOn(view, stop)
  const offered = (c: ReformCard): boolean => cardsOn(view).some((o) => o.id === c.id) && cardAvailable(c, view.standing, view.founding, view.state)
  const added = cardsOf(stop).filter((c) => decision.cards.includes(c.id) && !record.cards.includes(c.id) && c.kind !== 'nothing').map(words)
  const dropped = cardsOf(stop).filter((c) => record.cards.includes(c.id) && !decision.cards.includes(c.id) && c.kind !== 'nothing' && c.failed !== true && offered(c)).map(words)
  const refused = refusedCards(yours, index).map(words)
  return { added, dropped, refused }
}

/** One decision against history's at the same stop, on the one continuation. */
export interface AgainstHistory {
  readonly stop: EuropeStop
  readonly index: number
  /** As the final screen names it. */
  readonly label: string
  /** The player chose as history did here (and answered a no the same way). */
  readonly same: boolean
  /** Points against history's choice (positive: better): the final screen's row for this stop, exactly. */
  readonly points: number
  /** The run's decisions through this stop, then history's. */
  readonly yours: EuropeRun
  /** The run's decisions before this stop, history's here and after. */
  readonly theirs: EuropeRun
  /** The player's cards that did not stand: refused at the vote. */
  readonly refused: readonly ReformCard[]
  /** History's own card here failed (the army of 1954): "as history ended", not "as history chose". */
  readonly historyFailed: boolean
  /**
   * History's cards whose fate on this run's votes is not the record's (tester round 11: a ratified army "as
   * history ended", "refused, as history's was" for a euro history passed): the score's yardstick is history's
   * choices through this run's votes, and where those votes differ from 1954's or 1992's, the screen says so.
   */
  readonly fates: { readonly passHere: readonly ReformCard[]; readonly failHere: readonly ReformCard[] }
}

const AGAINST = new Map<string, AgainstHistory | null>()

/** The decision at `index` of the run against history's there (null past the run's decisions). */
export function againstHistoryAt(run: EuropeRun, index: number): AgainstHistory | null {
  const decision = run.decisions[index]
  if (decision === undefined) return null
  const key = keyOf({ ...run, decisions: run.decisions.slice(0, index + 1) }, -3)
  if (AGAINST.has(key)) return AGAINST.get(key) ?? null
  const stop = stopById(decision.stop)
  const view = viewBefore(run, index)
  if (stop === undefined || view === null) return null
  const before: EuropeRun = { ...run, decisions: run.decisions.slice(0, index) }
  const record = historyDecision(view.stop, view.facts)
  const yours = onHistory(before, decision)
  const theirs = onHistory(before, record)
  // The same road, not the same words: the same key of what stood (QUESTIONS #69).
  const same = stoodKey(yours, index) === stoodKey(theirs, index)
  const { added, dropped, refused } = departureCards(view, stop, decision, record, yours, index)
  const value: AgainstHistory = {
    stop,
    index,
    // An answer to a no is named only where a no was said (tester round 9: "After the no, giving up" after
    // "Propose nothing", and after a fund signed with no vote).
    label: departureLabel(added, dropped, refused, refused.length > 0 || refusedCards(theirs, index).length > 0 ? answerWords(decision, record) : null),
    same,
    points: same ? 0 : scoreOf(theirs) - scoreOf(yours),
    yours,
    theirs,
    refused,
    historyFailed: record.cards.some((id) => cardsOf(stop).find((c) => c.id === id)?.failed === true),
    fates: fatesOn(theirs, index, stop, record),
  }
  if (AGAINST.size > 400) AGAINST.delete(AGAINST.keys().next().value!)
  AGAINST.set(key, value)
  return value
}

/** History's cards at a stop whose fate on the yardstick (history's choices through this run's votes) is not the record's. */
function fatesOn(theirs: EuropeRun, index: number, stop: EuropeStop, record: EuropeDecision): AgainstHistory['fates'] {
  const result = played(theirs)
  const cards = cardsOf(stop).filter((c) => record.cards.includes(c.id) && moves(c))
  return {
    passHere: cards.filter((c) => c.failed === true && stands(theirs, result, index, c)),
    failHere: cards.filter((c) => c.failed !== true && c.history === true && !stands(theirs, result, index, c)),
  }
}

/** "In history the French Assembly said no; on this run's votes history's own proposal passes." or null. */
export function fateNote(fates: AgainstHistory['fates']): string | null {
  const name = (cards: readonly ReformCard[]): string => cards.map((c) => `“${c.label}”`).join(', ')
  if (fates.passHere.length > 0) return `On this run’s votes history’s own ${name(fates.passHere)} passes, though in history it fell`
  if (fates.failHere.length > 0) return `On this run’s votes history’s own ${name(fates.failHere)} fails, though in history it passed`
  return null
}

/** The word for a score against history's choice: what the run is judged on. */
export function historyWord(points: number): 'better' | 'worse' | 'same' {
  // "Same" exactly where the printed figure is 0 (tester round 9: "−1 on your final score / Same").
  return wholePoints(points) === 0 ? 'same' : points > 0 ? 'better' : 'worse'
}

/** A line about one decision, against history's choice there. */
export interface HistoryLine {
  readonly reading: AgainstHistory
  /** "1992 · A single currency; “Cohesion funds” left out". */
  readonly lead: string
  readonly text: string
  /** The score's word, the same as the final screen's sign for this stop. */
  readonly word: 'better' | 'worse' | 'same'
  readonly gap: Gap | null
}

const OTHER = { other: 'with history’s choice' } as const

/**
 * The effect screen of the stop just decided: the decision against history's
 * there, its points (the figure the final screen will count), and the
 * strongest gap that agrees with them, to 2040; where none passes its bar, the
 * part of the score that moved. A gap in a year past the next stop depends on
 * what is signed there: said "if history's choices follow".
 */
export function choiceLine(run: EuropeRun, index: number, nextYear: number = Number.POSITIVE_INFINITY): HistoryLine | null {
  const reading = againstHistoryAt(run, index)
  if (reading === null) return null
  const lead = `${reading.stop.year} · ${reading.label}`
  const note = fateNote(reading.fates)
  if (reading.same) {
    // "As history ended" over an army that passed (tester round 11): where this run's votes give history's own card
    // another fate than the record's, the lead says it is history's card, not history's ending (QUESTIONS #76).
    const as = note !== null ? 'History’s card' : reading.historyFailed ? 'As history ended' : 'As history chose'
    // A choice made as history made it, and refused as history's would have been on this run's votes: said,
    // not "your Europe stays on its road" after a no (tester round 8). What the no cost is `refusalLine`'s.
    const text =
      note !== null
        ? `${note}: your choice and history’s leave the same road here, nothing to count against history.`
        : reading.refused.length > 0
          ? `History’s choice meets the same no on this run’s votes: nothing to count against history.`
          : 'Nothing to count against history here: your Europe stays on its road.'
    return { reading, lead: `${reading.stop.year} · ${as}`, text, word: 'same', gap: null }
  }
  // "Rearm Germany inside NATO … Against history's choice +24" (tester round 11): the yardstick is history's army as
  // this run's votes treat it; said first where that is not how 1954 ended.
  const lead2 = note === null ? '' : `${note}. `
  const word = historyWord(reading.points)
  const yours = played(reading.yours)
  const theirs = played(reading.theirs)
  const from = reading.stop.effective ?? reading.stop.year
  // Only economies at the table, or named by the cards (tester round 9: 1965's majority voting read "the Baltic
  // states … leave in 2025").
  const view = viewBefore(run, index)
  const decided = cardsOf(reading.stop).filter((c) => run.decisions[index]!.cards.includes(c.id))
  const table = view === null ? null : new Set(decided.flatMap((c) => [...economiesAtTable(view, c)]).concat(decided.length === 0 ? [...economiesAtTable(view, cardsOf(reading.stop)[0]!)] : []))
  const accept = (g: Gap): boolean => table === null || g.id === undefined || table.has(g.id)
  const gap = word === 'same' ? null : strongestGap(yours, theirs, from, FUTURE_LAST, run.seed, word === 'better', accept)
  if (gap !== null) {
    const later = gap.year >= nextYear ? ', if history’s choices follow' : ''
    return { reading, lead, text: `${lead2}${capital(gapText(gap, OTHER, yours, theirs).replace(/\.$/, ''))}${later}.`, word, gap }
  }
  const clause = scoreClause(reading.yours, reading.theirs)
  // "+1 on your final score · Better" beside "About the same … on every reading" (tester round 10): a small figure
  // is said as small, with its sign, not as "the same" (QUESTIONS #74).
  const small = wholePoints(reading.points)
  // "−0 on your final score" (tester round 11): under half a point is said as such, with no sign on a zero.
  const quiet = small === 0
    ? 'Less than a point either way on your final score, and no single reading moves past its bar.'
    : `A small difference: ${small > 0 ? '+' : '−'}${Math.abs(small)} on your final score, and no single reading moves past its bar.`
  return { reading, lead, text: `${lead2}${clause === null ? quiet : `${capital(clause)}.`}`, word, gap: null }
}

/** The value a chart shows for a gap's member and year on the run as played (null where it shows none). */
function chartValue(result: EuropeResult, gap: Gap): number | null {
  if (gap.series === 'break') return result.outcome.years.find((y) => y.year === gap.year)?.broken === true ? 1 : 0
  if (gap.series === 'output' || ((gap.series === 'jobs' || gap.series === 'inflation') && gap.year < 1999)) {
    const m = result.founding?.outcome.years.find((y) => y.year === gap.year)?.members.find((x) => x.id === gap.id)
    if (m === undefined) return null
    return gap.series === 'output' ? m.income : gap.series === 'jobs' ? m.unemployment : m.inflation
  }
  const m = result.outcome.years.find((y) => y.year === gap.year)?.members.find((x) => x.id === gap.id)
  if (m === undefined) return null
  return gap.series === 'exit' ? (m.exited ? 1 : 0) : gap.series === 'jobs' ? m.unemployment : gap.series === 'inflation' ? m.inflation : m.spread
}

/** Whether a gap's "yours" is what the chart of the run as played shows, as printed. */
function onChart(result: EuropeResult, gap: Gap): boolean {
  const value = chartValue(result, gap)
  if (value === null) return false
  if (gap.series === 'output') return Math.abs(value / gap.yours - 1) < 0.005
  if (gap.series === 'spread') return Math.abs(value - gap.yours) < 5
  if (gap.series === 'exit' || gap.series === 'break') return value === gap.yours
  return Math.round(value) === Math.round(gap.yours)
}

/** Every earlier departure's strongest gap from `from` to `to` that agrees with its points and that the chart shows. */
function departureGaps(run: EuropeRun, from: number, to: number): HistoryLine[] {
  const chart = played(run)
  const out: HistoryLine[] = []
  run.decisions.forEach((d, index) => {
    const stop = stopById(d.stop)
    if (stop === undefined || stop.year > to) return
    const reading = againstHistoryAt(run, index)
    if (reading === null || reading.same) return
    const word = historyWord(reading.points)
    if (word === 'same') return
    const yours = played(reading.yours)
    const theirs = played(reading.theirs)
    const gap = strongestGap(yours, theirs, Math.max(from, stop.effective ?? stop.year), to, null, word === 'better', (g) => onChart(chart, g))
    if (gap === null) return
    out.push({ reading, lead: `${stop.year} · ${reading.label}`, text: capital(gapText(gap, OTHER, yours, theirs)), word, gap })
  })
  return out
}

const keyOfReading = (line: HistoryLine): string => `${line.reading.stop.id}|${line.reading.index}`

function strongestLines(lines: readonly HistoryLine[], limit: number): HistoryLine[] {
  const out: HistoryLine[] = []
  for (const line of [...lines].sort((a, b) => (b.gap?.strength ?? 0) - (a.gap?.strength ?? 0) || a.reading.stop.year - b.reading.stop.year)) {
    if (out.some((o) => keyOfReading(o) === keyOfReading(line) || (o.gap?.who === line.gap?.who && o.gap?.series === line.gap?.series))) continue
    out.push(line)
    if (out.length >= limit) break
  }
  return out
}

/**
 * The years' screen: the one or two strongest gaps the player's departures
 * from history make in those years, each against history's choice with
 * history after, its word the final screen's sign for that stop, its "yours"
 * the figure the chart shows. A choice the screen before named is passed over
 * once, as before (`fresh`).
 */
export function historyTieBacks(run: EuropeRun, from: number, to: number, limit = 2): HistoryLine[] {
  const lines = departureGaps(run, from, to)
  const years = run.decisions.map((d) => stopById(d.stop)?.year ?? 0)
  const seen = new Set<string>()
  if (years.length >= 2) {
    const before: EuropeRun = { ...run, decisions: run.decisions.slice(0, -1) }
    for (const line of strongestLines(departureGaps(before, years.at(-2)!, years.at(-1)! - 1), 2)) seen.add(keyOfReading(line))
  }
  const fresh = strongestLines(lines.filter((line) => !seen.has(keyOfReading(line))), limit)
  return fresh.length > 0 ? fresh : strongestLines(lines, 1)
}

/** At a crisis stop from 1999: the strongest gap a departure makes in the crisis ahead (the three years after the stop). */
export function historyMomentTieBack(run: EuropeRun, view: StopView): HistoryLine | null {
  if (!view.stop.crisis || view.stop.year < 1999) return null
  const to = Math.min(view.stop.year + 3, LAST_YEAR)
  const last = stopById(run.decisions.at(-1)?.stop ?? '')?.year
  const seen = new Set(last === undefined ? [] : historyTieBacks(run, last, view.stop.year - 1).map(keyOfReading))
  const lines = departureGaps(run, view.stop.year + 1, to).filter((line) => !seen.has(keyOfReading(line)))
  return strongestLines(lines, 1)[0] ?? null
}

/** What a key says before the vote (QUESTIONS #67): the package it would make, against history's choice, if both pass. */
export interface Outlook {
  /** The package is history's choice: nothing to count. */
  readonly same: boolean
  /** The score to 2040 against history's choice, history's choices after, if both pass (positive: better). */
  readonly score: number
  /** The strongest gap against it, past `RISK_STRENGTH`, to 2024. */
  readonly risk: Gap | null
  /** The strongest gap for it, past `RISK_STRENGTH`, to 2024: medium shows both sides, never the sum. */
  readonly upside: Gap | null
  /**
   * The package is part of history's choice, not all of it (tester round 8: "Tie the currencies in a band ·
   * What history chose · much worse than history's choice", pressed alone): no verdict until it is whole.
   */
  readonly partOfHistory?: boolean
}

const OUTLOOK_CACHE = new Map<string, Outlook>()

/**
 * A package before the vote, on the final screen's arm: the run so far, these
 * cards (the vote held, passing whatever its draw: `EuropeDecision.forced`),
 * then history's choices; against history's choice here, passing too. The
 * line after the vote is the same figure with the draw as it fell.
 */
export function packageOutlook(view: StopView, run: EuropeRun, ids: readonly string[]): Outlook {
  const stop = view.stop
  const cards = ids.filter((id) => id !== 'nothing')
  const key = `${keyOf(run, -4)}|${stop.id}|${[...cards].sort().join('+')}`
  const hit = OUTLOOK_CACHE.get(key)
  if (hit !== undefined) return hit
  const record = historyDecision(stop, view.facts)
  // History's card that failed (the army of 1954) is not held passing: history's road there is its refusal,
  // and "Rearm Germany inside NATO" read "much better than history's choice" against an army that never
  // stood (tester round 8). A card that changes nothing by itself counts as nothing.
  const all = cardsOf(stop)
  const effective = (ids: readonly string[]): string => norm(ids.filter((id) => { const c = all.find((x) => x.id === id); return c !== undefined && !inert(c) && c.failed !== true }))
  const recordCards = record.cards.filter((id) => all.find((c) => c.id === id)?.failed !== true)
  const same = effective(cards) === effective(record.cards)
  const historyIds = recordCards.filter((id) => id !== 'nothing')
  const partOfHistory = !same && cards.length > 0 && cards.every((id) => historyIds.includes(id)) && cards.length < historyIds.length
  const mine: EuropeDecision = { stop: stop.id, cards: cards.length === 0 ? ['nothing'] : cards, onRefusal: 'abandon', forced: true }
  const theirs: EuropeDecision = { ...record, cards: recordCards.length === 0 ? ['nothing'] : recordCards, onRefusal: 'abandon', forced: true }
  const a = played(onHistory(run, mine))
  const b = same ? a : played(onHistory(run, theirs))
  const from = stop.effective ?? stop.year
  // Only economies at the table, or named by the cards (tester round 10: "At stake: … Greece's borrowing costs" in
  // 1950, Spain's in 1965 before it joined; QUESTIONS #74). Reverse: pass no `accept`.
  const table = new Set([...(cards.length === 0 ? [all[0]!] : all.filter((c) => cards.includes(c.id)))].flatMap((c) => [...economiesAtTable(view, c)]))
  const accept = (g: Gap): boolean => g.id === undefined || table.has(g.id)
  const risk = same ? null : strongestGap(a, b, from, LAST_YEAR, null, false, accept)
  const upside = same ? null : strongestGap(a, b, from, LAST_YEAR, null, true, accept)
  const value: Outlook = {
    same,
    score: same ? 0 : scoreOfResult(b, run.seed) - scoreOfResult(a, run.seed),
    risk: risk !== null && risk.strength >= RISK_STRENGTH ? risk : null,
    upside: upside !== null && upside.strength >= RISK_STRENGTH ? upside : null,
    ...(partOfHistory ? { partOfHistory } : {}),
  }
  if (OUTLOOK_CACHE.size > 600) OUTLOOK_CACHE.delete(OUTLOOK_CACHE.keys().next().value!)
  OUTLOOK_CACHE.set(key, value)
  return value
}

/** The package a key makes if pressed now (pressed: the package as it stands), read by `packageOutlook`. */
export function outlookOf(view: StopView, run: EuropeRun, selected: readonly string[], cardId: string): Outlook | null {
  const card = cardsOf(view.stop).find((c) => c.id === cardId)
  if (card === undefined) return null
  const mine = selected.filter((id) => id !== 'nothing')
  const ids = card.kind === 'nothing' ? [] : mine.includes(cardId) ? mine : toggleCard(view.stop, mine, cardId)
  return packageOutlook(view, run, ids)
}

/**
 * The line under a key, by difficulty (QUESTIONS #67). Easy may advise: the
 * verdict against history's choice. Medium shows what is at stake and both
 * sides, never the sum: the player weighs. Hard shows neither (the polls and
 * the advisers' debate). Null: nothing to say.
 */
export function keyLine(outlook: Outlook | null, difficulty: 'easy' | 'medium' | 'hard'): string | null {
  if (outlook === null || difficulty === 'hard') return null
  if (outlook.same) return 'As history chose'
  if (outlook.partOfHistory === true) return 'Part of history’s choice'
  const size = Math.abs(outlook.score)
  if (difficulty === 'easy') {
    if (size < SCORE_WORD.little) return 'Long run: about as history’s choice'
    return `Long run: ${size >= SCORE_WORD.much ? 'much ' : ''}${outlook.score > 0 ? 'better' : 'worse'} than history’s choice`
  }
  if (size < SCORE_WORD.little) return 'At stake: little, against history’s choice'
  // Say what is at stake, for whom, never which way (tester round 9: "At stake: a lot, against history's choice"
  // on almost every card said nothing). The reading is the package's strongest gap either way.
  const gaps = [outlook.risk, outlook.upside].filter((g): g is Gap => g !== null).sort((a, b) => b.strength - a.strength)
  // "Good or bad?" (testers, rounds 9 to 11): still no verdict (#67), but the gamble said with both its sides.
  const what = gaps[0] === undefined ? 'against history’s choice' : `mostly ${stakeOf(gaps[0])}`
  return `At stake: ${size >= SCORE_WORD.much ? 'a lot' : 'some'} either way, ${what}`
}

/** What a gap puts at stake, without its direction: "Spain’s jobs", "whether the union holds". */
function stakeOf(gap: Gap): string {
  const own = possessive(midSentence(gap.who))
  switch (gap.series) {
    case 'jobs':
      return `${own} jobs, more or fewer`
    case 'inflation':
      return `${own} prices, steadier or dearer`
    case 'spread':
      return `${own} borrowing costs, lower or higher`
    case 'output':
      return `${own} output, higher or lower`
    case 'exit':
      return `${own} place in the union, kept or lost`
    case 'break':
      return 'whether the union holds or breaks'
  }
}

/** Whether a key's line names a verdict (better or worse): the measure of #67 (medium: never). */
export const namesVerdict = (line: string | null): boolean => line !== null && /\b(better|worse)\b/i.test(line)

/** The gain a key carries, in words, beside its risk on medium: "Upside: far fewer jobless in Spain by 2010". */
/** "the Baltic states" inside a sentence ("for The Baltic states by 2023", tester round 7). */
const midSentence = (who: string): string => who.replace(/^The /, 'the ')

export function upsideLine(gap: Gap, euro = true): string {
  switch (gap.series) {
    case 'jobs':
      return `Upside: far fewer jobless in ${midSentence(gap.who)} by ${gap.year}`
    case 'inflation':
      return `Upside: far steadier prices in ${midSentence(gap.who)} by ${gap.year}`
    case 'spread':
      return `Upside: far cheaper borrowing for ${midSentence(gap.who)} by ${gap.year}`
    case 'output':
      return `Upside: higher output per head in ${midSentence(gap.who)} by ${gap.year}`
    case 'exit':
      return `Upside: ${gap.who} ${verb(gap.who, 'stays', 'stay')} in ${euro ? 'the euro' : 'the union'}`
    case 'break':
      return euro ? 'Upside: the currency holds' : 'Upside: the union holds'
  }
}

// ---------------------------------------------------------------- what a no cost (QUESTIONS #69)

/** What a refusal took from the run: the same decision, had it passed, history's choices after. */
export interface RefusalLine {
  readonly stop: EuropeStop
  readonly index: number
  /** The cards that did not stand, in the road's words. */
  readonly refused: readonly ReformCard[]
  /** "The euro refused" or "“A” and “B” refused". */
  readonly lead: string
  readonly text: string
  /** Points the no cost against the package passing (negative: it cost; positive: the no spared the run). */
  readonly points: number
  readonly word: 'better' | 'worse' | 'same'
  readonly gap: Gap | null
}

const REFUSALS = new Map<string, RefusalLine | null>()

/**
 * Tester round 8: "losing the euro counted for nothing" (history's own choices met the same no on that run,
 * so against history it was 0), and a rejected Single Act read "As history chose". The score against history
 * stays what it is; what a no took is said beside it, on the arm the key used before the vote: the same
 * decision held passing (`forced`), the earlier decisions kept, history's choices after. Large where the
 * model makes it large, small where it does not: no figure is added.
 */
export function refusalLine(run: EuropeRun, index: number): RefusalLine | null {
  const decision = run.decisions[index]
  if (decision === undefined) return null
  const key = keyOf({ ...run, decisions: run.decisions.slice(0, index + 1) }, -5)
  if (REFUSALS.has(key)) return REFUSALS.get(key) ?? null
  const remember = (value: RefusalLine | null): RefusalLine | null => {
    if (REFUSALS.size > 300) REFUSALS.delete(REFUSALS.keys().next().value!)
    REFUSALS.set(key, value)
    return value
  }
  const stop = stopById(decision.stop)
  const view = viewBefore(run, index)
  if (stop === undefined || view === null) return remember(null)
  const before: EuropeRun = { ...run, decisions: run.decisions.slice(0, index) }
  const yours = onHistory(before, decision)
  const refused = refusedCards(yours, index).map(wordsOn(view, stop))
  if (refused.length === 0) return remember(null)
  const passed = onHistory(before, { ...decision, onRefusal: 'abandon', forced: true })
  const points = scoreOf(passed) - scoreOf(yours)
  const word = historyWord(points)
  const a = played(yours)
  const b = played(passed)
  const from = stop.effective ?? stop.year
  // Only countries at the table when the no was said, and those the refused cards name (QUESTIONS #69, follow-up:
  // a 1992 refusal named the Baltic states). Reverse: pass no `accept`.
  const table = new Set(refused.flatMap((card) => [...economiesAtTable(view, card)]))
  const accept = (g: Gap): boolean => g.id === undefined || table.has(g.id)
  const gap = word === 'same' ? strongestGap(a, b, from, FUTURE_LAST, run.seed, null, accept) : strongestGap(a, b, from, FUTURE_LAST, run.seed, word === 'better', accept)
  const lead = `${stop.year} · ${refused.map((c) => `“${c.label}”`).join(', ')} refused`
  const clause = scoreClause(yours, passed)
  const text =
    gap !== null
      ? `${capital(gapText(gap, { other: 'had it passed' }, a, b))}${clause === null ? '' : ` ${capital(clause.replace(/^long run, /, 'Long run without it, '))}.`}`
      : clause === null
        ? // "had it passed, 1 point worse" beside "about the same: the model sees no change" (tester round 11).
          wholePoints(points) === 0
          ? 'Had it passed, about the same: the model sees no change.'
          : `Had it passed, ${Math.abs(wholePoints(points))} point${Math.abs(wholePoints(points)) === 1 ? '' : 's'} ${points > 0 ? 'worse' : 'better'} on your final score, and no single reading moves past its bar.`
        : `${capital(clause.replace(/^long run, /, 'Long run without it, '))}.`
  return remember({ stop, index, refused, lead, text, points, word, gap })
}

/** Every refusal on the run that cost or spared more than the cards' "a little", strongest first. */
export function refusalsOf(run: EuropeRun): RefusalLine[] {
  return run.decisions
    .map((_, index) => refusalLine(run, index))
    .filter((line): line is RefusalLine => line !== null && Math.abs(line.points) >= SCORE_WORD.little)
    .sort((a, b) => Math.abs(b.points) - Math.abs(a.points))
}

/**
 * What history's own choices lost on this run's votes (the score's yardstick is history's choices played on
 * the run's draws): the reforms history signed that do not stand there. Said on the final screen, so that
 * "0 points" for a euro lost to France's no reads as what it is (tester round 8).
 */
export function historyLosses(seed: string, start: 1950 | 1991): Array<{ readonly year: number; readonly cards: readonly ReformCard[] }> {
  const run = historyRunCached(seed, start)
  const out: Array<{ year: number; cards: ReformCard[] }> = []
  run.decisions.forEach((decision, index) => {
    const stop = stopById(decision.stop)
    if (stop === undefined) return
    const lost = refusedCards(run, index).filter((c) => c.history === true && c.failed !== true)
    if (lost.length > 0) out.push({ year: stop.year, cards: lost })
  })
  return out
}

/** A member's output per head against history's choices in a founding year, and the choice that makes most of it. */
export interface SwingCause {
  readonly id: string
  readonly who: string
  readonly year: number
  /** The chip's figure: output per head against history's choices on this run's votes, whole %. */
  readonly rel: number
  /** The choice that makes most of it, and how many points of it; null where no one choice makes half. */
  readonly cause: { readonly stop: EuropeStop; readonly label: string; readonly points: number; readonly score: number } | null
  readonly text: string
}

/**
 * The years' screen before 1991 (QUESTIONS #71): the member whose output per
 * head parts most from history's choices in the year shown, and the choice
 * that makes most of that gap, by the ledger's own arm (the run with that one
 * decision as history made it, earlier decisions kept, history's after).
 * Where no one choice makes half of it, the line says the gap is how the
 * choices combine in the model, not a cause. Tester round 9: "France −4 %,
 * Italy −4 % in 1972–78 with only a currency band", "Britain −14 %" under a
 * line still saying "8 % higher in 1972".
 */
export function swingCause(run: EuropeRun, year: number): SwingCause | null {
  if (startOf(run) !== 1950 || year > 1990) return null
  const mine = played(run).founding?.outcome.years.find((y) => y.year === year)
  const past = played(historyRunCached(run.seed, 1950)).founding?.outcome.years.find((y) => y.year === year)
  if (mine === undefined || past === undefined) return null
  const gaps = mine.members
    .filter((m) => m.member)
    .flatMap((m) => {
      const p = past.members.find((x) => x.id === m.id)
      return p === undefined || p.income <= 0 ? [] : [{ id: m.id, rel: m.income / p.income - 1 }]
    })
    .sort((a, b) => Math.abs(b.rel) - Math.abs(a.rel))
  const top = gaps[0]
  if (top === undefined || Math.abs(Math.round(top.rel * 100)) < BARS.output) return null
  const rel = Math.round(top.rel * 100)
  let best: SwingCause['cause'] = null
  run.decisions.forEach((d, index) => {
    const stop = stopById(d.stop)
    if (stop === undefined || stop.year > year) return
    const reading = againstHistoryAt(run, index)
    if (reading === null || reading.same) return
    const a = played(reading.yours).founding?.outcome.years.find((y) => y.year === year)?.members.find((m) => m.id === top.id)
    const b = played(reading.theirs).founding?.outcome.years.find((y) => y.year === year)?.members.find((m) => m.id === top.id)
    if (a === undefined || b === undefined || b.income <= 0) return
    const points = Math.round((a.income / b.income - 1) * 100)
    if (Math.sign(points) !== Math.sign(rel) || Math.abs(points) * 2 < Math.abs(rel)) return
    if (best === null || Math.abs(points) > Math.abs(best.points)) best = { stop, label: reading.label, points, score: reading.points }
  })
  const who = foundingName(top.id)
  const figure = `${who}: output per head ${Math.abs(rel)}\u00a0% ${rel > 0 ? 'above' : 'below'} history’s choices in ${year}`
  const found = best as SwingCause['cause']
  const text =
    found === null
      ? `${figure}. No one choice of yours makes half of it: it is how your choices combine in the model.`
      : // "14 points of it" read as score points beside "Better · 1957" (tester round 10): a share of output, in %,
        // and where the choice's score has the other sign, why (QUESTIONS #74).
        `${figure}; your choice of ${found.stop.year} alone makes ${Math.abs(found.points)}\u00a0% of it: ${found.label}.${
          wholePoints(found.score) !== 0 && Math.sign(found.score) !== Math.sign(rel)
            ? ` It still scores ${found.score > 0 ? '+' : '−'}${Math.abs(wholePoints(found.score))} on your final score: the score counts every year to 2040, jobs, prices and trade, not this year’s output alone.`
            : ''
        }`
  return { id: top.id, who, year, rel, cause: found, text }
}

const HISTORY_RUNS = new Map<string, EuropeRun>()
function historyRunCached(seed: string, start: 1950 | 1991): EuropeRun {
  const key = `${seed}|${start}`
  const hit = HISTORY_RUNS.get(key)
  if (hit !== undefined) return hit
  const run = continueWithHistory(start === 1950 ? { seed, decisions: [], start } : { seed, decisions: [] })
  HISTORY_RUNS.set(key, run)
  return run
}

// ---------------------------------------------------------------- a card's own upside and risk (QUESTIONS #69)

/** How far ahead a key's upside and risk look: fifteen years from the card's effect (a decade and a half). */
export const KEY_HORIZON = 15

/** The members of the currency or founding economies at the table: those a key may name. */
function economiesAtTable(view: StopView, card: ReformCard): Set<string> {
  const ids = new Set<string>([...view.state.members, ...(card.refuseEntry ?? []), ...(Object.keys(card.admitAt ?? {}) as PolityId[])])
  const out = new Set<string>()
  for (const id of ids) {
    const economy = POLITIES.find((p) => p.id === id)?.economy
    if (economy !== null && economy !== undefined) out.add(economy)
    const early = foundingEconomyOf(id as PolityId)
    if (early !== null) out.add(early)
  }
  return out
}

const OWN = new Map<string, { readonly upside: Gap | null; readonly risk: Gap | null }>()

/**
 * A card's own upside and risk (tester round 8: in 1986 every key, "Propose nothing" included, carried the
 * same Greece and Netherlands lines; Greece from 1950; "Pays: Belgium gains" beside "Risk: … in Belgium").
 * Read on the card's own arm: the card alone, held passing, against signing nothing, history's choices
 * after both; within `KEY_HORIZON` years of its effect; naming only countries at the table (or the ones the
 * card names). One country is never both the upside and the risk: the stronger is said. None for "Propose
 * nothing", and none for a card that changes nothing by itself.
 */
export function cardOwnOutlook(view: StopView, run: EuropeRun, cardId: string): { readonly upside: Gap | null; readonly risk: Gap | null } {
  const none = { upside: null, risk: null }
  const card = cardsOf(view.stop).find((c) => c.id === cardId)
  if (card === undefined || card.kind === 'nothing' || inert(card)) return none
  const key = `${keyOf(run, -6)}|${view.stop.id}|${cardId}`
  const hit = OWN.get(key)
  if (hit !== undefined) return hit
  const a = played(onHistory(run, { stop: view.stop.id, cards: [cardId], onRefusal: 'abandon', forced: true }))
  const b = played(onHistory(run, { stop: view.stop.id, cards: ['nothing'] }))
  // Never a year already reached (tester round 9: "Risk: lower output per head in Britain by 1972" on the 1972 table).
  const from = Math.max(card.effective ?? view.stop.effective ?? view.stop.year, view.stop.year + 1)
  const to = Math.min(LAST_YEAR, from + KEY_HORIZON)
  if (from > to) return none
  const table = economiesAtTable(view, card)
  const accept = (gap: Gap): boolean => gap.id === undefined || table.has(gap.id)
  let upside = strongestGap(a, b, from, to, null, true, accept)
  let risk = strongestGap(a, b, from, to, null, false, accept)
  upside = upside !== null && upside.strength >= RISK_STRENGTH ? upside : null
  risk = risk !== null && risk.strength >= RISK_STRENGTH ? risk : null
  if (upside !== null && risk !== null && upside.who === risk.who) {
    if (upside.strength >= risk.strength) risk = null
    else upside = null
  }
  const value = { upside, risk }
  if (OWN.size > 600) OWN.delete(OWN.keys().next().value!)
  OWN.set(key, value)
  return value
}
