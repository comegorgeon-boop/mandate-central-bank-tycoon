/**
 * Tester round 8 (QUESTIONS #69): each contradiction the testers read, held shut.
 */
import { describe, expect, it } from 'vitest'
import {
  cardOwnOutlook,
  choiceLine,
  departureLabel,
  historyLosses,
  keyLine,
  packageOutlook,
  refusalLine,
  refusedCards,
  riskLine,
  stoodKey,
  upsideLine,
} from './consequences.ts'
import { STOPS, continueWithHistory, historyRun, nextStop, playEurope, previewOf, voteAt, type EuropeRun, type ReformCard } from './europe.ts'
import { refusalLink } from './causes.ts'

const card = (id: string, label: string, group?: string): ReformCard => ({ id, label, brings: '', costs: '', ...(group === undefined ? {} : { group }) }) as ReformCard

/** History from 1950 up to (not including) a stop. */
function upTo(seed: string, stopId: string): EuropeRun {
  const whole = historyRun(seed, 1950)
  const at = whole.decisions.findIndex((d) => d.stop === stopId)
  return { ...whole, decisions: whole.decisions.slice(0, at) }
}

describe('the ledger counts what stood (tester round 8)', () => {
  it('another answer to a no that was never said is history’s road, not "Another answer to the no"', () => {
    const seed = 'p0'
    const whole = historyRun(seed, 1991)
    // Single Act passes first time on p0 from 1950; from 1991 take the first stop whose vote passed at once.
    const index = whole.decisions.findIndex((d, i) => {
      const step = voteAt({ ...whole, decisions: whole.decisions.slice(0, i + 1) }, d.stop)?.step
      return step !== undefined && step.attempt === 0 && step.passed
    })
    expect(index).toBeGreaterThanOrEqual(0)
    const d = whole.decisions[index]!
    const other = (d.onRefusal ?? 'abandon') === 'abandon' ? 'revote' : 'abandon'
    const run = continueWithHistory({ ...whole, decisions: [...whole.decisions.slice(0, index), { ...d, onRefusal: other }] })
    const line = choiceLine(run, index)!
    expect(line.reading.same).toBe(true)
    expect(line.lead).not.toMatch(/Another answer/)
  })

  it('a refused card is named refused, never credited as a choice that stood', () => {
    expect(departureLabel([card('pu', 'Propose political union')], [], [card('pu', 'Propose political union')])).toBe('“Propose political union” refused')
    expect(departureLabel([card('a', 'A')], [card('b', 'B')])).toBe('A; “B” left out')
  })

  it('a refusal costs what the package would have done, and history losing the same reform is said', () => {
    // From 1950 on p12, Maastricht falls on history's own road (p0 until QUESTIONS #76 let France's no go through
    // the parliaments the year after): the euro counts 0 against history, and the refusal line carries what it took.
    const seed = 'p12'
    const run = historyRun(seed, 1950)
    const index = run.decisions.findIndex((d) => d.stop === 'maastricht')
    const refused = refusedCards(run, index).map((c) => c.id)
    expect(refused).toContain('euro')
    const line = refusalLine(run, index)!
    expect(line.lead).toMatch(/refused/)
    expect(Math.abs(line.points)).toBeGreaterThan(1)
    expect(historyLosses(seed, 1950).some((l) => l.cards.some((c) => c.id === 'euro'))).toBe(true)
    // History's own choice met the same no: "As history chose" says so, not "stays on its road".
    // QUESTIONS #76: and that in history it passed.
    expect(choiceLine(run, index)!.text).toMatch(/same no|fails, though in history it passed/)
  }, 120_000)

  it('the laws of a fallen treaty stand in the Council, and count as standing', () => {
    const run = historyRun('p0', 1950)
    const step = voteAt(run, 'maastricht')!.step
    expect(step.passed).toBe(false)
    expect(step.laws ?? []).toContain('cohesion')
    expect(stoodKey(run, run.decisions.findIndex((d) => d.stop === 'maastricht'))).toMatch(/cohesion/)
  }, 120_000)
})

describe('texts follow the state (tester round 8)', () => {
  it('a road without the euro has no euro risks', () => {
    const gap = { series: 'exit', who: 'The Baltic states', year: 2008 } as unknown as Parameters<typeof riskLine>[0]
    expect(riskLine(gap, false)).toBe('Risk: The Baltic states leave the union')
    expect(upsideLine(gap, false)).toMatch(/the union$/)
    expect(riskLine(gap)).toMatch(/the euro$/)
  })

  it('the refusal names every country that said no; constraining dissensus is post-Maastricht', () => {
    const link = refusalLink('Denmark’s voters', 3, 40, 1, 1992, 'Denmark’s voters and Ireland’s voters', 'Denmark')
    expect(link.text).toMatch(/^Denmark’s voters and Ireland’s voters said no: support for the union in Denmark/)
    expect(refusalLink('Britain', 3, 40, 1, 1987).theory).not.toMatch(/Hooghe/)
  })

  it('rearming Germany in NATO is history’s road once the army failed', () => {
    const view = nextStop(upTo('p0', 'edc'))!
    expect(view.stop.id).toBe('edc')
    const outlook = packageOutlook(view, upTo('p0', 'edc'), ['nato'])
    expect(keyLine(outlook, 'medium')).toBe('As history chose')
  }, 60_000)

  it('the facts: the ERM crisis of 1992, one worker in five on the land, minimum-wage rules', () => {
    const ems = STOPS.find((s) => s.id === 'ems')!
    expect(ems.moment).toMatch(/in 1992/)
    expect(STOPS.find((s) => s.id === 'cap')?.moment).toMatch(/One worker in five/)
    expect(STOPS.flatMap((s) => s.cards).some((c) => c.label === 'A European minimum wage')).toBe(false)
  })
})

describe('upside and risk belong to their card (tester round 8)', () => {
  it('none on "Propose nothing", never one country on both sides, only countries at the table', () => {
    for (const stopId of ['schuman', 'single-act']) {
      const run = upTo('p0', stopId)
      const view = nextStop(run)!
      expect(view.stop.id).toBe(stopId)
      for (const c of view.stop.cards) {
        const own = cardOwnOutlook(view, run, c.id)
        if (c.kind === 'nothing') expect(own).toEqual({ upside: null, risk: null })
        if (own.upside !== null && own.risk !== null) expect(own.upside.who).not.toBe(own.risk.who)
        if (stopId === 'schuman') {
          expect(own.upside?.who ?? '').not.toMatch(/Greece/)
          expect(own.risk?.who ?? '').not.toMatch(/Greece/)
        }
      }
    }
  }, 120_000)
})

describe('honest odds (tester round 8)', () => {
  it('a country the package keeps out does not vote on it', () => {
    const run = upTo('p0', 'single-act')
    const view = nextStop(run)!
    const held = previewOf(view, ['south-later', ...view.stop.cards.filter((c) => c.history === true && c.id !== 'south-later').map((c) => c.id)])
    expect(held.odds.some((o) => o.polity === 'es' || o.polity === 'pt')).toBe(false)
    expect(playEurope(run).final.left).toBeDefined()
  }, 60_000)
})
