/**
 * The treaty table's advisers (BRIEF phase 3 E): positions, never people.
 *
 * Five schools argue each proposal. Two of them are named after the economist
 * whose published argument they carry ("after De Grauwe", "after Krugman"),
 * because that is how a course cites a position; none of them is given a
 * sentence the economist said. The only real quotation in the game is
 * elsewhere ("whatever it takes", July 2012).
 *
 * Two or three speak per proposal, chosen for maximum disagreement: the one
 * who likes it most, the one who likes it least, and a third if it is as
 * strongly placed. Each line quotes the player's own measured state.
 *
 * Pure. No React, no network, no randomness.
 */

import { LEVERS, LEVER_MAX, type Architecture, type Lever } from './architecture.ts'

export type AdviserId = 'federalist' | 'ordoliberal' | 'fragility' | 'specialisation' | 'sovereigntist'

export interface Adviser {
  readonly id: AdviserId
  readonly label: string
  /** How much the school likes one step up on each lever, −1 to 1. */
  readonly stance: Readonly<Record<Lever, number>>
}

export const ADVISERS: readonly Adviser[] = [
  {
    id: 'federalist',
    label: 'The federalist',
    stance: {
      federalBudget: 1, bankingUnion: 0.8, fiscalRules: -0.3, lastResort: 0.6, commonDebt: 1,
      unemploymentReinsurance: 0.8, mobility: 0.5, structuralFunds: 0.6, wageFloor: 0.5,
    
      politicalUnion: 1, nationalCurrency: -1,
    },
  },
  {
    id: 'ordoliberal',
    label: 'The ordoliberal',
    stance: {
      federalBudget: -0.8, bankingUnion: 0.2, fiscalRules: 1, lastResort: -1, commonDebt: -1,
      unemploymentReinsurance: -0.6, mobility: 0.4, structuralFunds: -0.3, wageFloor: -0.5,
    
      politicalUnion: -0.6, nationalCurrency: 0.3,
    },
  },
  {
    id: 'fragility',
    label: 'The fragility view, after De Grauwe',
    stance: {
      federalBudget: 0.4, bankingUnion: 0.6, fiscalRules: -0.6, lastResort: 1, commonDebt: 0.7,
      unemploymentReinsurance: 0.3, mobility: 0, structuralFunds: 0, wageFloor: 0,
    
      politicalUnion: 0.6, nationalCurrency: 0.3,
    },
  },
  {
    id: 'specialisation',
    label: 'The specialisation view, after Krugman',
    stance: {
      federalBudget: 0.9, bankingUnion: 0.2, fiscalRules: -0.4, lastResort: 0.3, commonDebt: 0.3,
      unemploymentReinsurance: 0.9, mobility: 0.6, structuralFunds: -0.2, wageFloor: 0,
    
      politicalUnion: 0.5, nationalCurrency: 0.2,
    },
  },
  {
    // The voice of the calls to leave (BRIEF phase 3): every power moved up
    // is a power a parliament lost, and a currency of one's own is the
    // adjustment the euro took away. It dislikes rules from above as much as
    // transfers, which is what sets it apart from the ordoliberal.
    id: 'sovereigntist',
    label: 'The sovereigntist',
    stance: {
      federalBudget: -0.9, bankingUnion: -0.5, fiscalRules: -0.7, lastResort: -0.4, commonDebt: -0.9,
      unemploymentReinsurance: -0.5, mobility: -0.3, structuralFunds: 0.2, wageFloor: -0.4,
    
      politicalUnion: -1, nationalCurrency: 1,
    },
  },
]

/** The player's own state when the table convenes, for the advisers to quote. */
export interface DebateContext {
  readonly year: number
  readonly crisis: boolean
  /** The highest spread in the area last year, and whose. */
  readonly spread: { readonly member: string; readonly value: number }
  /** The highest unemployment in the area last year, and whose. */
  readonly unemployment: { readonly member: string; readonly value: number }
}

export interface DebateLine {
  readonly adviser: AdviserId
  readonly label: string
  readonly side: 'for' | 'against'
  readonly line: string
}

/**
 * What each school says about a move on one lever: the first line when it
 * supports the move, the second when it opposes it. A school's sign on a
 * lever never changes, so "supports" means building for a school that likes
 * the institution and cutting for one that does not; the lines are written
 * to read right in both.
 */
function argue(adviser: AdviserId, lever: Lever, side: 'for' | 'against', c: DebateContext): string {
  const spread = `${c.spread.member} at ${Math.round(c.spread.value)} bp`
  const jobless = `${c.unemployment.member} at ${c.unemployment.value.toFixed(0)} % unemployment`
  const table: Partial<Record<AdviserId, Partial<Record<Lever, readonly [string, string]>>>> = {
    federalist: {
      federalBudget: [`A union that cannot move money to ${c.unemployment.member} is a currency, not a union.`, 'A budget this small cannot absorb anything worth absorbing.'],
      commonDebt: ['Borrow together and the weakest pays what the strongest pays.', 'Every member borrowing alone is how spreads are made.'],
      unemploymentReinsurance: [`With ${jobless}, a common floor under the jobless is the least a union owes.`, 'Taking the floor away now would be felt in every town that lost its plant.'],
      bankingUnion: ['Banks should answer to the union, not to the state they can drag down.', 'National supervisors never see the boom in their own backyard.'],
      fiscalRules: ['Rules alone never built a union; they only stop one from defending itself.', 'Tighter rules in a slump are austerity with a treaty number.'],
      lastResort: ['Markets must know someone stands behind every member.', 'Without a backstop, every crisis is a referendum on the euro.'],
      mobility: ['Let people follow the jobs without losing their rights.', 'Workers stuck at home are the cost of a single market left half-built.'],
      structuralFunds: ['Convergence is built region by region.', 'Cut the cohesion funds and the gaps widen again.'],
      wageFloor: ['A floor stops a race to the bottom between members.', 'Without a floor, wages become the exchange rate.'],
      politicalUnion: ['A currency needs a state behind it, and a state needs voters.', 'Without a government, the union is run by the creditors.'],
      nationalCurrency: ['Some members are not ready, and forcing them in breaks the union.', 'Twelve currencies are twelve chances to devalue against each other.'],
    },
    ordoliberal: {
      federalBudget: ['Transfers that never end become a reason never to reform.', 'Taxpayers in one member did not vote to pay for another’s budget.'],
      commonDebt: ['Shared debt is shared irresponsibility.', 'Whoever signs the bond should answer for it.'],
      fiscalRules: ['Rules are what let one central bank serve many treasuries.', 'Without rules, the most indebted set the rate for everyone.'],
      lastResort: ['A guarantee in advance is an invitation to need it.', 'If the central bank buys the debt, the budget will never be fixed.'],
      unemploymentReinsurance: ['Insurance paid for by others is no incentive to reform labour markets.', 'A national labour market is a national responsibility.'],
      bankingUnion: ['A common supervisor, yes; a common purse for bad banks, no.', 'Deposit insurance first, risk reduction never — that is the wrong order.'],
      mobility: ['Mobile workers are the market’s own adjustment.', 'Free movement already exists; use it.'],
      structuralFunds: ['Funds without conditions finance the status quo.', 'Cohesion money rarely buys convergence.'],
      wageFloor: ['A wage floor blocks the one adjustment left without a currency.', 'Wages must be able to fall where productivity has.'],
      politicalUnion: ['A federation with federal rules for state budgets, as in America, could work.', 'A transfer union with a flag is still a transfer union.'],
      nationalCurrency: ['A hard currency at home beats a soft one shared.', 'Without the euro, the weak currencies devalue and call it policy.'],
    },
    fragility: {
      lastResort: [`${spread} is fear, not arithmetic. Only a lender of last resort ends it.`, `Remove the backstop and ${c.spread.member}'s spread decides the euro's fate.`],
      fiscalRules: ['Austerity in a panic deepens the panic.', 'Rules written for calm years break in a crisis.'],
      commonDebt: ['A safe asset for the whole area takes the run out of single bonds.', 'Without a common safe asset, money flees to one member’s bonds.'],
      bankingUnion: ['Cut the tie between banks and their own state.', 'The doom loop is still wired in.'],
      federalBudget: ['A common budget makes default less thinkable.', 'Nothing stops a slump from becoming a solvency question.'],
      unemploymentReinsurance: ['Stabilise incomes and the debt stabilises with them.', 'The slump will be paid for twice: in jobs and in spreads.'],
      politicalUnion: ['A federal debt cannot be run on like a member’s.', 'Nineteen debts, one currency, nobody behind them: that is the fragility.'],
      nationalCurrency: ['A country with its own central bank cannot be forced into default by fear.', 'Give up the currency and you give up the lender behind your debt.'],
    },
    specialisation: {
      federalBudget: ['Integration concentrates industries; shocks will hit one member at a time. Transfers are the answer.', 'The more integrated the area, the more lopsided its shocks.'],
      unemploymentReinsurance: [`${jobless} is what an asymmetric shock looks like. Insure it.`, 'Asymmetric shocks without insurance end in emigration.'],
      mobility: ['If shocks are asymmetric, labour must be able to move.', 'Without mobility, an asymmetric shock stays where it hit.'],
      fiscalRules: ['Rules assume shocks are symmetric. They are not.', 'One rule for economies that specialise apart is no rule at all.'],
      lastResort: ['A backstop buys time for adjustment.', 'A member hit alone needs time it will not get.'],
      commonDebt: ['Pool the borrowing for shocks no member chose.', 'Each member alone carries its own specialisation’s risk.'],
      politicalUnion: ['A federal budget is the only insurance big enough for lopsided shocks.', 'Shocks hit one member at a time, and nobody shares them.'],
      nationalCurrency: ['The exchange rate is the adjustment for shocks that hit one member.', 'Keep the currencies and the market stays divided by exchange risk.'],
    },
    sovereigntist: {
      federalBudget: ['Taxes are voted where the voters are, not in a treaty.', `A budget run from the centre will not be run for ${c.unemployment.member}.`],
      commonDebt: ['A debt we did not vote on is a debt we will be told to repay.', 'Borrowing in common means being governed in common.'],
      fiscalRules: ['Budgets belong to parliaments, not to a rulebook drawn up elsewhere.', `With ${jobless}, a rule from outside decides who keeps a job.`],
      bankingUnion: ['Whoever supervises the banks decides which ones live.', 'Our savers, our banks, our supervisor.'],
      lastResort: ['A rescue always comes with a programme someone else wrote.', 'Help with conditions is a loan of sovereignty, never repaid.'],
      unemploymentReinsurance: ['Social protection is the heart of a national pact.', 'A common floor today is a common welfare state tomorrow, never voted.'],
      mobility: ['A country that exports its young does not recover.', 'Moving is the adjustment for people who could not keep their currency.'],
      structuralFunds: ['Money spent at home, chosen at home, is the one thing the union does right.', 'Funds returned with strings attached are still our own money.'],
      wageFloor: ['Wages are settled at home, between those who pay and those who earn them.', 'A floor set elsewhere prices our workers out of their own jobs.'],
      politicalUnion: ['There is no European people to govern.', 'A federation nobody voted for will be voted down.'],
      nationalCurrency: ['A currency of one’s own is a country that can still adjust.', 'Give up the currency and the rest of sovereignty follows.'],
    },
  }
  const pair = table[adviser]?.[lever]
  if (pair === undefined) return ''
  return side === 'for' ? pair[0] : pair[1]
}

/** The proposal's changes, as signed steps per lever. */
function changes(base: Architecture, proposal: Architecture): Array<{ lever: Lever; delta: number }> {
  return LEVERS.map((lever) => ({ lever, delta: proposal[lever] - base[lever] })).filter((c) => c.delta !== 0)
}

/**
 * The debate on a proposal. With no change on the table, each school argues
 * for the step it wants most and the debate is over what to propose.
 */
export function treatyDebate(base: Architecture, proposal: Architecture, context: DebateContext): readonly DebateLine[] {
  const moved = changes(base, proposal)

  const scored = ADVISERS.map((adviser) => {
    if (moved.length === 0) {
      // What it would propose: its favourite lever that can still go up.
      const wish = [...LEVERS]
        .filter((lever) => base[lever] < LEVER_MAX[lever] && adviser.stance[lever] > 0)
        .sort((a, b) => adviser.stance[b] - adviser.stance[a])[0]
      if (wish === undefined) return { adviser, score: 0, lever: 'fiscalRules' as Lever, side: 'for' as const }
      return { adviser, score: adviser.stance[wish], lever: wish, side: 'for' as const }
    }
    const score = moved.reduce((sum, c) => sum + adviser.stance[c.lever] * c.delta, 0)
    // The lever this school feels most strongly about in the proposal.
    const key = [...moved].sort(
      (a, b) => Math.abs(adviser.stance[b.lever] * b.delta) - Math.abs(adviser.stance[a.lever] * a.delta),
    )[0]
    const lever = key?.lever ?? 'fiscalRules'
    const delta = key?.delta ?? 1
    const likesTheMove = adviser.stance[lever] * delta >= 0
    return { adviser, score, lever, side: likesTheMove ? ('for' as const) : ('against' as const) }
  })

  const ranked = [...scored].sort((a, b) => b.score - a.score)
  const most = ranked[0]
  const least = ranked[ranked.length - 1]
  const chosen = [most, least]
  const third = ranked.slice(1, -1).sort((a, b) => Math.abs(b.score) - Math.abs(a.score))[0]
  if (third !== undefined && most !== undefined && least !== undefined && Math.abs(third.score) >= 0.6 * Math.max(Math.abs(most.score), Math.abs(least.score))) {
    chosen.push(third)
  }

  const seen = new Set<AdviserId>()
  const lines: DebateLine[] = []
  for (const entry of chosen) {
    if (entry === undefined || seen.has(entry.adviser.id)) continue
    seen.add(entry.adviser.id)
    // A school that dislikes the proposal but whose strongest lever it likes
    // speaks against on the lever it dislikes most instead.
    let { lever, side } = entry
    if (moved.length > 0 && entry.score < 0 && side === 'for') {
      const disliked = moved.filter((c) => entry.adviser.stance[c.lever] * c.delta < 0).sort(
        (a, b) => entry.adviser.stance[a.lever] * a.delta - entry.adviser.stance[b.lever] * b.delta,
      )[0]
      if (disliked !== undefined) {
        lever = disliked.lever
        side = 'against'
      }
    }
    const line = argue(entry.adviser.id, lever, side, context)
    if (line === '') continue
    lines.push({ adviser: entry.adviser.id, label: entry.adviser.label, side, line })
  }
  return lines
}
