// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { LAUNCH_ARCHITECTURE, withLever } from './architecture.ts'
import { TREATY_TABLES, choicesFrom, eraEnd, withinOneStep } from './tables.ts'
import { HISTORICAL_CHOICES } from './strategies.ts'
import { runHistory } from './history.ts'
import { putToCouncil } from './council.ts'

describe('the treaty tables', () => {
  it('run in order and cover every year to the end', () => {
    const years = TREATY_TABLES.map((t) => t.year)
    expect([...years].sort((a, b) => a - b)).toEqual(years)
    expect(eraEnd(TREATY_TABLES.length - 1)).toBe(2024)
    expect(eraEnd(0)).toBe(TREATY_TABLES[1].year - 1)
  })

  it('allow one step per lever per table', () => {
    const one = withLever(LAUNCH_ARCHITECTURE, 'bankingUnion', 1)
    expect(withinOneStep(LAUNCH_ARCHITECTURE, one)).toBe(true)
    expect(withinOneStep(LAUNCH_ARCHITECTURE, withLever(one, 'bankingUnion', 1))).toBe(false)
  })

  it('turn decisions into the model’s choices, refusals included', () => {
    const choices = choicesFrom([
      { architecture: LAUNCH_ARCHITECTURE },
      { architecture: LAUNCH_ARCHITECTURE, admitted: false },
    ])
    expect(choices.refused).toEqual(['gr'])
    expect(choices.timeline.map((e) => e.from)).toEqual([1999, 2001])
  })

  it('let a far-sighted player reach the expert’s result through the Council', () => {
    const a = (o: object) => ({ ...LAUNCH_ARCHITECTURE, ...o })
    const crisisBuild = a({ bankingUnion: 2, mobility: 1, lastResort: 1, fiscalRules: 2 })
    const late = a({ bankingUnion: 3, mobility: 1, lastResort: 1, fiscalRules: 2 })
    const path = [
      { architecture: a({ bankingUnion: 1 }) },
      { architecture: a({ bankingUnion: 1, mobility: 1 }), admitted: true },
      { architecture: a({ bankingUnion: 2, mobility: 1 }) },
      { architecture: crisisBuild },
      { architecture: crisisBuild },
      { architecture: late },
      { architecture: late },
      { architecture: late },
      { architecture: { ...late, federalBudget: 1, commonDebt: 1, unemploymentReinsurance: 1 } },
      { architecture: { ...late, federalBudget: 1, commonDebt: 1, unemploymentReinsurance: 1 } },
    ]
    let previous = LAUNCH_ARCHITECTURE
    path.forEach((decision, index) => {
      const table = TREATY_TABLES[index]
      expect(withinOneStep(previous, decision.architecture), String(table.year)).toBe(true)
      expect(putToCouncil(previous, decision.architecture, table.severity).passed, String(table.year)).toBe(true)
      previous = decision.architecture
    })
    const outcome = runHistory(choicesFrom(path))
    expect(outcome.exits).toEqual([])
    expect(outcome.peakUnemployment.value).toBeLessThan(21)
  })

  it('can rebuild what actually happened at these tables, votes included', () => {
    const at = (year: number) =>
      [...HISTORICAL_CHOICES.timeline].reverse().find((e) => e.from <= year)?.architecture ?? LAUNCH_ARCHITECTURE
    const decisions = TREATY_TABLES.map((t) => ({ architecture: at(t.year), admitted: true }))
    for (let i = 1; i < decisions.length; i += 1) {
      expect(withinOneStep(decisions[i - 1].architecture, decisions[i].architecture), String(TREATY_TABLES[i].year)).toBe(true)
      expect(
        putToCouncil(decisions[i - 1].architecture, decisions[i].architecture, TREATY_TABLES[i].severity).passed,
        String(TREATY_TABLES[i].year),
      ).toBe(true)
    }
    expect(runHistory(choicesFrom(decisions)).exits).toEqual([])
  })
})
