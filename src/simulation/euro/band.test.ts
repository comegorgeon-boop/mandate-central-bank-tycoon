import { describe, expect, it } from 'vitest'
import {
  BAND_CHAPTERS,
  bandAdvice,
  bandHelp,
  bandScore,
  runBand,
  type BandDecision,
  type BandState,
} from './band.ts'

const hold = (premium: number, controls = false) => (): BandDecision => ({ premium, controls, action: 'hold' })
const leaveAtOnce =
  (anchor: readonly number[]) =>
  (state: BandState): BandDecision =>
    state.period === 0
      ? { premium: 0, controls: false, action: 'leave' }
      : {
          premium: 1.5 + state.inflation + 0.5 * (state.inflation - 2) + 0.5 * state.gap - (anchor[state.period] ?? 0),
          controls: false,
          action: 'hold',
        }

describe('the prologue: a currency in a band (BRIEF phase 3, Mundell’s trilemma)', () => {
  const ems = BAND_CHAPTERS.ems
  const snake = BAND_CHAPTERS.snake

  it('1992: with capital free, a peg defended by nothing falls in the third quarter', () => {
    const run = runBand(ems, hold(0))
    expect(run.final.ended).toBe('forced')
    expect(run.states.findIndex((state) => !state.inBand) - 1).toBe(2) // 1992 Q3
    // Controls cannot save it: capital is free, the option is gone.
    expect(runBand(ems, hold(0, true)).final.ended).toBe('forced')
  })

  it('1992: holding the band costs the rate — fixed and free means no policy of your own', () => {
    const held = runBand(ems, hold(4))
    expect(held.final.inBand).toBe(true)
    expect(Math.max(...held.states.map((state) => state.unemployment))).toBeGreaterThan(6.5)
    const left = runBand(ems, leaveAtOnce(ems.anchorRate))
    expect(Math.max(...left.states.map((state) => state.unemployment))).toBeLessThan(
      Math.max(...held.states.map((state) => state.unemployment)),
    )
  })

  it('the 1970s: leaving the band has a price — the currency overshoots and prices follow', () => {
    const left = runBand(snake, leaveAtOnce(snake.anchorRate))
    const advised = runBand(snake, (state) => bandAdvice(snake, state))
    expect(bandScore(left, snake)).toBeGreaterThan(3 * bandScore(advised, snake))
  })

  it('easy: the adviser is never forced out, and beats doing nothing', () => {
    for (const chapter of [snake, ems]) {
      const advised = runBand(chapter, (state) => bandAdvice(chapter, state))
      expect(advised.final.ended, chapter.id).not.toBe('forced')
      expect(bandScore(advised, chapter), chapter.id).toBeLessThan(bandScore(runBand(chapter, hold(0)), chapter))
    }
  })

  it('the snake is held, by the adviser, with realignments — the way it was', () => {
    const advised = runBand(snake, (state) => bandAdvice(snake, state))
    expect(advised.final.inBand).toBe(true)
    expect(advised.final.realignments).toBeGreaterThan(0)
  })

  it('never holds all three corners at once', () => {
    for (const chapter of [snake, ems]) {
      for (const decide of [hold(0), hold(2, true), hold(6), leaveAtOnce(chapter.anchorRate)]) {
        for (const state of runBand(chapter, decide).states) {
          const held = [state.corners.fixedRate, state.corners.freeCapital, state.corners.ownPolicy].filter(Boolean)
          expect(held.length).toBeLessThanOrEqual(2)
        }
      }
    }
  })

  it('is history, not dice: the same decisions give the same years', () => {
    expect(runBand(ems, hold(3)).states).toEqual(runBand(ems, hold(3)).states)
  })

  it('shows easy an adviser, medium the next period, hard nothing', () => {
    expect(bandHelp('easy')).toBe('adviser')
    expect(bandHelp('medium')).toBe('preview')
    expect(bandHelp('hard')).toBe('nothing')
  })
})
