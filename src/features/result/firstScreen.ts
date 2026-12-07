import type { ScoreComponent } from '../../simulation/index.ts'

/**
 * The readings the result's first screen needs, pure and tested.
 *
 * Judges compared the screen before and after wave 3 and found it said less
 * than it drew: every gap between "with you" and "doing nothing" was the
 * same magenta whether the player had helped or hurt, and the one thing that
 * went worst was folded away. These say which way each gap points, and which
 * loss was the biggest, so the page can put both in words.
 */

/** Which way one gap points, read against the middle of the target band. */
export type GapTone = 'closer' | 'further' | 'level'

/** Under this many points of difference, a gap is drawn but not judged. */
export const LEVEL_WITHIN = 0.1

/** Under this many points of improvement, "closer" is said as "only slightly closer". */
export const SLIGHTLY_WITHIN = 0.3

/**
 * Closer when your path sits nearer the middle of the target band than doing
 * nothing does; further when it sits farther away.
 */
export function gapTone(withYou: number, without: number, centre: number): GapTone {
  const difference = Math.abs(withYou - centre) - Math.abs(without - centre)
  if (Math.abs(difference) < LEVEL_WITHIN) return 'level'
  return difference < 0 ? 'closer' : 'further'
}

/** The tone of each column of a lane. */
export function gapTones(
  withYou: readonly number[],
  without: readonly number[],
  centre: number,
): readonly GapTone[] {
  return withYou.map((value, i) => gapTone(value, without[i] ?? value, centre))
}

export interface LaneEnd {
  readonly name: string
  readonly withYou: readonly number[]
  readonly without: readonly number[]
  readonly centre: number
}

/** How each variable's last reading compares with doing nothing's. */
export function endings(
  lanes: readonly LaneEnd[],
): readonly { readonly name: string; readonly tone: GapTone; readonly by: number }[] {
  return lanes
    .filter((lane) => lane.withYou.length > 0)
    .map((lane) => {
      const last = lane.withYou.length - 1
      const you = lane.withYou[last]
      const nothing = lane.without[last] ?? you
      return {
        name: lane.name,
        tone: gapTone(you, nothing, lane.centre),
        by: Math.abs(Math.abs(you - lane.centre) - Math.abs(nothing - lane.centre)),
      }
    })
}

export interface EndingLine {
  readonly tone: GapTone
  readonly text: string
}

function names(list: readonly string[]): string {
  const [first, ...rest] = list
  return rest.length === 0 ? first : `${[first, ...rest.slice(0, -1).map((one) => one.toLowerCase())].join(', ')} and ${rest.at(-1)?.toLowerCase()}`
}

/**
 * The plain sentence under the lanes. A variable that ended further from
 * target than doing nothing is always named, first; otherwise the ones that
 * ended closer; and when everything ended level, it says so rather than
 * claiming credit.
 */
export function endingLine(lanes: readonly LaneEnd[]): EndingLine {
  const all = endings(lanes)
  const further = all.filter((one) => one.tone === 'further').map((one) => one.name)
  const closerOnes = all.filter((one) => one.tone === 'closer')
  const closer = closerOnes.map((one) => one.name)
  const slightly = closerOnes.every((one) => one.by < SLIGHTLY_WITHIN)
  if (further.length > 0) {
    return { tone: 'further', text: `${names(further)} ended worse than doing nothing: further from target.` }
  }
  if (closer.length > 0) {
    return { tone: slightly ? 'level' : 'closer', text: `${names(closer)} ended ${slightly ? 'only slightly ' : ''}closer to target than doing nothing.` }
  }
  return { tone: 'level', text: 'Both ended level with doing nothing.' }
}

/**
 * The objective that cost the most points: weight times what was missed. The
 * same ranking the written report's "largest single gap" uses.
 */
export function biggestLoss(components: readonly ScoreComponent[]): ScoreComponent | null {
  return [...components].sort((a, b) => b.weight * (1 - b.raw) - a.weight * (1 - a.raw))[0] ?? null
}

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']

/** A count in words, so a fold's lid states it without adding a figure. */
export function countInWords(count: number): string {
  return WORDS[count] ?? 'many'
}

/** The lid of "What happened": how many big shocks the mandate had to answer. */
export function shocksLid(count: number): string {
  return count === 0 ? 'no big shock' : `${countInWords(count)} big shock${count === 1 ? '' : 's'}`
}
