import { describe, expect, it } from 'vitest'
import { addsFigures } from './addsFigures.ts'

describe('a paper’s line of figures', () => {
  it('is dropped when the text already quotes every number', () => {
    expect(addsFigures('Area inflation 4.49 %, objective 2.0 %.', 'The committee has raised rates, with inflation at 4.49 % against an objective of 2.0 %.')).toBe(false)
  })
  it('stays when it adds a figure the text does not give', () => {
    expect(addsFigures('Netherlands: inflation 5.22 %, unemployment 4.99 %, spread 43 bp.', 'Prices here are 3.22 pp above the objective.')).toBe(true)
  })
})
