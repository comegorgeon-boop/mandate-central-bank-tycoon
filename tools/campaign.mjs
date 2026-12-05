/**
 * Plays the euro-area campaign in a real browser: build the euro through
 * every treaty table (a bargain through the Council in 2008), read the final
 * recap, then take the chair for 2010-12 on that architecture, play it to its
 * end, and come back to the campaign with the chapter recorded. Fails on any console error.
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

// Build the euro through the storyboard, following easy's adviser (or
// history's mark where the adviser is silent), to the grand recap.
for (let i = 0; i < 80; i += 1) {
  const phase = await page.locator('[data-story-phase]').getAttribute('data-story-phase')
  if (phase === 'final') break
  if (phase === 'run') {
    await page.click('[data-skip]')
    continue
  }
  if (phase === 'choice') {
    const advised = page.locator('[data-option]:has([data-advised])')
    await ((await advised.count()) > 0 ? advised : page.locator('[data-option]:has([data-history-mark])')).first().click()
  }
  await page.click('[data-primary]')
}
const final = await page.textContent('[data-final-verdict]')
console.log(`Construction: ${final}`)
await page.screenshot({ path: 'captures/construction.png', fullPage: true })

await page.click('[data-primary]') // Take the ECB chair — 2010–2012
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
console.log('Back on the campaign:', await page.locator('[data-story-phase]').getAttribute('data-story-phase'))
await page.screenshot({ path: 'captures/campaign.png', fullPage: true })
await browser.close()

if (errors.length > 0) {
  console.error('Console errors:\n' + errors.join('\n'))
  process.exit(1)
}
console.log('Clean: no console error.')
