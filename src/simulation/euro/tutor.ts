/**
 * The treaty table on the same difficulty scale as the rate game (BRIEF,
 * PHASE 2bis, points 3 and 8): difficulty is information.
 *
 * - easy: an adviser names a package, and following it at every table keeps
 *   the union whole (`tutor.test.ts`). It is the expert's road (`strategies.ts`)
 *   walked from wherever the player stands: one step per lever toward what the
 *   expert has built by that year, trimmed until the Council passes it.
 * - medium: omniscient. The table shows what the package does to the era it
 *   opens, against signing nothing — the history model is deterministic and
 *   costs a fraction of a millisecond, so this is the model's own answer.
 * - hard: the debate alone, as the governments had it.
 *
 * Pure. No React, no network, no randomness.
 */

import type { Difficulty } from '../types/core.ts'
import { LEVERS, LEVER_MAX, type Architecture, type Lever } from './architecture.ts'
import { putToCouncil } from './council.ts'
import { LAST_YEAR, runHistory, type HistoryMemberId, type HistoryOutcome } from './history.ts'
import { REFERENCE_STRATEGIES } from './strategies.ts'
import { TREATY_TABLES, choicesFrom, eraEnd, onTheTable, signable, type TableDecision } from './tables.ts'

/** What each difficulty shows at the table. */
export function tableHelp(difficulty: Difficulty): 'adviser' | 'preview' | 'debate' {
  return difficulty === 'easy' ? 'adviser' : difficulty === 'medium' ? 'preview' : 'debate'
}

/** What the expert has standing in `year`. */
function expertAt(year: number): Architecture {
  const timeline = REFERENCE_STRATEGIES.expert.timeline
  let standing = timeline[0]?.architecture
  for (const entry of timeline) if (entry.from <= year) standing = entry.architecture
  if (standing === undefined) throw new Error('empty expert timeline')
  return standing
}

/**
 * Levers in the order the adviser gives them up when the Council balks: the
 * cheapest insurance against the coming crisis is kept longest.
 */
const KEEP_FIRST: readonly Lever[] = [
  'lastResort',
  'bankingUnion',
  'unemploymentReinsurance',
  'mobility',
  'structuralFunds',
  'federalBudget',
  'commonDebt',
  'fiscalRules',
  'wageFloor',
]

export interface TableAdvice {
  readonly architecture: Architecture
  /** For an admission table: the adviser's answer. */
  readonly admitted?: boolean
}

/** Easy's adviser: the package to sign at the table at `index`. */
export function tableAdvice(decisions: readonly TableDecision[], index: number): TableAdvice {
  const table = TREATY_TABLES[index]
  const base = decisions[decisions.length - 1]?.architecture ?? REFERENCE_STRATEGIES.expert.timeline[0]!.architecture
  if (table === undefined) return { architecture: base }
  const target = expertAt(table.year)

  let proposal: Architecture = { ...base }
  for (const lever of LEVERS) {
    if (!onTheTable(lever, index)) continue
    const toward = Math.sign(target[lever] - base[lever])
    const next = Math.max(0, Math.min(LEVER_MAX[lever], base[lever] + toward))
    proposal = { ...proposal, [lever]: next }
  }
  // Trim, least needed first, until the Council of that year passes it.
  for (const lever of [...KEEP_FIRST].reverse()) {
    if (putToCouncil(base, proposal, table.severity).passed) break
    proposal = { ...proposal, [lever]: base[lever] }
  }
  if (!signable(base, proposal, index) || !putToCouncil(base, proposal, table.severity).passed) proposal = base

  return {
    architecture: proposal,
    ...(table.admission === undefined
      ? {}
      : { admitted: !REFERENCE_STRATEGIES.expert.refused.includes(table.admission) }),
  }
}

export interface EraReading {
  /** The member worst hit in the era, and its peak unemployment. */
  readonly worst: { readonly member: HistoryMemberId; readonly unemployment: number }
  /** Members that left during the era. */
  readonly exits: readonly HistoryMemberId[]
  readonly broken: boolean
}

function readEra(outcome: HistoryOutcome, from: number, to: number): EraReading {
  let worst: EraReading['worst'] = { member: outcome.peakUnemployment.member, unemployment: -Infinity }
  const exits = new Set<HistoryMemberId>()
  let broken = false
  for (const year of outcome.years) {
    if (year.year < from || year.year > to) continue
    if (year.broken) broken = true
    for (const member of year.members) {
      if (member.exited) exits.add(member.id)
      if (member.inArea && member.unemployment > worst.unemployment) {
        worst = { member: member.id, unemployment: member.unemployment }
      }
    }
  }
  // Exits that happened before this era are not this era's.
  const before = new Set(
    outcome.years.filter((y) => y.year < from).flatMap((y) => y.members.filter((m) => m.exited).map((m) => m.id)),
  )
  return { worst, exits: [...exits].filter((id) => !before.has(id)), broken }
}

export interface EraPreview {
  readonly from: number
  readonly to: number
  readonly signed: EraReading
  readonly nothing: EraReading
  /**
   * The rest of history, if nothing more is ever signed. An institution
   * started in a calm era pays in the next crisis, not in its own years: a
   * preview of the era alone would tell a medium player that the banking
   * union signed in the crash did nothing.
   */
  readonly rest: { readonly to: number; readonly signed: EraReading; readonly nothing: EraReading }
}

/** Medium's preview: the era this table opens, with the package and without. */
export function eraPreview(
  decisions: readonly TableDecision[],
  index: number,
  proposal: TableDecision,
): EraPreview | null {
  const table = TREATY_TABLES[index]
  if (table === undefined) return null
  const base = decisions[decisions.length - 1]?.architecture ?? REFERENCE_STRATEGIES.expert.timeline[0]!.architecture
  const from = table.year
  const to = eraEnd(index)
  const signed = runHistory(choicesFrom([...decisions, proposal]))
  const nothing = runHistory(choicesFrom([...decisions, { ...proposal, architecture: base }]))
  return {
    from,
    to,
    signed: readEra(signed, from, to),
    nothing: readEra(nothing, from, to),
    rest: { to: LAST_YEAR, signed: readEra(signed, from, LAST_YEAR), nothing: readEra(nothing, from, LAST_YEAR) },
  }
}
