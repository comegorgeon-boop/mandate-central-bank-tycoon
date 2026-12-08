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
import { FOUNDING_MEMBERS } from './founding.ts'
import { HISTORICAL_SHOCKS, HISTORY_MEMBERS, LAST_YEAR, runHistory, type HistoryChoices, type HistoryOutcome } from './history.ts'
import { verdict } from './strategies.ts'
import {
  STOPS,
  applyCards,
  cardAvailable,
  cardsOn,
  cardsOf,
  historyDecision,
  nextStop,
  playEurope,
  previewOf,
  proposalsOf,
  standingOf,
  startOf,
  toggleCard,
  type EuropeResult,
  type EuropeRun,
  type EuropeStop,
  type ReformCard,
  type StopView,
} from './europe.ts'
import { POLITIES, roadVerdict, type PolityId } from './support.ts'

/**
 * The bars a gap must pass to be said, chosen before any count was taken,
 * each from a step the screens already treat as news:
 * - unemployment and inflation: 3 points, the "much" of the cards' projection
 *   line (`projectionLine`), after rounding to whole percent as shown;
 * - a borrowing cost: 1.5 points over Germany, three-quarters of the 2-point
 *   level from which the years' screen names one (`NERVOUS_BP`);
 * - support: 2 points in one country, the smallest change the effect screen's
 *   chips show as more than noise (the defeat costs 1 to 4).
 */
export const BARS = { jobs: 3, inflation: 3, spreadBp: 150, support: 2 } as const

/** The score gap to 2024 that makes a fork without a gap in jobs: the cards' "much" (`projectionLine`, 5 × `SCORE_STEP`). */
export const FORK_SCORE = 5

/** The horizon of a crisis fork: four years, as the cards' projection reads, and at least into the euro's first years. */
export const forkHorizon = (year: number): number => Math.min(LAST_YEAR, Math.max(year + 4, 2003))

/** One choice in the ledger: what the player signed (and that stands), or turned down where history signed. */
export interface LedgerEntry {
  readonly stop: EuropeStop
  readonly index: number
  readonly kind: 'signed' | 'declined'
  /** The card signed, or history's card turned down (the first, where history signed several). */
  readonly card: ReformCard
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
}

export interface Gap {
  readonly series: 'jobs' | 'inflation' | 'spread' | 'exit' | 'break'
  /** Who: a member of the economy ("Spain"). */
  readonly who: string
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

/** `scoreOfRun` on the cached road. */
function scoreOf(run: EuropeRun): number {
  const result = played(run)
  return roadVerdict(result) + (result.founding?.verdict ?? 0)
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
  const steps: ReadonlyArray<{ index: number; passed: boolean; parts?: readonly string[] }> = stop.year < 1991 ? (result.founding?.steps ?? []) : result.steps
  return steps.some((s) => s.index === own && s.passed && (s.parts === undefined || s.parts.includes(card.id)))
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
    for (const card of signed) {
      if (!stands(run, result, index, card)) continue
      const rest = decision.cards.filter((id) => id !== card.id)
      const arm: EuropeRun = { ...run, decisions: run.decisions.map((d, j) => (j === index ? { ...d, cards: rest.length === 0 ? ['nothing'] : rest } : d)) }
      const carried = (moves(card) || card.optOuts !== undefined) && passedAt(run, result, index) === true && passedAt(arm, played(arm), index) === false
      out.push({ stop, index, kind: 'signed', card, count: 1, arm, carried })
    }
    const view = viewBefore(run, index)
    if (view === null || view.stop.id !== stop.id) return
    const record = historyDecision(stop, view.facts)
    const available = new Set(cardsOn(view).filter((c) => cardAvailable(c, view.standing, view.founding, view.state)).map((c) => c.id))
    const turned = cardsOf(stop).filter((c) => record.cards.includes(c.id) && c.kind !== 'nothing' && available.has(c.id) && !decision.cards.includes(c.id))
    if (turned.length === 0) return
    let cards = decision.cards.filter((id) => id !== 'nothing')
    for (const card of turned) cards = toggleCard(stop, cards, card.id)
    const arm: EuropeRun = {
      ...run,
      decisions: run.decisions.map((d, j) => (j === index ? { ...d, cards, onRefusal: d.onRefusal ?? record.onRefusal ?? 'revote' } : d)),
    }
    out.push({ stop, index, kind: 'declined', card: turned[0]!, count: turned.length, arm, carried: false })
  })
  return out
}

// ---------------------------------------------------------------- the gaps

/** The strongest gap between two roads, from `from` to `to`, among the readings the years' screen shows. */
export function strongestGap(yours: EuropeResult, arm: EuropeResult, from: number, to: number): Gap | null {
  let best: Gap | null = null
  const offer = (gap: Gap): void => {
    if (!quotable(gap)) return
    if (best === null || gap.strength > best.strength) best = gap
  }
  // The founding economy, as the years' screen draws it (to 1990).
  for (const year of (yours.founding?.outcome.years ?? []).filter((y) => y.year >= from && y.year <= Math.min(to, 1990))) {
    const other = arm.founding?.outcome.years.find((y) => y.year === year.year)
    if (other === undefined) continue
    for (const m of year.members) {
      const a = other.members.find((x) => x.id === m.id)
      if (a === undefined || !m.member || !a.member) continue
      const jobs = Math.round(m.unemployment) - Math.round(a.unemployment)
      if (Math.abs(jobs) >= BARS.jobs)
        offer({ series: 'jobs', who: foundingName(m.id), year: year.year, yours: m.unemployment, theirs: a.unemployment, strength: Math.abs(jobs) / BARS.jobs, good: jobs < 0, floor: (FOUNDING_MEMBERS.find((f) => f.id === m.id)?.natural ?? 2) / 2 })
      const prices = Math.round(m.inflation) - Math.round(a.inflation)
      if (Math.abs(prices) >= BARS.inflation)
        offer({ series: 'inflation', who: foundingName(m.id), year: year.year, yours: m.inflation, theirs: a.inflation, strength: Math.abs(prices) / BARS.inflation, good: prices < 0 })
    }
  }
  // The euro years' economy.
  for (const year of yours.outcome.years.filter((y) => y.year >= from && y.year <= to)) {
    const other = arm.outcome.years.find((y) => y.year === year.year)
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
        offer({ series: 'exit', who: euroName(m.id), year: year.year, yours: m.exited ? 1 : 0, theirs: a.exited ? 1 : 0, strength: 4, good: !m.exited })
        continue
      }
      if (!m.inArea || !a.inArea) continue
      const jobs = Math.round(m.unemployment) - Math.round(a.unemployment)
      if (Math.abs(jobs) >= BARS.jobs)
        offer({ series: 'jobs', who: euroName(m.id), year: year.year, yours: m.unemployment, theirs: a.unemployment, strength: Math.abs(jobs) / BARS.jobs, good: jobs < 0, floor: (HISTORY_MEMBERS.find((h) => h.id === m.id)?.naturalUnemployment ?? 4) / 2 })
      const spread = m.spread - a.spread
      if (Math.abs(spread) >= BARS.spreadBp && Math.max(m.spread, a.spread) >= 200)
        offer({ series: 'spread', who: euroName(m.id), year: year.year, yours: m.spread, theirs: a.spread, strength: Math.abs(spread) / BARS.spreadBp, good: spread < 0 })
      const prices = Math.round(m.inflation) - Math.round(a.inflation)
      if (Math.abs(prices) >= BARS.inflation)
        offer({ series: 'inflation', who: euroName(m.id), year: year.year, yours: m.inflation, theirs: a.inflation, strength: Math.abs(prices) / BARS.inflation, good: prices < 0 })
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
function quotable(gap: Gap): boolean {
  if (gap.series === 'jobs') return Math.min(gap.yours, gap.theirs) >= (gap.floor ?? 2)
  if (gap.series === 'inflation') return Math.min(gap.yours, gap.theirs) >= 0
  // Greece's own peak in 2012, about 30 points over Germany, is the record's widest.
  if (gap.series === 'spread') return Math.max(gap.yours, gap.theirs) <= 3000
  return true
}

/** The first year of an exit or a breakup on whichever road has it, to name the year it happens. */
function firstYear(result: EuropeResult, gap: Gap): number {
  const id = HISTORY_MEMBERS.find((m) => capital(m.name) === gap.who)?.id
  const year = result.outcome.years.find((y) => (gap.series === 'break' ? y.broken : y.members.some((m) => m.id === id && m.exited)))
  return year?.year ?? gap.year
}

/** The clause after the lead: what the gap is, with "without it" (signed) or "with it" (declined). */
function gapText(gap: Gap, kind: 'signed' | 'declined', yours: EuropeResult, arm: EuropeResult): string {
  const other = kind === 'signed' ? 'without it' : 'with it'
  switch (gap.series) {
    case 'jobs':
      return `${gap.who} at ${pct(gap.yours)} jobless in ${gap.year}, not ${pct(gap.theirs)} ${other}.`
    case 'inflation':
      return `${gap.who} at ${pct(gap.yours)} inflation in ${gap.year}, not ${pct(gap.theirs)} ${other}.`
    case 'spread':
      return `${gap.who} borrows at ${points(gap.yours)} points over Germany in ${gap.year}, not ${points(gap.theirs)} ${other}.`
    case 'exit': {
      const many = gap.who.toLowerCase().endsWith('states')
      const [stay, leave, it] = many ? ['stay', 'leave', 'they'] : ['stays', 'leaves', 'it']
      return gap.good
        ? `${gap.who} ${stay} in the euro; ${other}, ${it} ${leave} in ${firstYear(arm, gap)}.`
        : `${gap.who} ${leave} the euro in ${firstYear(yours, gap)}; ${other}, ${it} ${stay}.`
    }
    case 'break':
      return gap.good ? `the euro holds; ${other}, it breaks apart in ${firstYear(arm, gap)}.` : `the euro breaks apart in ${firstYear(yours, gap)}; ${other}, it holds.`
  }
}

/** "“Banking union now”, 2008" or "Turning down “The Pact”, 1997". */
export function leadOf(entry: LedgerEntry): string {
  const name = `“${entry.card.label}”`
  if (entry.kind === 'signed') return entry.carried ? `${name}, which carried the ${entry.stop.year} treaty` : `${name}, ${entry.stop.year}`
  return entry.count > 1 ? `Turning down history’s choice, ${entry.stop.year}` : `Turning down ${name}, ${entry.stop.year}`
}

function lineOf(entry: LedgerEntry, gap: Gap, yours: EuropeResult, arm: EuropeResult): TiedLine {
  return { entry, gap, lead: leadOf(entry), text: capital(gapText(gap, entry.kind, yours, arm)), good: gap.good }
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
    const gap = strongestGap(yours, arm, Math.max(from, entry.stop.effective ?? entry.stop.year), to)
    if (gap !== null) found.push(lineOf(entry, gap, yours, arm))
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

/**
 * The effect screen of the stop just decided: for each choice made there
 * (each signed card that stands, and turning history down), what moved
 * because of it, against the same road without it, the support at once and
 * the economy to 2024. At most `limit`, the strongest first.
 */
export function immediateLines(run: EuropeRun, stopId: string, limit = 2): ImmediateLine[] {
  const yours = played(run)
  const stop = stopById(stopId)
  if (stop === undefined) return []
  const mine = scoreOf(run)
  const out: ImmediateLine[] = []
  for (const entry of ledgerOf(run, stopId)) {
    const arm = played(entry.arm)
    const gap = strongestGap(yours, arm, entry.card.effective ?? stop.effective ?? stop.year, LAST_YEAR)
    const now = supportAt(yours, stop.year + 1)
    const then = supportAt(arm, stop.year + 1)
    let support: SupportGap | null = null
    for (const id of Object.keys(now) as PolityId[]) {
      const change = Math.round((now[id] ?? 0) - (then[id] ?? now[id] ?? 0))
      if (Math.abs(change) >= BARS.support && (support === null || Math.abs(change) > Math.abs(support.change))) support = { polity: id, who: polityName(id), change }
    }
    if (gap === null && support === null) continue
    const parts: string[] = []
    if (support !== null) parts.push(`support in ${support.who} ${support.change > 0 ? '+' : '\u2212'}${Math.abs(support.change)}`)
    if (gap !== null) parts.push(gapText(gap, entry.kind, yours, arm).replace(/\.$/, ''))
    const score = scoreOf(entry.arm) - mine
    out.push({
      entry,
      lead: leadOf(entry),
      gap,
      support,
      text: `${capital(parts.join('; '))}.`,
      good: gap !== null ? gap.good : (support?.change ?? 0) > 0,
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

// ---------------------------------------------------------------- the crisis fork

export interface ForkOption {
  readonly id: string
  readonly label: string
  /** The worst jobless rate among the members to the horizon, if it passes. */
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
  readonly options: readonly ForkOption[]
}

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
  const peaks = (outcome: HistoryOutcome): Map<string, number> => {
    const out = new Map<string, number>()
    for (const year of outcome.years.filter((y) => y.year >= Math.max(1999, stop.year + 1) && y.year <= horizon)) {
      for (const m of year.members) if ((m.inArea || m.exited) && m.id !== 'rest') out.set(m.id, Math.max(out.get(m.id) ?? 0, m.unemployment))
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
    raw.push({ card, peaks: peaks(outcome), passes, support, score: verdict(outcome, choices) - verdict(base.outcome, base.choices) })
  }
  // The reading: the member whose worst year the answers move most (Greece at its third programme,
  // Spain in the banking crisis), so the fork shows where the choice bites; ties go to the deepest slump.
  const ids = [...new Set(raw.flatMap((r) => [...r.peaks.keys()]))].filter((id) => raw.every((r) => r.peaks.has(id)))
  const spreadOf = (id: string): number => {
    const values = raw.map((r) => r.peaks.get(id)!)
    return Math.max(...values) - Math.min(...values)
  }
  const deepest = (id: string): number => Math.max(...raw.map((r) => r.peaks.get(id)!))
  const member = [...ids].sort((a, b) => spreadOf(b) - spreadOf(a) || deepest(b) - deepest(a))[0]
  if (member === undefined) return null
  const who = euroName(member)
  const options: ForkOption[] = raw.map((r) => ({
    id: r.card.id,
    label: r.card.label,
    outcome: r.peaks.get(member)!,
    passes: r.passes,
    support: r.support,
    score: r.score,
    history: r.card.history === true,
  }))
  if (options.length < 2) return null
  // A real fork: the answers part by the bar a tied-back line needs (3 points of the worst jobless
  // rate), or by the cards' "much" on the score to 2024 (5 points). Below both, no fork is drawn.
  const values = options.map((o) => o.outcome)
  const scores = options.map((o) => o.score)
  if (Math.max(...values) - Math.min(...values) < BARS.jobs && Math.max(...scores) - Math.min(...scores) < FORK_SCORE) return null
  return { horizon, who, options }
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
export function priceOf(view: StopView, cardId: string): string | null {
  const preview = previewOf(view, [cardId])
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
