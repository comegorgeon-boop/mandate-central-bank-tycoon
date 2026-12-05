import { describe, expect, it } from 'vitest'
import { splitTape, type ReactionItem } from './reaction.ts'

const item = (id: string, before: string, after: string): ReactionItem => ({ id, label: id, before, after, note: '' })

describe('the tape shows what moved', () => {
  it('keeps the policy rate even unmoved, folds every other unchanged reading', () => {
    const { moved, still } = splitTape([
      item('policy', '2.50 %', '2.50 %'),
      item('ten_year', '4.82 %', '4.77 %'),
      item('fx', '100.3', '100.3'),
    ])
    expect(moved.map((m) => m.id)).toEqual(['policy', 'ten_year'])
    expect(still.map((m) => m.id)).toEqual(['fx'])
  })
})
