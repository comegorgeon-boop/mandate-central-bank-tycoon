/**
 * Rodrik's political trilemma, read off the architecture (BRIEF phase 3, the
 * treaty table's aid: "Pick two, again").
 *
 * Deep integration, nations that stay sovereign, and politics that answer to
 * voters: two at most. A monetary union is already deep integration, so the
 * euro only ever chooses between the two other corners:
 * - money moved by a budget the area votes in common — democracy moves up to
 *   the union, and the nations give up the purse (the federal corner);
 * - nations keep their budgets, but rules, programmes or the markets decide
 *   what those budgets may do — votes at home count for less (the golden
 *   straitjacket).
 * It is the prologue's trilemma one floor up: there it was rates and
 * capital, here it is purses and parliaments.
 *
 * Pure. No React, no network, no randomness.
 */

import type { Architecture } from './architecture.ts'

export type RodrikCorner = 'federal' | 'straitjacket'

export interface RodrikReading {
  readonly corner: RodrikCorner
  readonly integration: true
  readonly sovereignty: boolean
  readonly democracy: boolean
  /** What binds the national budgets in the straitjacket. */
  readonly bind: 'rules' | 'programmes' | 'markets' | null
}

export function rodrik(architecture: Architecture): RodrikReading {
  // A common purse voted in common: a federal budget with a real size, or
  // common debt beside a federal budget. A political union brings both
  // (`inForce`): the final screen of a federal Europe read "the nations keep
  // their budgets, but the bond markets decide" (QUESTIONS #58).
  const federal =
    architecture.politicalUnion === 1 || architecture.federalBudget >= 2 || (architecture.federalBudget >= 1 && architecture.commonDebt >= 1)
  if (federal) return { corner: 'federal', integration: true, sovereignty: false, democracy: true, bind: null }
  const bind = architecture.fiscalRules >= 1 ? 'rules' : architecture.lastResort >= 1 ? 'programmes' : 'markets'
  return { corner: 'straitjacket', integration: true, sovereignty: true, democracy: false, bind }
}

export function rodrikLine(reading: RodrikReading): string {
  if (reading.corner === 'federal') {
    return 'A budget voted in common: democracy has moved up to the union, and the nations have given up the purse.'
  }
  const by =
    reading.bind === 'rules'
      ? 'the rules'
      : reading.bind === 'programmes'
        ? 'the conditions on every rescue'
        : 'the bond markets'
  return `The nations keep their budgets, but ${by} decide what those budgets may do: votes at home count for less.`
}
