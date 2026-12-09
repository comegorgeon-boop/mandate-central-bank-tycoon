import { describe, expect, it } from 'vitest'
import { fmt, shown } from './parts.tsx'

describe('shown', () => {
  it('reads back a negative as printed, not NaN (tester round 7)', () => {
    expect(fmt(-1.14)).toBe('−1.1')
    expect(shown(-1.14)).toBe(-1.1)
    expect(shown(2.05)).toBe(Number(fmt(2.05)))
    expect(Object.is(shown(-0.04), -0)).toBe(false)
  })
})
