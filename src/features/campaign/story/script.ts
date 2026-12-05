/**
 * The euro campaign as a storyboard (docs/STORYBOARD-EURO.md): one screen per
 * moment, one choice per screen. This module is the script — what each choice
 * offers, where the years stop, and what the record says — with no React in
 * it, so it can be tested on its own.
 *
 * The model underneath is the treaty-table model (`simulation/euro/tables.ts`):
 * one architecture per table, the years run on what was signed. The script
 * decides *which* tables stop the player (an admission or a crisis) and
 * carries the architecture through the others unchanged.
 */
import {
  HISTORICAL_CHOICES,
  HISTORY_MEMBERS,
  LAST_YEAR,
  LEVERS,
  LEVER_MAX,
  NO_ARCHITECTURE,
  TREATY_TABLES,
  choicesFrom,
  finalSovereignty,
  lessonsOf,
  runHistory,
  sovereigntyCost,
  verdict,
  type Architecture,
  type HistoryMemberId,
  type HistoryOutcome,
  type Lesson,
  type LessonId,
  type TableDecision,
} from '../../../simulation/index.ts'

export interface StoryOption {
  readonly id: string
  readonly label: string
  /** What it brings, in words. */
  readonly brings: string
  /** What it costs, in words. */
  readonly costs: string
  /** The option history took. */
  readonly history?: true
  readonly apply?: (architecture: Architecture) => Architecture
  /** For an admission. */
  readonly admitted?: boolean
}

export interface StoryChoice {
  readonly id: string
  readonly name: string
  /** One sentence on what it is. */
  readonly what: string
  readonly options: readonly StoryOption[]
}

const set = (lever: keyof Architecture, level: number) => (a: Architecture): Architecture => ({ ...a, [lever]: level })
const atLeast = (lever: keyof Architecture, level: number) => (a: Architecture): Architecture => ({
  ...a,
  [lever]: Math.max(a[lever], level),
})

/** The founding choices, the ones Maastricht could settle in 1991, in order. */
export const FOUNDING: readonly StoryChoice[] = [
  {
    id: 'fiscal',
    name: 'The budget rules',
    what: 'How far each government may borrow once it shares a currency.',
    options: [
      {
        id: 'none',
        label: 'No rule',
        brings: 'Each government keeps its budget free to fight its own slump.',
        costs: 'Nothing stops a member borrowing until the markets panic.',
        apply: set('fiscalRules', 0),
      },
      {
        id: 'pact',
        label: 'The Pact',
        brings: 'A common ceiling on deficits and debts that everyone signs.',
        costs: 'A member in a slump must cut just when it needs to spend.',
        history: true,
        apply: set('fiscalRules', 1),
      },
      {
        id: 'strict',
        label: 'Stricter rules',
        brings: 'Automatic fines: the markets believe the rules will bite.',
        costs: 'Budgets tighten in every recession, everywhere at once.',
        apply: set('fiscalRules', 2),
      },
    ],
  },
  {
    id: 'budget',
    name: 'A federal budget',
    what: 'A shared budget that pays out where the slump is deepest.',
    options: [
      {
        id: 'none',
        label: 'None',
        brings: 'Taxes and spending stay national, as voters expect.',
        costs: 'A member hit alone takes the whole shock alone.',
        history: true,
        apply: set('federalBudget', 0),
      },
      {
        id: 'small',
        label: 'A small one',
        brings: 'Some money flows to the member in trouble.',
        costs: 'Richer members pay in, and their voters notice.',
        apply: set('federalBudget', 1),
      },
      {
        id: 'large',
        label: 'A large one',
        brings: 'A slump in one member is cushioned by all the others.',
        costs: 'A real tax power in Brussels: the most sovereignty of all.',
        apply: set('federalBudget', 2),
      },
    ],
  },
  {
    id: 'rescue',
    name: 'Can the central bank rescue a state?',
    what: 'Whether the ECB may stand behind a government that loses its market.',
    options: [
      {
        id: 'never',
        label: 'Never',
        brings: 'Governments know nobody will pay their debts: discipline.',
        costs: 'In a panic, a member can be forced out by its own lenders.',
        history: true,
        apply: set('lastResort', 0),
      },
      {
        id: 'last',
        label: 'As a last resort',
        brings: 'A panic cannot push a solvent member out of the euro.',
        costs: 'Governments may borrow more, counting on the rescue.',
        apply: set('lastResort', 1),
      },
    ],
  },
  {
    id: 'funds',
    name: 'Cohesion funds',
    what: 'Money for the poorer members to catch up with the richer ones.',
    options: [
      {
        id: 'yes',
        label: 'Yes',
        brings: 'Roads, schools and firms where incomes are lowest.',
        costs: 'A standing bill for the richer members.',
        history: true,
        apply: set('structuralFunds', 1),
      },
      {
        id: 'no',
        label: 'No',
        brings: 'No standing transfers between members.',
        costs: 'The gap between rich and poor members stays as it is.',
        apply: set('structuralFunds', 0),
      },
    ],
  },
]

const tableAt = (year: number): number => TREATY_TABLES.findIndex((table) => table.year === year)

export interface Stop {
  /** Index in `TREATY_TABLES`. */
  readonly table: number
  readonly year: number
  /** A crisis shows its shock before the choice. */
  readonly shock: boolean
  readonly choice: StoryChoice
}

/** Where the years stop: an admission, or a crisis that asks for an answer. */
export const STOPS: readonly Stop[] = [
  {
    table: tableAt(2001),
    year: 2001,
    shock: false,
    choice: {
      id: 'greece',
      name: 'Greece asks to join',
      what: 'Its debt is far over the line; its deficit, it says, is under it.',
      options: [
        {
          id: 'admit',
          label: 'Admit Greece',
          brings: 'A wider market: Greece trades more with the rest.',
          costs: 'A debt nobody can see clearly is now everyone’s problem.',
          history: true,
          admitted: true,
        },
        {
          id: 'refuse',
          label: 'Keep Greece out',
          brings: 'The area keeps out a debt it cannot measure.',
          costs: 'Greece stays outside, and so does its trade.',
          admitted: false,
        },
      ],
    },
  },
  {
    table: tableAt(2010),
    year: 2010,
    shock: true,
    choice: {
      id: 'debt-crisis',
      name: 'The debt crisis',
      what: 'You can create one institution to answer it.',
      options: [
        {
          id: 'esm',
          label: 'A rescue fund',
          brings: 'Loans to a member that loses its market.',
          costs: 'The loans come with cuts, and the creditors write them.',
          history: true,
          apply: atLeast('lastResort', 1),
        },
        {
          id: 'banking',
          label: 'A banking union',
          brings: 'Failing banks no longer drag their own state down.',
          costs: 'National banks answer to a common supervisor.',
          apply: atLeast('bankingUnion', 2),
        },
        {
          id: 'ecb',
          label: 'The ECB buys the debt',
          brings: 'No market panic can force a member out.',
          costs: 'The central bank carries governments’ risk.',
          apply: atLeast('lastResort', 2),
        },
        {
          id: 'eurobonds',
          label: 'Common debt',
          brings: 'Every member borrows at the same safe rate.',
          costs: 'Each member answers for the others’ debts.',
          apply: atLeast('commonDebt', 2),
        },
      ],
    },
  },
  {
    table: tableAt(2014),
    year: 2014,
    shock: false,
    choice: {
      id: 'baltics',
      name: 'The Baltic states ask to join',
      what: 'Small, lightly indebted, growing fast, and short of energy.',
      options: [
        {
          id: 'admit',
          label: 'Admit them',
          brings: 'Open economies that trade a lot with the area.',
          costs: 'Prices that rise faster than the core’s, on one rate.',
          history: true,
          admitted: true,
        },
        {
          id: 'refuse',
          label: 'Keep them out',
          brings: 'One rate for fewer, more alike economies.',
          costs: 'The trade they would bring stays outside.',
          admitted: false,
        },
      ],
    },
  },
  {
    table: tableAt(2020),
    year: 2020,
    shock: true,
    choice: {
      id: 'pandemic',
      name: 'The pandemic',
      what: 'Everyone is hit at once. You can create one answer.',
      options: [
        {
          id: 'sure',
          label: 'Loans for jobs',
          brings: 'Members keep workers on the payroll with cheap loans.',
          costs: 'The loans still add to each member’s own debt.',
          apply: atLeast('unemploymentReinsurance', 1),
        },
        {
          id: 'ngeu',
          label: 'A recovery fund',
          brings: 'Common borrowing, spent where the damage is worst.',
          costs: 'The first common debt: a precedent the North fears.',
          apply: atLeast('commonDebt', 1),
        },
        {
          id: 'both',
          label: 'Both',
          brings: 'Jobs held now, and the recovery paid for together.',
          costs: 'More sovereignty pooled at once than ever before.',
          history: true,
          apply: (a) => atLeast('commonDebt', 1)(atLeast('unemploymentReinsurance', 1)(a)),
        },
      ],
    },
  },
  {
    table: tableAt(2022),
    year: 2022,
    shock: true,
    choice: {
      id: 'energy',
      name: 'The energy shock',
      what: 'Gas prices multiply, and the ECB must raise rates.',
      options: [
        {
          id: 'tpi',
          label: 'A spread shield',
          brings: 'The ECB can raise rates without one member’s spread exploding.',
          costs: 'Another promise that the central bank stands behind states.',
          history: true,
          apply: atLeast('lastResort', 2),
        },
        {
          id: 'wage',
          label: 'A European minimum wage',
          brings: 'Low wages rise with prices everywhere.',
          costs: 'Wages can no longer fall where a member must catch up.',
          apply: atLeast('wageFloor', 1),
        },
        {
          id: 'nothing',
          label: 'Nothing new',
          brings: 'No more sovereignty given up.',
          costs: 'Each member faces the shock on what it already has.',
        },
      ],
    },
  },
]

/** What the player has chosen so far: option ids, in order. */
export interface StoryPicks {
  readonly founding: readonly string[]
  readonly stops: readonly string[]
}

export const NO_PICKS: StoryPicks = { founding: [], stops: [] }

function optionOf(choice: StoryChoice, id: string | undefined): StoryOption | undefined {
  return choice.options.find((option) => option.id === id)
}

/** The option history took for a choice. */
export function historyOption(choice: StoryChoice): StoryOption {
  return choice.options.find((option) => option.history === true) ?? choice.options[0]!
}

/**
 * The architecture signed at Maastricht. A choice not yet made counts as
 * history's, so a projection made mid-table has something to run on.
 */
export function foundingArchitecture(founding: readonly string[]): Architecture {
  return FOUNDING.reduce((architecture, choice, index) => {
    const option = optionOf(choice, founding[index]) ?? historyOption(choice)
    return option.apply?.(architecture) ?? architecture
  }, NO_ARCHITECTURE)
}

/**
 * One decision per treaty table, as far as the picks reach: up to the table
 * of the first stop not yet decided. Nothing before the treaty is signed.
 */
export function decisionsOf(picks: StoryPicks): readonly TableDecision[] {
  if (picks.founding.length < FOUNDING.length) return []
  let architecture = foundingArchitecture(picks.founding)
  const decisions: TableDecision[] = []
  for (let table = 0; table < TREATY_TABLES.length; table += 1) {
    const stopIndex = STOPS.findIndex((stop) => stop.table === table)
    if (stopIndex === -1) {
      decisions.push({ architecture })
      continue
    }
    if (stopIndex >= picks.stops.length) break
    const option = optionOf(STOPS[stopIndex]!.choice, picks.stops[stopIndex])
    architecture = option?.apply?.(architecture) ?? architecture
    decisions.push({ architecture, ...(option?.admitted === undefined ? {} : { admitted: option.admitted }) })
  }
  return decisions
}

/** The architecture standing now. */
export function architectureOf(picks: StoryPicks): Architecture {
  return decisionsOf(picks).at(-1)?.architecture ?? foundingArchitecture(picks.founding)
}

/** The years run on the picks, the last architecture held to the end. */
export function outcomeOf(picks: StoryPicks): HistoryOutcome {
  return runHistory(choicesFrom(decisionsOf({ ...picks, founding: completeFounding(picks.founding) })))
}

function completeFounding(founding: readonly string[]): readonly string[] {
  return FOUNDING.map((choice, index) => founding[index] ?? historyOption(choice).id)
}

export const HISTORY: HistoryOutcome = runHistory(HISTORICAL_CHOICES)

/** The stretch of years the player watches after a decision. */
export interface Segment {
  readonly from: number
  readonly to: number
  /** The table index it starts at. */
  readonly table: number
}

/** The years that follow the last decision: up to the next stop, or the end. */
export function segmentAfter(stopsDecided: number): Segment {
  const table = stopsDecided === 0 ? 0 : STOPS[stopsDecided - 1]!.table
  const next = STOPS[stopsDecided]
  return {
    table,
    from: TREATY_TABLES[table]!.year,
    to: next === undefined ? LAST_YEAR : next.year - 1,
  }
}

/** The year the union broke on these picks, if it did by `to`. */
export function brokenBy(outcome: HistoryOutcome, to: number): number | null {
  return outcome.years.find((year) => year.broken && year.year <= to)?.year ?? null
}

/** Whether the years just run deserve a recap: a crisis, three years, or the end. */
export function recapWorthy(segment: Segment, outcome: HistoryOutcome): boolean {
  if (segment.to >= LAST_YEAR || brokenBy(outcome, segment.to) !== null) return true
  if (segment.to - segment.from + 1 >= 3) return true
  return TREATY_TABLES.some((table) => table.crisis && table.year >= segment.from && table.year <= segment.to)
}

export function nameOf(id: HistoryMemberId): string {
  return HISTORY_MEMBERS.find((member) => member.id === id)?.name ?? id
}

/** A member's peak unemployment between two years, while in the euro. */
export function peakOf(outcome: HistoryOutcome, member: HistoryMemberId, from: number, to: number): number {
  let peak = 0
  for (const year of outcome.years) {
    if (year.year < from || year.year > to) continue
    const m = year.members.find((candidate) => candidate.id === member)
    if (m !== undefined && m.joined) peak = Math.max(peak, m.unemployment)
  }
  return peak
}

/** The member with the worst unemployment between two years, and the figure. */
export function worstOf(outcome: HistoryOutcome, from: number, to: number) {
  let worst = { member: 'de' as HistoryMemberId, value: 0 }
  for (const member of HISTORY_MEMBERS) {
    const value = peakOf(outcome, member.id, from, to)
    if (value > worst.value) worst = { member: member.id, value }
  }
  return worst
}

/** Members who left the euro between two years. */
export function exitsBetween(outcome: HistoryOutcome, from: number, to: number): readonly HistoryMemberId[] {
  const left = new Set<HistoryMemberId>()
  for (const year of outcome.years) {
    if (year.year < from || year.year > to) continue
    for (const m of year.members) if (m.exited) left.add(m.id)
  }
  return [...left]
}

/**
 * The line that lands (storyboard, screen 9): the worst slump of the years
 * just run, against the same member in the record.
 */
export function strikingLine(outcome: HistoryOutcome, segment: Segment): string {
  const broken = brokenBy(outcome, segment.to)
  if (broken !== null) return `With your euro, the union broke apart in ${broken}. In history, it held.`
  const exits = exitsBetween(outcome, segment.from, segment.to)
  if (exits.length > 0) {
    return `With your euro, ${exits.map(nameOf).join(' and ')} left the currency. In history, nobody did.`
  }
  const worst = worstOf(outcome, segment.from, segment.to)
  const record = peakOf(HISTORY, worst.member, segment.from, segment.to)
  return `With your euro, unemployment in ${nameOf(worst.member)} peaked at ${worst.value.toFixed(0)} %. In history: ${record.toFixed(0)} %.`
}

/** Whether the player's years were better than the record's on the worst slump. */
export function betterThanRecord(outcome: HistoryOutcome, segment: Segment): boolean {
  if (brokenBy(outcome, segment.to) !== null || exitsBetween(outcome, segment.from, segment.to).length > 0) return false
  const worst = worstOf(outcome, segment.from, segment.to)
  return worst.value <= peakOf(HISTORY, worst.member, segment.from, segment.to) + 0.5
}

/** The theory of the years just run, named after them (storyboard rule 4). */
export function theoryOf(picks: StoryPicks, outcome: HistoryOutcome, stopsDecided: number): Lesson | null {
  const named = new Set<LessonId>()
  let current: readonly Lesson[] = []
  for (let k = 0; k <= stopsDecided; k += 1) {
    const segment = segmentAfter(k)
    const built = decisionsOf({ ...picks, stops: picks.stops.slice(0, k) }).at(-1)?.architecture ?? NO_ARCHITECTURE
    current = lessonsOf(outcome, segment.from, segment.to, built, named)
    for (const lesson of current) named.add(lesson.id)
  }
  return current[0] ?? null
}

/** Every lesson the run named, in order, for the final recap. */
export function allLessons(picks: StoryPicks, outcome: HistoryOutcome): readonly Lesson[] {
  const named = new Set<LessonId>()
  const lessons: Lesson[] = []
  for (let k = 0; k <= picks.stops.length && k <= STOPS.length; k += 1) {
    const segment = segmentAfter(k)
    const built = decisionsOf({ ...picks, stops: picks.stops.slice(0, k) }).at(-1)?.architecture ?? NO_ARCHITECTURE
    for (const lesson of lessonsOf(outcome, segment.from, segment.to, built, named)) {
      named.add(lesson.id)
      lessons.push(lesson)
    }
  }
  return lessons
}

const MOST_SOVEREIGNTY = sovereigntyCost(
  Object.fromEntries(LEVERS.map((lever) => [lever, LEVER_MAX[lever]])) as unknown as Architecture,
)

/** Sovereignty given up, 0 to 1. */
export function sovereigntyShare(architecture: Architecture): number {
  return sovereigntyCost(architecture) / MOST_SOVEREIGNTY
}

/** The picks with one more option, at the choice being made now. */
export function withPick(picks: StoryPicks, option: string): StoryPicks {
  return picks.founding.length < FOUNDING.length
    ? { ...picks, founding: [...picks.founding, option] }
    : { ...picks, stops: [...picks.stops, option] }
}

/** The choice being made now, or null once every stop is decided. */
export function currentChoice(picks: StoryPicks): StoryChoice | null {
  if (picks.founding.length < FOUNDING.length) return FOUNDING[picks.founding.length]!
  return STOPS[picks.stops.length]?.choice ?? null
}

/** The run's score, lower is better (`verdict`). */
export function scoreOf(picks: StoryPicks): number {
  const decisions = decisionsOf({ ...picks, founding: completeFounding(picks.founding) })
  const choices = choicesFrom(decisions)
  return verdict(runHistory(choices), choices)
}

export const HISTORY_SCORE = verdict(HISTORY, HISTORICAL_CHOICES)
export const HISTORY_SOVEREIGNTY = finalSovereignty(HISTORICAL_CHOICES)

/**
 * Easy's adviser: the option that leaves the best euro at the end, if nothing
 * more were signed after it. It looks at the whole record, not at the next
 * few years, which is what an adviser who knows the history would do.
 */
export function advice(picks: StoryPicks): StoryOption | null {
  const choice = currentChoice(picks)
  if (choice === null) return null
  let best: { option: StoryOption; score: number } | null = null
  for (const option of choice.options) {
    const score = scoreOf(withPick(picks, option.id))
    if (best === null || score < best.score - 1e-9) best = { option, score }
  }
  return best?.option ?? null
}

/** The years a medium projection covers: through the next crisis it meets. */
export function projectionHorizon(picks: StoryPicks): { readonly from: number; readonly to: number } {
  const founding = picks.founding.length < FOUNDING.length
  const table = founding ? 0 : STOPS[picks.stops.length]!.table
  const crisis = TREATY_TABLES.findIndex((t, index) => index >= table && t.crisis)
  const next = STOPS.find((stop) => stop.table > (crisis === -1 ? table : crisis))
  return { from: TREATY_TABLES[table]!.year, to: next === undefined ? LAST_YEAR : next.year - 1 }
}

/** Medium: what one option does to the years ahead, in one line. */
export function projectionLine(picks: StoryPicks, option: StoryOption): string {
  const after = withPick(picks, option.id)
  const outcome = outcomeOf(after)
  const { from, to } = projectionHorizon(picks)
  const broken = brokenBy(outcome, to)
  if (broken !== null) return `By ${to}: the union breaks in ${broken}.`
  const exits = exitsBetween(outcome, from, to)
  if (exits.length > 0) return `By ${to}: ${exits.map(nameOf).join(' and ')} leaves.`
  const worst = worstOf(outcome, from, to)
  return `By ${to}: worst slump ${worst.value.toFixed(0)} % (${nameOf(worst.member)}).`
}

/** The shock of a crisis stop: each member's peak if nothing is added. */
export function shockRows(picks: StoryPicks): readonly { member: HistoryMemberId; yours: number; record: number }[] {
  const stop = STOPS[picks.stops.length]
  if (stop === undefined) return []
  const outcome = outcomeOf(picks)
  const to = STOPS[picks.stops.length + 1]?.year ?? LAST_YEAR + 1
  return HISTORY_MEMBERS.map((member) => ({
    member: member.id,
    yours: peakOf(outcome, member.id, stop.year, to - 1),
    record: peakOf(HISTORY, member.id, stop.year, to - 1),
  }))
    .filter((row) => row.yours > 0)
    .sort((a, b) => b.yours - a.yours)
    .slice(0, 4)
}
