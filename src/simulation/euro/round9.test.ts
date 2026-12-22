/**
 * Build Europe after tester round 9 (QUESTIONS #71): each contradiction the testers read, held fixed.
 */
import { describe, expect, it } from 'vitest'
import { adviserDecision, historyRecord, historyRun, nextStop, playBy, playEurope, type EuropeDecision, type StopView } from './europe.ts'
import { cardOwnOutlook, choiceLine, departureLabel, historyWord, keyLine, swingCause, type Gap } from './consequences.ts'

const customs = (v: StopView): EuropeDecision => ({ stop: v.stop.id, cards: v.stop.id === 'schuman' ? ['coal'] : v.stop.id === 'rome' ? ['common-market'] : ['nothing'] })
const britainEarly = (v: StopView): EuropeDecision => {
  const d = adviserDecision(v)
  return v.stop.id === 'rome' ? { ...d, cards: [...d.cards.filter((c) => c !== 'nothing'), 'with-britain'] } : d
}

describe('the founding decades carry into 1999 (tester round 9: "not their jobless rates")', () => {
  it('history’s cards hand over nothing: the euro years start from the record', () => {
    const played = playEurope(historyRun('r9a', 1950))
    expect(played.choices.inherited).toBeUndefined()
  })

  it('a customs union for ever hands over its decades: no anchor imported, prices never tied', () => {
    const played = playEurope(playBy('r9a', customs, 1950))
    const italy = played.choices.inherited?.it
    expect(italy).toBeDefined()
    // Never pegged to the mark: less credibility imported than history's EMS gave.
    expect(italy!.credibility).toBeLessThan(0.8)
    // And the euro model's 1999 is no longer the record's for every member.
    const record = historyRecord(1950).outcome.years.find((y) => y.year === 1999)!
    const mine = played.outcome.years.find((y) => y.year === 1999)!
    const moved = mine.members.filter((m) => Math.abs(m.unemployment - record.members.find((r) => r.id === m.id)!.unemployment) >= 0.5)
    expect(moved.length).toBeGreaterThan(0)
  }, 60_000)
})

describe('a verdict read at the year it is shown', () => {
  it('on history’s road no chip parts from history before 1991, so no swing is blamed on anything', () => {
    const run = historyRun('r9b', 1950)
    for (const year of [1960, 1972, 1978, 1985, 1990]) expect(swingCause(run, year)).toBeNull()
  }, 60_000)

  it('a chip that parts from history names the choice that makes most of it, or says none does', () => {
    const run = playBy('r9b', britainEarly, 1950)
    const lines = [1975, 1980, 1985, 1990].map((y) => swingCause(run, y)).filter((l) => l !== null)
    for (const line of lines) {
      expect(line!.text).toMatch(/output per head \d+\u00a0% (above|below) history’s choices in \d{4}/)
      if (line!.cause !== null) expect(Math.sign(line!.cause.points)).toBe(Math.sign(line!.rel))
      else expect(line!.text).toMatch(/how your choices combine in the model/)
    }
  }, 120_000)
})

describe('the record', () => {
  it('"Same" exactly where the printed figure is 0 (tester round 9: "−1 on your final score / Same")', () => {
    expect(historyWord(0.4)).toBe('same')
    expect(historyWord(0.7)).toBe('better')
    expect(historyWord(-0.6)).toBe('worse')
  })

  it('no "Another answer to the no" without a departure: the same cards read as history’s', () => {
    expect(departureLabel([], [], [], null)).toBe('The same cards as history’s choice')
  })

  it('"Propose nothing" where history proposed nothing names no answer to a no', () => {
    const run = historyRun('r9c', 1991)
    run.decisions.forEach((d, index) => {
      if (!d.cards.includes('nothing')) return
      const decided = { ...run, decisions: [...run.decisions.slice(0, index), { ...d, onRefusal: 'abandon' as const }] }
      expect(choiceLine(decided, index)?.lead ?? '').not.toMatch(/After the no/)
    })
  }, 120_000)
})

describe('keys and lines', () => {
  const gap = (who: string, series: Gap['series']): Gap => ({ series, who, id: 'es', year: 2012, yours: 20, theirs: 10, strength: 3, good: false })

  it('medium says what is at stake and for whom, never which way', () => {
    const line = keyLine({ same: false, score: -12, risk: gap('Spain', 'jobs'), upside: null }, 'medium')
    expect(line).toBe('At stake: a lot either way, mostly Spain’s jobs, more or fewer')
    expect(line).not.toMatch(/better|worse/)
  })

  it('a card’s risk is never for a year already reached', () => {
    let run = { seed: 'r9d', decisions: [] as EuropeDecision[], start: 1950 as const }
    for (let i = 0; i < 6; i += 1) {
      const view = nextStop(run)
      if (view === null) break
      for (const card of view.stop.cards) {
        const own = cardOwnOutlook(view, run, card.id)
        for (const g of [own.risk, own.upside]) if (g !== null) expect(g.year).toBeGreaterThan(view.stop.year)
      }
      run = { ...run, decisions: [...run.decisions, adviserDecision(view)] }
    }
  }, 120_000)
})
