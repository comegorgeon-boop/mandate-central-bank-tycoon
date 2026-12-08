import { describe, expect, it } from 'vitest'
import { foundingRung } from './foundingRoad.ts'
import {
  cardAvailable,
  cardsOn,
  nextStop,
  playEurope,
  previewOf,
  quietYears,
  scoreOfRun,
  scorePartsOf,
  voteAt,
  weightiestChoices,
  type EuropeDecision,
  type EuropeRun,
} from './europe.ts'

/**
 * The fourth naive tester's road (QUESTIONS #58): medium from 1950, the army,
 * one money with an independent bank in 1970. On the tester's own seed
 * (2R98-Q6T5) that road no longer exists since QUESTIONS #59: the army, refused
 * by France in 1954, has no free second vote, and Britain brought in at Rome
 * has a government that never signs one money in 1970. These tests keep the
 * road's premises (a government above the nations, one money since 1972) on
 * a seed where France says yes to both, Britain entering by the record.
 */
const SEED = 'r4-6'
const DECISIONS: readonly EuropeDecision[] = [
  { stop: 'schuman', cards: ['coal'] },
  { stop: 'edc', cards: ['army'], onRefusal: 'revote' },
  { stop: 'rome', cards: ['common-market'] },
  { stop: 'cap', cards: ['aids'] },
  { stop: 'werner', cards: ['currency-bank'] },
  { stop: 'snake', cards: ['nothing'] },
  { stop: 'monetary-system', cards: ['nothing'] },
  { stop: 'single-act', cards: ['capital-one', 'champions'] },
  { stop: 'maastricht', cards: ['cohesion'] },
  { stop: 'pact', cards: ['mobility', 'social'] },
  { stop: 'east', cards: ['widen', 'funds'] },
  { stop: 'crash', cards: ['banking'] },
  { stop: 'debt', cards: ['reinsurance'] },
  { stop: 'whatever', cards: ['deposits'] },
  { stop: 'greece-again', cards: ['programme'] },
  { stop: 'pandemic', cards: ['nothing'] },
  { stop: 'energy', cards: ['wage', 'reinsurance'] },
  { stop: 'draghi', cards: ['nothing'] },
]

const upTo = (stop: string): EuropeRun => ({ seed: SEED, start: 1950, decisions: DECISIONS.slice(0, DECISIONS.findIndex((d) => d.stop === stop)) })
const whole: EuropeRun = { seed: SEED, start: 1950, decisions: DECISIONS }

describe('round 4: the world follows the one money signed in 1970', () => {
  it('replays the tester’s road stop for stop', () => {
    let run: EuropeRun = { seed: SEED, start: 1950, decisions: [] }
    for (const d of DECISIONS) {
      expect(nextStop(run)?.stop.id).toBe(d.stop)
      run = { ...run, decisions: [...run.decisions, d] }
    }
    expect(nextStop(run)).toBeNull()
  })

  it('the years between stops never tell a skipped stop’s history: no band to attack, nobody enters', () => {
    const lines = quietYears(upTo('pact'), 1992, 1996).concat(quietYears(upTo('east'), 1997, 2002))
    const said = lines.map((l) => l.line).join(' ')
    expect(lines.map((l) => l.year)).toEqual(expect.arrayContaining([1993, 1998]))
    expect(said).not.toMatch(/pound|lira|criteria|\?\./)
    expect(said).toMatch(/one money/)
  })

  it('a free-capital card under one money does not warn of a band to attack', () => {
    const view = nextStop(upTo('single-act'))!
    const offered = cardsOn(view).map((c) => c.costs)
    expect(offered.join(' ')).not.toMatch(/band can be attacked/)
  })

  it('inflation under one money with an independent bank stays near the common bank’s: never below zero', () => {
    const early = playEurope(whole).founding!.outcome
    for (const y of early.years.filter((y) => y.year >= 1972)) {
      for (const m of y.members.filter((m) => m.member)) expect(m.inflation, `${m.id} ${y.year}`).toBeGreaterThan(-0.5)
    }
    const at = (id: string, year: number) => early.years.find((y) => y.year === year)!.members.find((m) => m.id === id)!.inflation
    // Britain, Greece and Spain were shown at −5 %, −11 % and −5 % in 1993.
    for (const id of ['uk', 'gr', 'es']) expect(Math.abs(at(id, 1993) - at('de', 1993))).toBeLessThan(3)
  })
})

describe('round 4: the previews and the votes measure what the vote counts', () => {
  it('a law before 1991 under majority voting previews by the vote’s own rule (the regional fund read <5 % and passed)', () => {
    const run = upTo('snake')
    const view = nextStop(run)!
    expect(view.state.qualifiedMajority).toBe(true)
    const preview = previewOf(view, ['funds'])
    const vote = voteAt({ ...run, decisions: [...run.decisions, { stop: 'snake', cards: ['funds'] }] }, 'snake')!
    expect(preview.passes === 1).toBe(vote.step.passed)
  })

  it('the pandemic offers its own answer where loans for jobs already stand', () => {
    const view = nextStop(upTo('pandemic'))!
    const offered = cardsOn(view).filter((c) => cardAvailable(c, view.standing, view.founding, view.state) && c.kind !== 'nothing')
    expect(offered.map((c) => c.id)).toContain('reinsurance')
  })
})

describe('round 4: the ladder and the score', () => {
  it('Balassa’s ladder is economic: a government over coal and steel is not political union', () => {
    expect(foundingRung({ policy: { trade: 1, cap: 0, money: 'float', capitalFree: false, cohesion: 0 }, political: true })).toBeLessThan(0)
    expect(foundingRung({ policy: { trade: 3, cap: 2, money: 'single', capitalFree: false, cohesion: 0 }, political: true })).toBe(3)
  })

  it('a choice’s points come apart into parts that add up to them', () => {
    const parts = scorePartsOf(whole)
    expect(parts.output + parts.jobs + parts.prices + parts.trade + parts.other + parts.future).toBeCloseTo(scoreOfRun(whole), 6)
    const [lead] = weightiestChoices(whole, 1)
    expect(lead?.stop.id).toBe('werner')
    const sum = lead!.parts.output + lead!.parts.jobs + lead!.parts.prices + lead!.parts.trade + lead!.parts.other + lead!.parts.future
    expect(sum).toBeCloseTo(lead!.points, 6)
    // One money held prices down and cost jobs: both are in the parts.
    expect(lead!.parts.prices).toBeGreaterThan(0)
    expect(lead!.parts.jobs).toBeLessThan(0)
  })
})
