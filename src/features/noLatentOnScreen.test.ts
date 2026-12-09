// @vitest-environment node
import { describe, expect, it } from 'vitest'

/**
 * **A meeting screen shows the published economy, never the true one.**
 *
 * The specification's imperfect-information rule, and the briefing's own
 * promise to the player ("you will never see the economy as it is, only as it
 * was measured"), were both broken by the board, the order line, the
 * dispatches and the bulletin, which read `state.latent` — so one screen
 * carried two inflations, the true one on the gauge and the published one on
 * the panel (JOURNAL 30). They now go through `publishedView`.
 *
 * This fails on any screen-facing source that reads `.latent` and is not
 * listed below with its reason. Reading it *through* `publishedView` does not
 * count: that function's job is to replace what a player could not know.
 */
const SOURCES = import.meta.glob(['/src/features/**/*.{ts,tsx}', '/src/pages/**/*.{ts,tsx}', '/src/components/**/*.{ts,tsx}'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

const ALLOWED: Readonly<Record<string, string>> = {
  '/src/pages/ResultPage.tsx': 'after the mandate, the true path is revealed — the reveal is the lesson',
  '/src/features/records/achievements.ts': 'judged on the finished mandate, after the end',
  '/src/features/result/theStandard.ts': 'replays history internally; shows outcomes, not live readings',
  '/src/features/game/doctrineScoreboard.ts': 'settles the advisers by counterfactual replay on the true loss',
  '/src/features/meeting/counterfactualLine.ts': 'reads the doing-nothing arm, a replay and not the live economy: its rate, anchor and core, beside the recap that already prints its core (QUESTIONS #66)',
  '/src/features/meeting/MeetingScreen.tsx': 'passes the fiscal block (debt, deficit) to PublicFinancesPanel, and nothing else: fiscal aggregates have no measurement layer in the engine and are published data in life',
}

function code(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
}

describe('no true economy on a meeting screen', () => {
  it('reads state.latent only where allowed, with a reason', () => {
    const offenders = Object.entries(SOURCES)
      .filter(([path]) => !/\.test\.tsx?$/.test(path) && !(path in ALLOWED))
      .filter(([, source]) => /\.latent\b/.test(code(source)))
      .map(([path]) => path)
    expect(offenders).toEqual([])
  })

  it('keeps its allowances honest', () => {
    // An allowance for a file that no longer reads the latent state is a hole
    // waiting for the next one.
    const stale = Object.keys(ALLOWED).filter((path) => !/\.latent\b/.test(code(SOURCES[path] ?? '')))
    expect(stale).toEqual([])
  })
})
