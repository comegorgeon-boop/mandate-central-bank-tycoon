import { cleanup, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import App from '../App'
import { ACHIEVEMENTS } from '../features/records/achievements.ts'

afterEach(() => {
  cleanup()
  globalThis.localStorage?.clear()
})

describe('the records page', () => {
  it('folds the achievements still to earn behind their count', () => {
    render(
      <MemoryRouter initialEntries={['/records']}>
        <App />
      </MemoryRouter>,
    )
    const folded = document.querySelector('[data-achievements-waiting]') as HTMLDetailsElement
    expect(folded.open).toBe(false)
    expect(folded.querySelector('summary')?.textContent).toBe(`${ACHIEVEMENTS.length} still to earn`)
  })
})
