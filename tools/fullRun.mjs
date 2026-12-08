/**
 * Every recap and the final screen of one Build Europe run from 1950, on a
 * phone, following easy's adviser (step 3c's review of the whole run).
 *
 *     MANDATE_URL=http://localhost:4173 node tools/fullRun.mjs
 *
 * Writes captures/full-run/NN-recap.png … NN-final.png and reports console
 * errors.
 */
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'

const base = process.env.MANDATE_URL ?? 'http://localhost:4173'
const seed = process.env.MANDATE_SEED ?? 'walk'
const dir = 'captures/full-run'
await mkdir(dir, { recursive: true })

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 })
const errors = []
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
await page.goto(`${base}/`)
await page.evaluate((s) => {
  localStorage.setItem('mandate.campaign.difficulty', 'easy')
  localStorage.setItem('mandate.campaign.europe.v1', JSON.stringify({ phase: 'arrival', run: { seed: s, decisions: [] }, selected: [], recapped: [] }))
}, seed)
await page.goto(`${base}/campaign`)
await page.click('[data-primary]')
let n = 0
for (let i = 0; i < 400; i += 1) {
  const phase = await page.getAttribute('[data-story-phase]', 'data-story-phase')
  if (phase === 'recap' || phase === 'final') {
    n += 1
    // The final score counts up for under a second: capture what it lands on.
    if (phase === 'final') await page.waitForTimeout(1200)
    await page.screenshot({ path: `${dir}/${String(n).padStart(2, '0')}-${phase}.png`, fullPage: true })
  }
  if (phase === 'final') break
  if (phase === 'cards') {
    const advised = await page.$$('[data-option]:has([data-advised])')
    if (advised.length > 0) for (const card of advised) await card.click()
    else await page.click('[data-option="nothing"]')
    await page.click('[data-primary]')
  } else if (phase === 'vote') {
    // Give up where no opt-out and no second vote is on offer (QUESTIONS #59).
    const remedy = (await page.$('[data-remedy="optOut"]')) ?? (await page.$('[data-remedy="revote"]')) ?? (await page.$('[data-remedy="abandon"]'))
    if (remedy !== null) await remedy.click()
    await page.click('[data-primary]')
  } else if (phase === 'run') await page.click('[data-skip]')
  else await page.click('[data-primary]')
}
console.log(`${n} screens in ${dir}; console errors: ${errors.length}`)
await browser.close()
