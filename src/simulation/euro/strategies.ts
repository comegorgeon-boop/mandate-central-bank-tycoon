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
 * - expert: builds what is on the table before it is needed, and each
 *   institution the moment its crisis brings it (`tables.ts`, `BORN_OF`).
 * - naive: never returns to the treaty table after Maastricht.
 * - bad: answers everything with discipline and nothing with insurance,
 *   and adds a wage floor that blocks the one adjustment left (wages).
 */

import { LAUNCH_ARCHITECTURE as L, sovereigntyCost } from './architecture.ts'
import { HISTORY_MEMBERS, type HistoryChoices, type HistoryOutcome } from './history.ts'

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
    // Builds what is on the table before it is needed, and each institution
    // the moment its crisis puts it there (`tables.ts`, `BORN_OF`) — and only
    // what the Council of that year passes (`tables.test.ts` checks both).
    // In the calm the Council passes mobility and nothing else; the crash
    // lets supervision and the funds through, 2010 the backstop and the
    // reinsurance, 2012 the first federal budget.
    timeline: [
      { from: 1999, architecture: L },
      { from: 2001, architecture: { ...L, mobility: 1 } },
      { from: 2004, architecture: { ...L, mobility: 2 } },
      { from: 2008, architecture: { ...L, mobility: 2, bankingUnion: 1, structuralFunds: 2 } },
      {
        from: 2010,
        architecture: { ...L, mobility: 2, bankingUnion: 2, structuralFunds: 2, lastResort: 1, unemploymentReinsurance: 1 },
      },
      {
        from: 2012,
        architecture: {
          ...L,
          mobility: 2,
          bankingUnion: 2,
          structuralFunds: 2,
          lastResort: 1,
          unemploymentReinsurance: 1,
          federalBudget: 1,
        },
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
/**
 * `admission` is what a member brings by joining — trade without exchange
 * risk, a larger market, the integration that may itself align the cycles
 * (McKinnon's openness, Frankel and Rose). Without it a refused member was
 * simply not counted and refusing was always free. At 2.5 the Greek
 * admission is a good bet on the expert's architecture (it costs 1.5),
 * about even on history's (3.1), and dear on a bare union (19–25), paid in
 * 2010 — "admettre un pays mal préparé doit se payer plus tard".
 */
export const VERDICT_PRICES = { exit: 15, breakup: 40, sovereigntyTenth: 0.25, admission: 2.5 } as const

/**
 * What one admission brings, by the member's openness (McKinnon): a base,
 * plus more the more it trades with the area. Greece (0.2) brings exactly
 * `VERDICT_PRICES.admission`; the Baltic states (0.75) about twice as much.
 */
export function admissionGain(openness: number): number {
  return VERDICT_PRICES.admission - 1 + 5 * openness
}

/** The gain from the members that joined after the launch, by the player's choice. */
export function admitted(outcome: HistoryOutcome): number {
  const last = outcome.years[outcome.years.length - 1]
  if (last === undefined) return 0
  return last.members.reduce((sum, member) => {
    const profile = HISTORY_MEMBERS.find((m) => m.id === member.id)
    return profile === undefined || profile.joins === null || !member.joined ? sum : sum + admissionGain(profile.openness)
  }, 0)
}

export function verdict(outcome: HistoryOutcome, choices: HistoryChoices): number {
  return (
    outcome.outputLost +
    0.5 * outcome.excessUnemployment +
    VERDICT_PRICES.exit * outcome.exits.length +
    (outcome.broken ? VERDICT_PRICES.breakup : 0) +
    VERDICT_PRICES.sovereigntyTenth * finalSovereignty(choices) -
    admitted(outcome) -
    // What the euro adds in trade, and what inflation off its target costs
    // (CAMPAGNE-EUROPE part 5: the same score whatever the road).
    outcome.tradeGain +
    0.5 * outcome.inflationCost
  )
}
