/**
 * Plays the euro-area campaign in a real browser: convene the treaty table,
 * get a bargain through the Council, play the 2010 chapter to its end on the
 * adopted architecture, and come back to the campaign with the chapter
 * recorded. Fails on any console error.
 *
 * Run with: node tools/campaign.mjs   (MANDATE_URL to aim at a deployed site)
 */
import { BASE_URL, VIEWPORTS, decideAndAdvance, enterFirstMeeting, isResult, open } from './drive.mjs'

const { browser, page } = await open({ viewport: VIEWPORTS.phone, playTheInterval: false })
const errors = []
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text())
})
page.on('pageerror', (error) => errors.push(String(error)))

await page.goto(`${BASE_URL}/campaign`)
await page.click('[data-convene="sovereign"]')
await page.click('button[aria-label="More Lender of last resort"]')
await page.click('button[aria-label="More Fiscal rules"]')
await page.click('[data-propose]')
const verdict = await page.textContent('[role="status"]')
console.log('Council:', verdict)
await page.click('[data-play-chapter]')
await enterFirstMeeting(page)

let meetings = 1
for (; meetings <= 60; meetings += 1) {
  if (await isResult(page)) break
  if ((await decideAndAdvance(page, { move: 0 })) === 'result') break
}

await page.waitForURL(/\/play\/result\//, { timeout: 30_000 })
const strained = await page.textContent('[data-strained]')
console.log(`Chapter played: ${meetings} steps, members under strain: ${strained}`)
await page.click('[data-back-to-campaign]')
const record = await page.textContent('[data-chapter="sovereign"] [data-chapter-record]')
console.log('Campaign remembers:', record)
await page.screenshot({ path: 'captures/campaign.png', fullPage: true })
await browser.close()

if (errors.length > 0) {
  console.error('Console errors:\n' + errors.join('\n'))
  process.exit(1)
}
console.log('Clean: no console error.')
