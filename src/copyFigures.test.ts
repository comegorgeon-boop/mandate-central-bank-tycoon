// @vitest-environment node
import { describe, expect, it } from 'vitest'

/**
 * **No figure about the game's own mechanics may be typed into copy.**
 *
 * The rule (BRIEF: "aucun chiffre écrit à la main quand le moteur peut le
 * donner") had been broken in the first lesson the game gives: the guide said
 * the rate takes "about a year … six meetings" while the lag kernel peaks at
 * 1.5 meetings at easy, 3.5 at medium and 7 at hard. Beside it, "Your term is
 * eight years" and "Moves in 25 bp steps" — true today, and each one a second
 * copy of a constant that would go on saying the old value after a retune.
 *
 * This scans every string literal in the screen-facing code for a figure —
 * digits *or* number words — followed by a unit of the game's own clock or
 * dial (meetings, years, months, quarters, bp, basis points), and fails on
 * any not listed below with its reason. Comments are skipped; a template
 * literal's `${…}` is a derived value and is skipped too.
 *
 * Illustrations are allowed when they are plainly illustrations ("a builder
 * borrowing at 4 %"), which is why `%` alone is not in the unit list: a
 * percentage in an example is not a claim about the engine.
 */

/**
 * The screen-facing sources, read as text. `import.meta.glob` rather than
 * `node:fs` because the app's tsconfig carries no node types, and a glob is
 * also a list nobody can forget to update.
 */
const SOURCES = import.meta.glob(
  [
    '/src/features/**/*.{ts,tsx}',
    '/src/pages/**/*.{ts,tsx}',
    '/src/components/**/*.{ts,tsx}',
    '/src/simulation/explain/**/*.ts',
    '/src/simulation/press/**/*.ts',
    '/src/simulation/politics/**/*.ts',
  ],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>

const NUMBER = String.raw`(?:\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|sixteen|twenty|thirty|sixty)`
const UNIT = String.raw`(?:meetings?|years?|months?|quarters?|bp\b|basis points?)`
const FIGURE = new RegExp(String.raw`\b${NUMBER} ${UNIT}`, "i")

/**
 * Allowed, each with its reason. Keyed by `file: text fragment`.
 * An entry nobody can justify is the defect this test exists for.
 */
const ALLOWED: Readonly<Record<string, string>> = {
  'meetingLine.ts: three quarters': 'the size of the move being read out (75 bp), not a constant',
  'StanceStrip.tsx: 0 bp': 'a zero: the neutral mark of the strip',
  'AboutPage.tsx: one meeting': '"played one meeting at a time" — a description of turns',
  'indicators.ts: three months': 'an illustration in a tooltip, plainly marked as an example',
  'indicators.ts: 200 basis points': 'an illustration in a tooltip, plainly marked as an example',
  'filler.ts: two quarters': 'fictional press filler',
  'pressPage.ts: five years': 'the name of the horizon the long expectation is measured over',
  'EuroStory.tsx: thirty years': 'a historical fact (Maastricht to today), the storyboard’s own words, not a figure of the game',
  'ProloguePage.tsx: ten years': 'a historical fact about the 1970 plan (one currency within a decade), not a figure of the game',
}

/** String literals outside comments, with `${…}` blanked out. */
function literals(source: string): string[] {
  const out: string[] = []
  let i = 0
  while (i < source.length) {
    const c = source[i]
    const next = source[i + 1]
    if (c === '/' && next === '/') {
      i = source.indexOf('\n', i)
      if (i < 0) break
      continue
    }
    if (c === '/' && next === '*') {
      i = source.indexOf('*/', i + 2)
      if (i < 0) break
      i += 2
      continue
    }
    if (c === "'" || c === '"' || c === '`') {
      let j = i + 1
      let text = ''
      let depth = 0
      while (j < source.length) {
        const d = source[j]
        if (d === '\\') {
          j += 2
          continue
        }
        if (c === '`' && d === '$' && source[j + 1] === '{') {
          depth += 1
          j += 2
          text += ' ∎ '
          continue
        }
        if (depth > 0) {
          if (d === '{') depth += 1
          if (d === '}') depth -= 1
          j += 1
          continue
        }
        if (d === c || (c !== '`' && d === '\n')) break
        text += d
        j += 1
      }
      out.push(text)
      i = j + 1
      continue
    }
    i += 1
  }
  return out
}

/** JSX text between tags, which is copy too. */
function jsxText(source: string): string[] {
  const stripped = source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/^\s*\/\/.*$/gm, '')
  return [...stripped.matchAll(/>([^<>{}]*[A-Za-z][^<>{}]*)</g)].map((m) => m[1])
}

describe('no hand-written figure about the game in its copy', () => {
  it('finds none outside the allowed list', () => {
    const found: string[] = []
    expect(Object.keys(SOURCES).length, 'the glob found no sources').toBeGreaterThan(100)
    for (const [file, source] of Object.entries(SOURCES)) {
      if (/\.test\.tsx?$/.test(file)) continue
      {
        const texts = [...literals(source), ...(file.endsWith('.tsx') ? jsxText(source) : [])]
        for (const text of texts) {
          const match = text.match(FIGURE)
          if (!match) continue
          const key = `${file}: ${match[0]}`
          if (Object.keys(ALLOWED).some((allowed) => key.includes(allowed))) continue
          found.push(`${key}   ← "${text.trim().slice(0, 90)}"`)
        }
      }
    }
    expect(
      found,
      'A figure about the game’s clock or dial is typed into copy. Derive it ' +
        '(lagInMeetings, TENURE, the instrument range, MEETINGS_PER_YEAR…) or, ' +
        'if it is genuinely not the engine’s, add it to ALLOWED with the reason.',
    ).toEqual([])
  })

  it('still sees the defect it was written for', () => {
    // The scanner checks itself, as lintGuards.test.ts does: a guard that
    // silently matches nothing reports exactly what a correct one reports.
    const sample = "text: 'Your rate takes about a year, six meetings from now.' + `in ${n} meetings`"
    const hits = literals(sample).filter((t) => FIGURE.test(t))
    expect(hits).toEqual(['Your rate takes about a year, six meetings from now.'])
    expect(literals('// six meetings\n/* 25 bp */ x').filter((t) => FIGURE.test(t))).toEqual([])
  })
})
