/**
 * Build Europe after tester round 8, the follow-up (QUESTIONS #69, follow-up): one rounding from the effect
 * screen to the final screen, Maastricht's dates in one wording, cards named as what they add, a refusal that
 * names only the countries at its table.
 */
import { describe, expect, it } from 'vitest'
import { againstHistoryAt, departuresFromHistory, refusalLine, wholePoints, wholeRows } from './consequences.ts'
import {
  MAASTRICHT_DATES,
  MAASTRICHT_START,
  STOPS,
  adviserDecision,
  cardsOn,
  historyRun,
  momentOf,
  nextStop,
  playBy,
  type EuropeDecision,
  type EuropeRun,
  type StopView,
} from './europe.ts'
import { POLITIES } from './support.ts'

const everyone = (v: StopView): EuropeDecision => {
  const d = adviserDecision(v)
  return v.stop.id === 'rome' ? { ...d, cards: [...d.cards.filter((c) => c !== 'nothing'), 'with-britain'] } : d
}

describe('one rounding, from the same numbers, everywhere (tester round 8: +68 in 1957, +67 on the final)', () => {
  it('each final row is the figure its effect screen printed, and the rows with the rounding row make the total', () => {
    let drifted = 0
    for (const seed of ['p0', 'p1', 'p2', 'p5']) {
      for (const run of [playBy(seed, adviserDecision, 1950), playBy(seed, everyone, 1950)]) {
        const departures = departuresFromHistory(run)
        const whole = wholeRows(
          departures.items.map((d) => d.points),
          departures.total,
        )
        const byIndex = new Map(departures.items.map((d, i) => [Number(d.key.split('|')[1]), whole.rows[i]!]))
        run.decisions.forEach((_, index) => {
          const reading = againstHistoryAt(run, index)!
          // The effect screen's header: "nothing to count" (0) where it stood as history's, else wholePoints.
          const printed = reading.same ? 0 : wholePoints(reading.points)
          expect(printed).toBe(byIndex.get(index) ?? 0)
        })
        expect(whole.rows.reduce((a, b) => a + b, 0) + whole.rounding).toBe(Math.round(departures.total))
        if (whole.rounding !== 0) drifted += 1
      }
    }
    // The case the tester read: rows rounded one by one that do not make the rounded total, said in a row.
    expect(drifted).toBeGreaterThan(0)
  }, 120_000)

  it('wholePoints never prints −0', () => {
    expect(Object.is(wholePoints(-0.3), 0)).toBe(true)
    expect(wholeRows([67.6, 6.6, -0.4], 73.8)).toEqual({ rows: [68, 7, 0], total: 74, rounding: -1 })
  })
})

describe('Maastricht, negotiated in December 1991 and signed in February 1992, in one wording', () => {
  it('the setup and the stop name the same dates', () => {
    expect(MAASTRICHT_START).toMatch(/December 1991.*February 1992/)
    expect(MAASTRICHT_DATES).toMatch(/December 1991.*February 1992/)
    const view = nextStop({ seed: 'tests', decisions: [] })!
    expect(view.stop.id).toBe('maastricht')
    expect(view.stop.year).toBe(1992)
    expect(momentOf(view)).toContain(MAASTRICHT_DATES)
  })
})

/** History's road to a stop (from Maastricht), with `swap` played at the stops it names instead of history's. */
function viewAt(stopId: string, swap: Readonly<Record<string, readonly string[]>> = {}): StopView {
  let run: EuropeRun = { seed: 'tests', decisions: [] }
  for (let guard = 0; guard < 40; guard += 1) {
    const view = nextStop(run)!
    if (view.stop.id === stopId) return view
    const history = historyRun('tests', 1991).decisions.find((d) => d.stop === view.stop.id) ?? { stop: view.stop.id, cards: ['nothing'] }
    const cards = swap[view.stop.id] ?? history.cards
    run = { ...run, decisions: [...run.decisions, { ...history, cards, onRefusal: 'revote' }] }
  }
  throw new Error(`no stop ${stopId}`)
}

describe('a card for what is in force is offered as what it adds, named so (tester round 8)', () => {
  it('reinsurance passed in a crisis: 2020 offers to make it permanent, not "Permanent unemployment reinsurance"', () => {
    const fresh = cardsOn(viewAt('pandemic')).find((c) => c.id === 'reinsurance')!
    expect(fresh.label).toBe('Permanent unemployment reinsurance')
    const view = viewAt('pandemic', { debt: ['esm', 'reinsurance'] })
    expect(view.standing.unemploymentReinsurance).toBe(1)
    const deeper = cardsOn(view).find((c) => c.id === 'reinsurance')!
    expect(deeper.label).toBe('Make unemployment reinsurance permanent')
  })

  it('the crisis reinsurance says it is for a crisis; 2012’s budget card is named a budget, not "A fiscal union"', () => {
    const debt = STOPS.find((s) => s.id === 'debt')!
    expect(debt.cards.find((c) => c.id === 'reinsurance')?.label).toBe('Unemployment reinsurance in a crisis')
    const labels = STOPS.flatMap((s) => s.cards.map((c) => c.label))
    expect(labels).not.toContain('A fiscal union')
    expect(STOPS.find((s) => s.id === 'whatever')!.cards.find((c) => c.id === 'fiscal')?.label).toBe('A federal budget')
  })
})

describe('a refusal names only the countries at its table (QUESTIONS #69 leftover: the Baltic states in 1992)', () => {
  it('a refused Maastricht never quotes the East, outside the union in 1992', () => {
    const east = POLITIES.find((p) => p.id === 'east')!.economy
    let refused = 0
    for (let i = 10; i < 22; i += 1) {
      const run = historyRun(`p${i}`, 1950)
      const index = run.decisions.findIndex((d) => d.stop === 'maastricht')
      const line = refusalLine(run, index)
      if (line === null) continue
      refused += 1
      if (line.gap?.id !== undefined) expect(line.gap.id).not.toBe(east)
      expect(line.text).not.toMatch(/the East|Baltic/)
    }
    expect(refused).toBeGreaterThan(0)
  }, 120_000)
})
