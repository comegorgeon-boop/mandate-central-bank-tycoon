import { anchorFragilityOf, scenarioOf, type RunConfig } from '../../simulation/index.ts'

/**
 * The debrief of a chapter whose anchor was hidden (QUESTIONS #39, point 3).
 *
 * After the run, and only then, the game says which anchor the player was
 * dealt, and states the real debate honestly, both camps. It quotes nobody:
 * each side is the argument, in the game's own words.
 */
export interface AnchorDebrief {
  readonly draw: 'robust' | 'middle' | 'fragile'
  /** What this run's anchor was, in one sentence. */
  readonly reveal: string
  readonly camps: readonly { readonly side: string; readonly argument: string }[]
  /** Why the game cannot settle it, and what it did instead. */
  readonly honest: string
}

const REVEAL: Readonly<Record<AnchorDebrief['draw'], string>> = {
  robust: 'This run’s anchor was robust: expectations would have held even if you had waited.',
  middle: 'This run’s anchor was in between: it bent under a long miss, and held under a short one.',
  fragile: 'This run’s anchor was fragile: a long miss would have carried expectations away.',
}

export function anchorDebrief(config: RunConfig): AnchorDebrief | null {
  const range = scenarioOf(config)?.uncertainAnchor
  if (range === undefined) return null
  const share = (anchorFragilityOf(config) - range.robust) / (range.fragile - range.robust)
  const draw = share < 1 / 3 ? 'robust' : share < 2 / 3 ? 'middle' : 'fragile'
  return {
    draw,
    reveal: REVEAL[draw],
    camps: [
      {
        side: 'It was mostly energy, and would have fallen on its own',
        argument:
          'The surge came from gas, food and broken supply chains. When gas prices fell, inflation fell with them, so on this reading the rises added the risk of a recession for little.',
      },
      {
        side: 'The rises kept expectations anchored',
        argument:
          'Long-run expectations and wage deals stayed close to the target. On this reading, that is because the central banks moved hard, and waiting longer risked a 1970s spiral.',
      },
    ],
    honest:
      'Nobody can rerun the real year without the rises, so the record cannot settle it. Your run is one answer, on the anchor you were dealt; the other seeds deal the other anchors.',
  }
}
