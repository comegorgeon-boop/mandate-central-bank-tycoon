import { describe, expect, it } from 'vitest'
import { HISTORY_MEMBERS } from './history.ts'
import { historyRun, nextStop, playEurope, type EuropeRun } from './europe.ts'
import { BARS, crisisFork, immediateLines, ledgerOf, priceOf, segmentsOf, tiedBackLines } from './consequences.ts'

const SEED = 'ag2'
const RUN = historyRun(SEED, 1991)
const upTo = (run: EuropeRun, stop: string): EuropeRun => ({ ...run, decisions: run.decisions.slice(0, run.decisions.findIndex((d) => d.stop === stop)) })
const through = (run: EuropeRun, stop: string): EuropeRun => ({ ...run, decisions: run.decisions.slice(0, run.decisions.findIndex((d) => d.stop === stop) + 1) })
const idOf = (name: string): string => HISTORY_MEMBERS.find((m) => m.name.toLowerCase() === name.toLowerCase())?.id ?? ''

describe('consequences tied back to the choice that made them (QUESTIONS #61)', () => {
  it('every tied line is what the run without that choice gives, read again from the engine', () => {
    for (const segment of segmentsOf(RUN).filter((s) => s.from >= 2008)) {
      const lines = tiedBackLines(RUN, segment.from, segment.to)
      expect(lines.length).toBeLessThanOrEqual(2)
      for (const line of lines) {
        if (line.gap.series !== 'jobs' && line.gap.series !== 'spread') continue
        const arm = playEurope(line.entry.arm)
        const year = arm.outcome.years.find((y) => y.year === line.gap.year)!
        const member = year.members.find((m) => m.id === idOf(line.gap.who))!
        expect(line.gap.series === 'jobs' ? member.unemployment : member.spread).toBeCloseTo(line.gap.theirs, 6)
        const gap = line.gap.series === 'jobs' ? Math.abs(Math.round(line.gap.yours) - Math.round(line.gap.theirs)) : Math.abs(line.gap.yours - line.gap.theirs)
        expect(gap).toBeGreaterThanOrEqual(line.gap.series === 'jobs' ? BARS.jobs : BARS.spreadBp)
      }
    }
  })

  it('names the choice in the lead, and says "without it" for a signed card', () => {
    const lines = segmentsOf(RUN).flatMap((s) => tiedBackLines(RUN, s.from, s.to))
    expect(lines.length).toBeGreaterThan(0)
    for (const line of lines) {
      expect(line.lead).toContain(line.entry.card.label)
      expect(line.lead).toContain(String(line.entry.stop.year))
      if (line.entry.kind === 'signed' && line.gap.series !== 'exit' && line.gap.series !== 'break') expect(line.text).toMatch(/without it\.$/)
    }
  })

  it('keeps a reform that failed its vote out of the ledger', () => {
    // Eurobonds in 2010 on history's road: no government of the creditors signs (0 % in the fork).
    const run: EuropeRun = { ...RUN, decisions: [...upTo(RUN, 'debt').decisions, { stop: 'debt', cards: ['eurobonds'], onRefusal: 'abandon' }] }
    expect(ledgerOf(run, 'debt').some((e) => e.kind === 'signed' && e.card.id === 'eurobonds')).toBe(false)
    // Turning down history's loans is in it.
    expect(ledgerOf(run, 'debt').some((e) => e.kind === 'declined' && e.card.id === 'esm')).toBe(true)
  })

  it('reacts at once to history’s 2010 loans: what they moved, against the same road without them', () => {
    const lines = immediateLines(through(RUN, 'debt'), 'debt')
    expect(lines.length).toBeGreaterThan(0)
    expect(lines[0]!.lead).toContain('Loans with conditions')
    expect(lines[0]!.gap).not.toBeNull()
  })

  it('draws a real fork in 2008: the answers part, the worst is known, and nothing is the tick', () => {
    const before = upTo(RUN, 'crash')
    const fork = crisisFork(nextStop(before)!, before)!
    expect(fork).not.toBeNull()
    const outcome = (id: string) => fork.options.find((o) => o.id === id)!.outcome
    expect(outcome('banking')).toBeLessThan(outcome('national') - BARS.jobs)
    expect(fork.options.some((o) => o.id === 'nothing')).toBe(true)
    expect(fork.options.every((o) => o.passes >= 0 && o.passes <= 1)).toBe(true)
  })

  it('prices a bold card instead of hiding it', () => {
    const before = upTo(RUN, 'crash')
    expect(priceOf(nextStop(before)!, 'union')).toMatch(/^Price: heavy in /)
  })

  it('replays the same lines for the same seed', () => {
    const a = tiedBackLines(RUN, 2008, 2009).map((l) => `${l.lead} ${l.text}`)
    const b = tiedBackLines(historyRun(SEED, 1991), 2008, 2009).map((l) => `${l.lead} ${l.text}`)
    expect(a).toEqual(b)
  })
})
