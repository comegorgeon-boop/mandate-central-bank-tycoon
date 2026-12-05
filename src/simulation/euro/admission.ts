/**
 * The admission card (BRIEF phase 3, "qui entre dans l'euro"): what the
 * treaty checks, and what it does not.
 *
 * The criteria are nominal and read from published figures the year before
 * the table: inflation, the deficit as reported, the debt, the long rate.
 * Beside them, what they miss — real convergence (out of work above the area,
 * prices still catching up, which the one rate will meet too low) and
 * openness (McKinnon: the more a member trades with the area, the less its
 * own exchange rate was doing for it). The card judges nothing; the verdict
 * does, later.
 *
 * Pure. No React, no network, no randomness.
 */

import { HISTORY_MEMBERS, runHistory, type HistoryChoices, type HistoryMemberId } from './history.ts'

export interface Criterion {
  readonly id: 'inflation' | 'deficit' | 'debt' | 'longRate'
  readonly label: string
  readonly value: number
  readonly limit: number
  readonly met: boolean
}

export interface AdmissionCard {
  readonly member: HistoryMemberId
  readonly name: string
  /** The year the figures are read from: the one before the table. */
  readonly year: number
  readonly criteria: readonly Criterion[]
  /** Unemployment above the area's, points. */
  readonly unemploymentGap: number
  /** How far its prices run ahead of the area's as incomes catch up, points a year. */
  readonly catchUp: number
  /** Trade with the area, share of output. */
  readonly openness: number
}

/** The card for a member asking to join at `year`, on the choices made so far. */
export function admissionCard(member: HistoryMemberId, year: number, choices: HistoryChoices): AdmissionCard {
  const profile = HISTORY_MEMBERS.find((m) => m.id === member)
  const years = runHistory(choices).years
  const record = years.find((y) => y.year === year - 1)
  const earlier = years.find((y) => y.year === year - 3)?.members.find((m) => m.id === member)
  const self = record?.members.find((m) => m.id === member)
  const inside = record?.members.filter((m) => m.inArea) ?? []
  // The reference: the three lowest inflation rates in the area (the treaty's
  // "three best performing"), plus 1.5 points.
  const lowest = [...inside].sort((a, b) => a.inflation - b.inflation).slice(0, 3)
  const reference = lowest.length === 0 ? 2 : lowest.reduce((s, m) => s + m.inflation, 0) / lowest.length
  const weightOf = (id: HistoryMemberId) => HISTORY_MEMBERS.find((m) => m.id === id)?.weight ?? 0
  const total = inside.reduce((s, m) => s + weightOf(m.id), 0) || 1
  const areaUnemployment = inside.reduce((s, m) => s + weightOf(m.id) * m.unemployment, 0) / total
  const inflation = self?.inflation ?? 0
  const deficit = self?.reportedDeficit ?? 0
  const debt = self?.debt ?? 0
  const spread = self?.spread ?? 0
  const criteria: Criterion[] = [
    { id: 'inflation', label: 'Inflation', value: inflation, limit: reference + 1.5, met: inflation <= reference + 1.5 },
    { id: 'deficit', label: 'Deficit, as reported', value: deficit, limit: 3, met: deficit <= 3 },
    // Read as the treaty was in practice: above 60 % passes if falling.
    { id: 'debt', label: 'Debt', value: debt, limit: 60, met: debt <= 60 || (earlier !== undefined && debt < earlier.debt) },
    { id: 'longRate', label: 'Long rate over the area', value: spread / 100, limit: 2, met: spread <= 200 },
  ]
  return {
    member,
    name: profile?.name ?? member,
    year: year - 1,
    criteria,
    unemploymentGap: (self?.unemployment ?? 0) - areaUnemployment,
    catchUp: profile?.inflationDrift ?? 0,
    openness: profile?.openness ?? 0,
  }
}
