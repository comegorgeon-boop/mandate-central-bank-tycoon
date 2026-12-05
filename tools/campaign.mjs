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

// Build the euro: supervision at Maastricht, admit Greece, the bargain in
// 2008 (a conditional backstop for tighter rules), then sign what stands.
const plan = {
  1999: ['More Banking union'],
  2004: ['More Banking union'],
  2008: ['More Lender of last resort', 'More Fiscal rules'],
  2012: ['More Banking union'],
  2020: ['More Common debt', 'More Unemployment reinsurance'],
}
for (let i = 0; i < 12; i += 1) {
  const table = await page.locator('[data-table]').getAttribute('data-table').catch(() => null)
  if (table === null) break
  for (const name of plan[table] ?? []) await page.getByRole('button', { name }).click()
  if (await page.locator('[data-admission]').isVisible()) await page.getByRole('button', { name: 'Admit' }).click()
  await page.click('[data-sign]')
}
const final = await page.textContent('[data-final-recap] h3')
const peak = await page.textContent('[data-final-peak]')
console.log(`Construction: ${final} Worst slump ${peak}.`)
await page.screenshot({ path: 'captures/construction.png', fullPage: true })

await page.click('[data-play-chapter="sovereign"]')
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
