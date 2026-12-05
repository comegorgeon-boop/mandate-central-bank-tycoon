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

import { LEVERS, LAUNCH_ARCHITECTURE, type Architecture } from './architecture.ts'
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
  { year: 2001, crisis: false, severity: 0, title: 'A twelfth member', moment: 'Greece meets the criteria on paper.', admission: 'gr' },
  { year: 2004, crisis: false, severity: 0, title: 'The quiet years', moment: 'Spreads have vanished. Credit is cheap where inflation is high.' },
  { year: 2008, crisis: true, severity: 1, title: 'The crash', moment: 'Banks fail across the Atlantic. The housing booms turn.' },
  { year: 2010, crisis: true, severity: 1, title: 'The sovereign crisis', moment: 'A deficit is revised. Markets ask who is next.' },
  { year: 2012, crisis: true, severity: 1.6, title: 'Whatever it takes?', moment: 'Spreads at records. The currency itself is in question.' },
  { year: 2014, crisis: false, severity: 0, title: 'After the storm', moment: 'Spreads fall back. Unemployment does not.' },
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
