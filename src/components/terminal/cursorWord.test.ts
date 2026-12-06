import { describe, expect, it } from 'vitest'
import { cursorWord } from './cursorWord.ts'

describe('the word under a gauge', () => {
  const guard = { kind: 'guard', distance: 0, met: false }
  it('never says growing below zero', () => {
    expect(cursorWord({ ...guard, value: -0.1, breached: false })).toBe('stalling')
    expect(cursorWord({ ...guard, value: 1.3, breached: false })).toBe('growing')
    expect(cursorWord({ ...guard, value: -1.5, breached: true })).toBe('shrinking')
  })
  it('places an objective against its zone', () => {
    const objective = { kind: 'target', value: 5, breached: false }
    expect(cursorWord({ ...objective, distance: 2, met: false })).toBe('above the zone')
    expect(cursorWord({ ...objective, distance: -1, met: false })).toBe('below the zone')
    expect(cursorWord({ ...objective, distance: 0, met: true })).toBe('in the zone')
  })
})
