import { describe, expect, it } from 'vitest'
import { runHistory } from './history.ts'
import { TREATY_TABLES, choicesFrom, signable, type TableDecision } from './tables.ts'
import { putToCouncil } from './council.ts'
import { LAUNCH_ARCHITECTURE, LEVERS, withLever } from './architecture.ts'
import { HISTORICAL_CHOICES } from './strategies.ts'
import { eraPreview, tableAdvice, tableHelp } from './tutor.ts'

/** Follow the adviser from `start` onward, after the given decisions. */
function follow(decisions: readonly TableDecision[]): readonly TableDecision[] {
  const out = [...decisions]
  for (let index = out.length; index < TREATY_TABLES.length; index++) out.push(tableAdvice(out, index))
  return out
}

describe('the treaty table on the difficulty scale (BRIEF, PHASE 2bis, points 3 and 8)', () => {
  it('gives easy an adviser, medium the model, hard the debate', () => {
    expect(tableHelp('easy')).toBe('adviser')
    expect(tableHelp('medium')).toBe('preview')
    expect(tableHelp('hard')).toBe('debate')
  })

  it('easy: following the adviser at every table keeps the union whole, better than history', () => {
    const decisions = follow([])
    let previous = LAUNCH_ARCHITECTURE
    decisions.forEach((decision, index) => {
      const table = TREATY_TABLES[index]!
      expect(signable(previous, decision.architecture, index), String(table.year)).toBe(true)
      expect(putToCouncil(previous, decision.architecture, table.severity).passed, String(table.year)).toBe(true)
      previous = decision.architecture
    })
    const outcome = runHistory(choicesFrom(decisions))
    expect(outcome.broken).toBe(false)
    expect(outcome.exits).toEqual([])
    expect(outcome.peakUnemployment.value).toBeLessThan(runHistory(HISTORICAL_CHOICES).peakUnemployment.value)
  })

  it('easy: the adviser rescues a player who wandered off at the first tables', () => {
    // Every single-lever detour at the first two tables the Council would
    // sign, then the adviser for the rest: the union holds in each.
    let detours = 0
    for (const first of LEVERS) {
      const a = withLever(LAUNCH_ARCHITECTURE, first, 1)
      if (!signable(LAUNCH_ARCHITECTURE, a, 0) || !putToCouncil(LAUNCH_ARCHITECTURE, a, 0).passed) continue
      for (const admitted of [true, false]) {
        detours += 1
        const outcome = runHistory(choicesFrom(follow([{ architecture: a }, { architecture: a, admitted }])))
        expect(outcome.broken, `${first} ${admitted}`).toBe(false)
        expect(outcome.exits, `${first} ${admitted}`).toEqual([])
      }
    }
    expect(detours).toBeGreaterThan(1)
  })

  it('medium: the preview is the model — the adviser’s 2010 package beats signing nothing in its era', () => {
    const decisions = follow([]).slice(0, TREATY_TABLES.findIndex((t) => t.year === 2010) + 1)
    const index = decisions.length - 1
    const preview = eraPreview(decisions.slice(0, index), index, decisions[index]!)
    expect(preview).not.toBeNull()
    expect(preview!.signed.worst.unemployment).toBeLessThan(preview!.nothing.worst.unemployment)
  })

  it('medium: the preview reaches past the era — supervision signed in the crash pays in the sovereign crisis', () => {
    const decisions = follow([])
    const index = TREATY_TABLES.findIndex((t) => t.year === 2008)
    const before = decisions.slice(0, index)
    const preview = eraPreview(before, index, decisions[index]!)!
    expect(decisions[index]!.architecture.bankingUnion).toBe(1)
    expect(preview.rest.signed.worst.unemployment).toBeLessThan(preview.rest.nothing.worst.unemployment)
  })
})
