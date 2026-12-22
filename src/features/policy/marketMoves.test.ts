import { describe, expect, it } from 'vitest'
import { VOLATILITY, type ObservationSet, type SeriesId } from '../../simulation/index.ts'
import { biggestMoves } from './marketMoves.ts'

const set = (values: Partial<Record<SeriesId, number>>): ObservationSet =>
  ({
    meetingIndex: 0,
    indicators: Object.fromEntries(Object.entries(values).map(([id, value]) => [id, { value }])),
    forecasts: [],
    newswire: [],
    clues: [],
    taylorBenchmark: 0,
  }) as unknown as ObservationSet

describe('the day after names what a move is measured against', () => {
  it('gives market nerves both ends of the move and the calm level', () => {
    const [move] = biggestMoves(set({ market_volatility: 11 }), set({ market_volatility: 13.9 }), 'ecb')
    expect(move?.name).toBe('Markets more nervous')
    expect(move?.text).toBe('11.0 → 13.9')
    expect(move?.reference).toBe(`a decision they had not priced unsettles them; calm is ${VOLATILITY.base}`)
    // The word follows the two ends printed beside it (round 5).
    const [calmer] = biggestMoves(set({ market_volatility: 54.4 }), set({ market_volatility: 50.4 }), 'ecb')
    expect(calmer?.name).toBe('Markets calmer')
    expect(calmer?.text).toBe('54.4 → 50.4')
  })

  it('reads the currency index as a per cent change of its value', () => {
    const [move] = biggestMoves(set({ exchange_rate: 100 }), set({ exchange_rate: 100.6 }), 'ecb')
    expect(move?.name).toBe('The euro stronger')
    expect(move?.text).toBe('+0.6 %')
    expect(move?.reference).toBe('against its trading partners')
    const [down] = biggestMoves(set({ exchange_rate: 120 }), set({ exchange_rate: 118.8 }), 'fed')
    expect(down?.name).toBe('The dollar weaker')
    expect(down?.text).toBe('−1.0 %')
  })

  it('leaves a yield without a reference line', () => {
    const [move] = biggestMoves(set({ long_rate: 3 }), set({ long_rate: 3.2 }), 'fed')
    expect(move?.reference).toBeNull()
  })
})
