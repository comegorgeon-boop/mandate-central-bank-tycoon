/**
 * The browser soak: whole mandates played in a real browser, every screen's
 * rendered text audited, the console listened to.
 *
 *     node tools/soak.mjs            # every bucket, one mandate each
 *     SOAK_SEEDS=3 node tools/soak.mjs
 *
 * `src/soak/` audits what the engine and the pure text builders produce. This
 * audits what React actually *paints* — a template string glued together in a
 * component, a value formatted on the way to the DOM, a panel whose data was
 * missing. Every meeting it reads `document.body.innerText`, opens the room
 * every few meetings so the panels render too, and fails on `undefined`,
 * `NaN`, `Infinity`, `[object`, or any console error or warning.
 */
import {
  BASE_URL,
  decideAndAdvance,
  enterFirstMeeting,
  isResult,
  open,
  startMandate,
  VIEWPORTS,
} from './drive.mjs'

const SCENARIOS = [
  'great_contraction_1929',
  'nixon_burns_1972',
  'volcker_1979',
  'lehman_2008',
  'euro_crisis_2010',
  'transitory_fed_2021',
  'transitory_ecb_2021',
]
const BUCKETS = [
  ...['fed', 'ecb'].flatMap((institution) =>
    ['easy', 'medium', 'hard'].map((difficulty) => ({ institution, difficulty, scenario: null })),
  ),
  ...SCENARIOS.map((scenario) => ({ scenario })),
]
const SEEDS = Number(process.env.SOAK_SEEDS ?? 1)
const POISON = /\bundefined\b|\bNaN\b|\bInfinity\b|\[object /
const MOVES = [50, 25, 0, -25, 0, 75, -50, 0, 25, 0, -25, 100, 0, -75]

const failures = []
let screens = 0

async function audit(page, where) {
  screens += 1
  const text = await page.evaluate(() => document.body.innerText)
  const lines = text.split('\n').filter((line) => POISON.test(line))
  for (const line of lines) failures.push(`${where}: ${line.trim().slice(0, 160)}`)
}

for (const bucket of BUCKETS) {
  for (let index = 0; index < SEEDS; index += 1) {
    const name = bucket.scenario ?? `${bucket.institution}/${bucket.difficulty}`
    const seed = `BSOAK-${index}`
    const { browser, page, consoleMessages } = await open({ viewport: VIEWPORTS.desktop })
    const where = (m) => `${name} ${seed} m${m}`
    let meeting = 1
    try {
      await startMandate(page, { seed, ...bucket })
      await audit(page, `${name} briefing`)
      await enterFirstMeeting(page, async () => audit(page, where(meeting) + ' transient'))
      for (; meeting <= 70; meeting += 1) {
        if (await isResult(page)) break
        await audit(page, where(meeting))
        const result = await decideAndAdvance(page, {
          move: MOVES[meeting % MOVES.length],
          // The full apparatus every fifth meeting, so the panels render too.
          openTheRoom: meeting % 5 === 0,
        })
        if (result === 'result') break
      }
      if (await isResult(page)) await audit(page, `${name} ${seed} result`)
      await page.goto(`${BASE_URL}/records`, { waitUntil: 'load' })
      await audit(page, `${name} records`)
      console.log(`${name.padEnd(24)} ${meeting} meetings`)
    } catch (error) {
      failures.push(`${where(meeting)}: CRASH ${error.message.split('\n')[0]}`)
    } finally {
      for (const message of consoleMessages) failures.push(`${name} ${seed} console: ${message}`)
      await browser.close()
    }
  }
}

console.log(`\n${screens} screens audited`)
if (failures.length) {
  console.log(`${failures.length} failures:`)
  for (const failure of failures.slice(0, 60)) console.log(`  ${failure}`)
  process.exitCode = 1
} else {
  console.log('Clean: nothing broken reached a screen, and the console stayed quiet.')
}
