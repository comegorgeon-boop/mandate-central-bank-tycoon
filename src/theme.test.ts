import { describe, expect, it } from 'vitest'
import { themeFromSearch } from './theme.ts'

describe('the hidden theme switch', () => {
  it('reads the three variants', () => {
    expect(themeFromSearch('?theme=v1')).toBe('v1')
    expect(themeFromSearch('?seed=x&theme=v2')).toBe('v2')
    expect(themeFromSearch('?theme=v3')).toBe('v3')
  })

  it('leaves the default alone without a known parameter', () => {
    expect(themeFromSearch('')).toBeNull()
    expect(themeFromSearch('?theme=')).toBeNull()
    expect(themeFromSearch('?theme=V1')).toBeNull()
    expect(themeFromSearch('?theme=dark')).toBeNull()
  })
})
