/**
 * The architecture timelines the campaign is measured against: what was
 * actually built, and three reference strategies (docs/EURO.md, "Strategic
 * depth, measured").
 *
 * - historical: the institutions at the dates they came — the pact (1999),
 *   the firewall (2010), tighter rules and the ECB's conditional backstop
 *   (2012), supervision (2014) and resolution (2016), the recovery fund and
 *   unemployment reinsurance loans (2020), the transmission protection
 *   instrument and the minimum-wage directive (2022).
 * - expert: reads what is coming and builds before it comes, within what a
 *   calm Council will pass, then completes it in the crisis.
 * - naive: never returns to the treaty table after Maastricht.
 * - bad: answers everything with discipline and nothing with insurance,
 *   and adds a wage floor that blocks the one adjustment left (wages).
 */

import { LAUNCH_ARCHITECTURE as L, sovereigntyCost } from './architecture.ts'
import type { HistoryChoices, HistoryOutcome } from './history.ts'

export const HISTORICAL_CHOICES: HistoryChoices = {
  refused: [],
  timeline: [
    { from: 1999, architecture: L },
    { from: 2010, architecture: { ...L, lastResort: 1 } },
    { from: 2012, architecture: { ...L, fiscalRules: 2, lastResort: 1 } },
    { from: 2014, architecture: { ...L, fiscalRules: 2, lastResort: 1, bankingUnion: 1 } },
    { from: 2016, architecture: { ...L, fiscalRules: 2, lastResort: 1, bankingUnion: 2 } },
    {
      from: 2020,
      architecture: { ...L, fiscalRules: 2, lastResort: 1, bankingUnion: 2, commonDebt: 1, unemploymentReinsurance: 1 },
    },
    {
      from: 2022,
      architecture: {
        ...L,
        fiscalRules: 2,
        lastResort: 2,
        bankingUnion: 2,
        commonDebt: 1,
        unemploymentReinsurance: 1,
        wageFloor: 1,
      },
    },
  ],
}

export const REFERENCE_STRATEGIES: Readonly<Record<'expert' | 'naive' | 'bad', HistoryChoices>> = {
  expert: {
    refused: [],
    timeline: [
      { from: 1999, architecture: L },
      { from: 2004, architecture: { ...L, bankingUnion: 1 } },
      { from: 2006, architecture: { ...L, bankingUnion: 2, mobility: 1 } },
      { from: 2008, architecture: { ...L, bankingUnion: 2, mobility: 1, lastResort: 1, federalBudget: 1 } },
      {
        from: 2010,
        architecture: { ...L, bankingUnion: 3, mobility: 1, lastResort: 1, federalBudget: 1, unemploymentReinsurance: 1 },
      },
    ],
  },
  naive: { refused: [], timeline: [{ from: 1999, architecture: L }] },
  bad: {
    refused: [],
    timeline: [
      { from: 1999, architecture: { ...L, fiscalRules: 2 } },
      { from: 2004, architecture: { ...L, fiscalRules: 2, wageFloor: 1 } },
    ],
  },
}

/** Sovereignty a timeline ends up costing: what is standing at the end. */
export function finalSovereignty(choices: HistoryChoices): number {
  const last = choices.timeline[choices.timeline.length - 1]
  return last === undefined ? 0 : sovereigntyCost(last.architecture)
}

/**
 * The campaign's verdict as one number, for comparisons only (the screen
 * shows the three figures, never this): output lost and excess unemployment
 * (half weight), plus a heavy charge for
 * each exit and for a breakup, plus sovereignty at a price. Lower is better.
 */
export const VERDICT_PRICES = { exit: 15, breakup: 40, sovereigntyTenth: 0.25 } as const

export function verdict(outcome: HistoryOutcome, choices: HistoryChoices): number {
  return (
    outcome.outputLost +
    0.5 * outcome.excessUnemployment +
    VERDICT_PRICES.exit * outcome.exits.length +
    (outcome.broken ? VERDICT_PRICES.breakup : 0) +
    VERDICT_PRICES.sovereigntyTenth * finalSovereignty(choices)
  )
}
