/**
 * The treaty tables of the construction campaign: when the governments sit
 * down, whether they sit down in a crisis, and what is on the table besides
 * the architecture (an admission).
 *
 * One step per lever per table: an institution is built in stages, so the
 * order of the player's choices matters — what was started in 2004 can be
 * finished in 2010, what was never started cannot be conjured in a crisis.
 *
 * Pure. No React, no network, no randomness.
 */

import { LEVERS, LAUNCH_ARCHITECTURE, type Architecture, type Lever } from './architecture.ts'
import type { HistoryChoices, HistoryMemberId } from './history.ts'
import { LAST_YEAR } from './history.ts'

export interface TreatyTable {
  readonly year: number
  /** A crisis moves the Council toward yes (`council.ts`). */
  readonly crisis: boolean
  /**
   * How hard the crisis presses on the creditors themselves (0 calm, 1 an
   * ordinary crisis): 2012's breakup fear reached their banks, 2020 hit
   * everyone at once.
   */
  readonly severity: number
  readonly title: string
  /** One line: what is happening when the table convenes. */
  readonly moment: string
  /** A member asking to join, decided at this table. */
  readonly admission?: HistoryMemberId
}

export const TREATY_TABLES: readonly TreatyTable[] = [
  { year: 1999, crisis: false, severity: 0, title: 'Maastricht, in force', moment: 'Eleven currencies become one. The pact is the only rule.' },
  { year: 2001, crisis: false, severity: 0, title: 'A twelfth member', moment: 'Greece asks to join: a debt far over the line, a deficit reported under it.', admission: 'gr' },
  { year: 2004, crisis: false, severity: 0, title: 'The quiet years', moment: 'Spreads have vanished. Credit is cheap where inflation is high.' },
  { year: 2008, crisis: true, severity: 1, title: 'The crash', moment: 'Banks fail across the Atlantic. The housing booms turn.' },
  { year: 2010, crisis: true, severity: 1, title: 'The sovereign crisis', moment: 'A deficit is revised. Markets ask who is next.' },
  { year: 2012, crisis: true, severity: 1.6, title: 'Whatever it takes?', moment: 'Spreads at records. The currency itself is in question.' },
  { year: 2014, crisis: false, severity: 0, title: 'After the storm', moment: 'Spreads fall back. Unemployment does not. The Baltic states ask to join.', admission: 'east' },
  { year: 2016, crisis: false, severity: 0, title: 'The long recovery', moment: 'Growth returns slowly. The rate is at the floor.' },
  { year: 2020, crisis: true, severity: 2, title: 'The pandemic', moment: 'Everyone is hit at once, and the hardest-hit owe the most.' },
  { year: 2022, crisis: true, severity: 1, title: 'The energy shock', moment: 'Gas prices multiply. Inflation returns.' },
]

/** The last year an era starting at `table` covers. */
export function eraEnd(index: number): number {
  const next = TREATY_TABLES[index + 1]
  return next === undefined ? LAST_YEAR : next.year - 1
}

/** Whether `to` moves no lever more than one step away from `from`. */
export function withinOneStep(from: Architecture, to: Architecture): boolean {
  return LEVERS.every((lever) => Math.abs(to[lever] - from[lever]) <= 1)
}

/**
 * The crisis each institution answers (BRIEF, PHASE 2bis, point 8).
 *
 * > « chaque institution arrive comme la réponse à une crise qu'on vient de
 * > vivre (c'est l'histoire, pas un outil caché) »
 *
 * A lever goes on the table at the table of the crisis that showed it was
 * missing, never before: the crash of 2008 showed banks were national and
 * their losses were not, 2010 that a member could lose its market with no
 * lender behind it and no insurance for its unemployed, 2020 that a shock
 * hitting everyone needed money nobody had alone. What was argued for at
 * Maastricht itself — a federal budget, mobility, the funds, a pact, a wage
 * floor — is there from the start.
 *
 * Foresight still pays, and is still the game: the 2008 table sits before the
 * sovereign crisis, so a banking union started in the crash is half built
 * when the spreads open, and a backstop signed in 2010 is there for 2012.
 */
export const BORN_OF: Readonly<Partial<Record<Lever, { readonly year: number; readonly why: string }>>> = {
  bankingUnion: { year: 2008, why: 'The crash showed the banks were national and their losses were not.' },
  lastResort: { year: 2010, why: 'A member lost its market, and nothing stood behind it.' },
  unemploymentReinsurance: { year: 2010, why: 'Unemployment doubled in one member while its budget shrank.' },
  commonDebt: { year: 2020, why: 'One shock hit everyone, and the hardest hit owed the most.' },
}

/** Whether a lever can be moved at the table at `index`. */
export function onTheTable(lever: Lever, index: number): boolean {
  const year = TREATY_TABLES[index]?.year ?? Infinity
  return year >= (BORN_OF[lever]?.year ?? 0)
}

/** Whether a lever reaches the table for the first time at `index`. */
export function newAtTable(lever: Lever, index: number): boolean {
  const born = BORN_OF[lever]
  return born !== undefined && TREATY_TABLES[index]?.year === born.year
}

/** Whether `to` is a package the table at `index` may sign from `from`. */
export function signable(from: Architecture, to: Architecture, index: number): boolean {
  return withinOneStep(from, to) && LEVERS.every((lever) => onTheTable(lever, index) || to[lever] === from[lever])
}

/** What the player decided at one table. */
export interface TableDecision {
  readonly architecture: Architecture
  /** For an admission table: whether the member was let in. */
  readonly admitted?: boolean
}

/** The model's choices from the decisions taken so far (one per table, in order). */
export function choicesFrom(decisions: readonly TableDecision[]): HistoryChoices {
  const refused: HistoryMemberId[] = []
  const timeline = decisions.map((decision, index) => {
    const table = TREATY_TABLES[index]
    if (table?.admission !== undefined && decision.admitted === false) refused.push(table.admission)
    return { from: table?.year ?? LAST_YEAR, architecture: decision.architecture }
  })
  return {
    refused,
    timeline: timeline.length === 0 ? [{ from: TREATY_TABLES[0].year, architecture: LAUNCH_ARCHITECTURE }] : timeline,
  }
}
