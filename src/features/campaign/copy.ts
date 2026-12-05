import type { Lever } from '../../simulation/index.ts'

/** What each lever is called, level by level, and what it trades. */
export const LEVER_COPY: Readonly<Record<Lever, { name: string; levels: readonly string[] }>> = {
  federalBudget: { name: 'Federal budget', levels: ['None', 'Small', 'Medium', 'Large'] },
  bankingUnion: {
    name: 'Banking union',
    levels: ['None', 'Supervision', 'Resolution', 'Deposit insurance'],
  },
  fiscalRules: { name: 'Fiscal rules', levels: ['None', 'A pact', 'Automatic sanctions'] },
  lastResort: {
    name: 'Lender of last resort',
    levels: ['None', 'Conditional', 'Unconditional'],
  },
  commonDebt: { name: 'Common debt', levels: ['None', 'A recovery fund', 'Eurobonds'] },
  unemploymentReinsurance: {
    name: 'Unemployment reinsurance',
    levels: ['None', 'Crisis loans', 'Permanent'],
  },
  mobility: { name: 'Labour mobility', levels: ['On paper', 'Portable rights', 'Full portability'] },
  structuralFunds: { name: 'Structural funds', levels: ['None', 'Cohesion funds', 'Doubled'] },
  wageFloor: { name: 'Wage floor', levels: ['None', 'Adequate minimum wages'] },
  politicalUnion: { name: 'Political union', levels: ['None', 'A European government'] },
  nationalCurrency: { name: 'Currency', levels: ['The euro', 'National currencies'] },
}

/** What each lever buys and what it costs, in a line each. */
export const LEVER_TRADE: Readonly<Record<Lever, string>> = {
  federalBudget: 'Transfers close a member’s slump faster.',
  bankingUnion: 'Banks stop dragging their own state down.',
  fiscalRules: 'Markets trust debt more; a slump is made deeper.',
  lastResort: 'Caps spreads in a panic; loosens discipline without rules.',
  commonDebt: 'Lighter spreads and a common stimulus; looser budgets.',
  unemploymentReinsurance: 'Cushions a member’s jobless in a slump.',
  mobility: 'Workers move to the jobs; regions they leave age.',
  structuralFunds: 'Slowly narrows the gaps between regions.',
  wageFloor: 'Curbs wage competition; slows wage adjustment.',
  politicalUnion: 'A government, a budget and a debt for the whole union; the most sovereignty of all.',
  nationalCurrency: 'Each keeps its own rate and can devalue; the market stays divided by exchange risk.',
}

