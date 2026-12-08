/**
 * The first five minutes — every screen a brand-new player sees, in order,
 * from arriving on the site to the outcome of their third decision.
 *
 *     node tools/firstFive.mjs                 # phone, fed, default path
 *     MANDATE_INSTITUTION=ecb node tools/firstFive.mjs
 *
 * A clean profile (nothing in storage), the phone viewport, and the path a
 * newcomer takes: the big button on each screen. Each capture lands in
 * `captures/first-five/<institution>/NN-name.png` with its visible text in a
 * sibling `.txt`, and `index.json` lists them in order. `tools/firstFivePage.mjs`
 * turns that into the one page to look at.
 */
import { mkdir, readdir, unlink, writeFile } from 'node:fs/promises'
import { BASE_URL, VIEWPORTS, answerThePress, clearBulletin, open, quiet } from './drive.mjs'

const institution = process.env.MANDATE_INSTITUTION ?? 'fed'
const OUT = `captures/first-five/${institution}`
const DECISIONS = Number(process.env.FIRST_FIVE_DECISIONS ?? 3)

const { browser, page, consoleMessages } = await open({
  viewport: VIEWPORTS.phone,
  settleAnimations: true,
})
// A newcomer: nothing played, nothing set. `open` writes settings; undo it.
await page.addInitScript(() => {
  try {
    if (!sessionStorage.getItem('first-five-cleared')) {
      localStorage.clear()
      sessionStorage.setItem('first-five-cleared', '1')
    }
  } catch {
    /* private window: already clean */
  }
})

await mkdir(OUT, { recursive: true })
// A shorter walk than the last one would leave the old, higher-numbered
// captures behind and they read as current (REPRISE, 2026-12-06).
for (const name of await readdir(OUT)) {
  if (/^\d\d-.*\.(png|txt)$/.test(name)) await unlink(`${OUT}/${name}`)
}
const shots = []
async function shot(name, note = '') {
  await quiet(page).catch(() => {})
  const n = String(shots.length + 1).padStart(2, '0')
  const file = `${n}-${name}`
  await page.screenshot({ path: `${OUT}/${file}.png`, fullPage: true })
  const text = await page.evaluate(() => document.body.innerText)
  await writeFile(`${OUT}/${file}.txt`, text)
  const words = (text.match(/[A-Za-z][A-Za-z'’-]*/g) ?? []).length
  const figures = (text.match(/\d+(?:[.,]\d+)?/g) ?? []).length
  // The two questions the five-minute page asks of every screen: is there a
  // thing to do (a primary button), and is it said what to do now (an order,
  // or the one-line reason a new element has arrived)?
  const order = (await page.locator('[data-order]').first().textContent({ timeout: 500 }).catch(() => null)) ?? null
  const because = (await page.locator('[data-because]').first().textContent({ timeout: 500 }).catch(() => null)) ?? null
  const action = (await page.locator('button:visible').first().textContent({ timeout: 500 }).catch(() => null)) ?? null
  shots.push({ file, name, note, url: page.url(), words, figures, order, because, action })
  console.log(`${file}  words=${words} figures=${figures}`)
}

async function clickIfVisible(locator) {
  if (await locator.first().isVisible().catch(() => false)) {
    await locator.first().click()
    return true
  }
  return false
}

/**
 * Build Europe, screen by screen (docs/CAMPAGNE-EUROPE.md, part 3): from the
 * difficulty to the first era recap — every screen of the first stops, the
 * years running, the recap — a newcomer following the adviser (easy) or
 * history's mark. Each capture also records the four rules' checks: the year
 * at the top, one sentence, and how many primary buttons (one, or none while
 * the years run). With FIRST_FIVE_DECISIONS above 3, the walk goes on to the
 * grand recap.
 */
async function storyShot(name) {
  await shot(name)
  const last = shots[shots.length - 1]
  last.year = (await page.locator('[data-story-year]').first().textContent({ timeout: 500 }).catch(() => null)) ?? null
  last.line = (await page.locator('[data-story-line]').first().textContent({ timeout: 500 }).catch(() => null)) ?? null
  // The phase and its buttons read in one go: the years may end meanwhile.
  const now = await page.evaluate(() => {
    const buttons = [...document.querySelectorAll('[data-primary]')].filter((b) => b.offsetParent !== null)
    return {
      phase: document.querySelector('[data-story-phase]')?.getAttribute('data-story-phase') ?? null,
      year: document.querySelector('[data-story-year]')?.textContent ?? null,
      primaries: buttons.length,
      primary: buttons[0]?.textContent ?? null,
    }
  })
  Object.assign(last, now)
}

async function phase() {
  return page.locator('[data-story-phase]').first().getAttribute('data-story-phase')
}

async function waitPhase(wanted, timeout = 30_000) {
  await page.waitForSelector(`[data-story-phase="${wanted}"]`, { timeout })
  await page.waitForTimeout(300)
}

/** Ticks the adviser's cards, or history's first, or nothing. */
async function chooseCards() {
  const advised = page.locator('[data-option]:has([data-advised])')
  const count = await advised.count()
  if (count > 0) {
    for (let i = 0; i < count; i += 1) await advised.nth(i).click()
    return
  }
  const history = page.locator('[data-option]:not([disabled]):has([data-history-mark])')
  await ((await history.count()) > 0 ? history : page.locator('[data-option="nothing"]')).first().click()
}

async function yearOnScreen() {
  return ((await page.locator('[data-story-year]').first().textContent({ timeout: 500 }).catch(() => '')) ?? '').replace(/[^0-9]+/g, '-')
}

async function campaignWalk() {
  await page.goto(`${BASE_URL}/`, { waitUntil: 'load' })
  await shot('home')
  await page.locator('[data-campaign-link]').first().click()
  await waitPhase('difficulty')
  await storyShot('0-difficulty')
  await page.locator('[data-primary]').click()
  await waitPhase('arrival')
  await storyShot('1-arrival')
  await page.locator('[data-primary]').click()
  let recaps = 0
  for (let guard = 0; guard < 120 && (await phase()) !== 'final'; guard += 1) {
    await page.waitForTimeout(250)
    const now = await phase()
    const year = await yearOnScreen()
    const capture = DECISIONS > 3 ? now === 'recap' || now === 'moment' : true
    if (now === 'run') {
      if (capture) await storyShot(`years-${await yearOnScreen()}`)
      // A short stretch of years may have ended on its own meanwhile.
      if ((await phase()) === 'run') await page.locator('[data-skip]').click({ timeout: 2_000 }).catch(() => {})
      continue
    }
    if (capture) await storyShot(`${now}-${year}`)
    if (now === 'cards') await chooseCards()
    if (now === 'vote') {
      const remedy = page.locator('[data-remedy="optOut"], [data-remedy="revote"]')
      if ((await remedy.count()) > 0) await remedy.last().click()
      // No opt-out and no second vote on offer (QUESTIONS #59): give up.
      else if ((await page.locator('[data-remedy="abandon"]').count()) > 0) await page.locator('[data-remedy="abandon"]').click()
    }
    if (now === 'recap') {
      recaps += 1
      if (DECISIONS <= 3) return
    }
    await page.locator('[data-primary]').click()
  }
  await storyShot('final')
  console.log(`recaps: ${recaps}`)
}

try {
  if (institution === 'campaign') {
    await campaignWalk()
  } else {
  await page.goto(`${BASE_URL}/`, { waitUntil: 'load' })
  await shot('arrival')
  await page.locator('[data-start]').click()
  await page.waitForSelector('text=Set up your mandate')
  await shot('setup')

  // The newcomer's path through setup: whatever is offered first, then the
  // institution asked for, then start. Selected by hooks, not labels.
  await clickIfVisible(page.locator('[data-scenario="fictional"]'))
  await clickIfVisible(page.locator(`[data-institution="${institution}"]`))
  // MANDATE_DIFFICULTY=medium walks the press conference and the dated
  // objective, which easy never shows. A newcomer's default stays easy.
  await clickIfVisible(page.locator(`[data-difficulty="${process.env.MANDATE_DIFFICULTY ?? 'easy'}"]`))
  await shot('setup-chosen')
  await page.getByRole('button', { name: 'Start the mandate' }).click()
  await page.waitForSelector('button:has-text("Enter the first meeting")')
  await shot('briefing')
  await page.getByRole('button', { name: 'Enter the first meeting' }).click()

  let decisions = 0
  for (let guard = 0; guard < 60 && decisions <= DECISIONS; guard += 1) {
    await page.waitForTimeout(200)
    if (page.url().includes('/play/result/')) {
      await shot('result')
      break
    }
    const bulletin = page.locator('[data-bulletin-dismiss]')
    if (await bulletin.isVisible().catch(() => false)) {
      await shot('bulletin')
      await bulletin.click()
      continue
    }
    const interval = page.locator('button:has-text("Open the meeting"), button:has-text("Skip to the meeting")')
    if (await interval.first().isVisible().catch(() => false)) {
      await page
        .locator('button:has-text("Open the meeting")')
        .waitFor({ state: 'visible', timeout: 8000 })
        .catch(() => {})
      await shot('between-meetings')
      await interval.first().click()
      continue
    }
    const reaction = page.locator('button:has-text("Continue to the next meeting")')
    if (await reaction.isVisible().catch(() => false)) {
      await shot('reaction')
      await reaction.click()
      continue
    }
    const confirm = page.locator('[data-confirm]')
    if (await confirm.isVisible().catch(() => false)) {
      if (decisions === DECISIONS) break
      await clearBulletin(page)
      await shot(`meeting-${decisions + 1}`)
      // A newcomer moves the dial once, in the direction the order names, on
      // the first decision, and confirms. Otherwise: confirm.
      if (decisions === 0) {
        const slider = page.locator('[data-tempo="quick"] input[type="range"]').first()
        if (await slider.isVisible().catch(() => false)) {
          const step = Number((await slider.getAttribute('step')) ?? 25)
          const current = Number(await slider.inputValue())
          // Clamped: on easy the dial now starts on the tutor's move, which can
          // already be the end of the range.
          const max = Number((await slider.getAttribute('max')) ?? 200)
          await slider.fill(String(Math.min(max, current + 2 * step)))
          await shot('meeting-1-dial-moved')
        }
      }
      await confirm.click()
      if (await page.locator('[data-press]').isVisible().catch(() => false)) {
        await shot(`meeting-${decisions + 1}-press`)
        await answerThePress(page)
      }
      decisions += 1
      continue
    }
    const review = page.getByRole('button', { name: 'Review policy package' })
    if (await review.isVisible().catch(() => false)) {
      await shot(`meeting-${decisions + 1}-full`)
      await review.click()
      await page.getByRole('button', { name: 'Confirm and advance' }).click()
      decisions += 1
      continue
    }
    const goDesk = page.getByRole('button', { name: 'Go to the Policy Desk' })
    if (await goDesk.isVisible().catch(() => false)) {
      await shot(`meeting-${decisions + 1}-landing`)
      await goDesk.click()
      continue
    }
    if (guard % 10 === 9) {
      const buttons = await page.locator('button:visible').allInnerTexts()
      console.log('unmatched; buttons:', buttons.slice(0, 30).join(' | '))
    }
  }
  }
} finally {
  await writeFile(
    `${OUT}/index.json`,
    JSON.stringify({ institution, base: BASE_URL, shots, console: consoleMessages }, null, 2),
  )
  await browser.close()
}
if (consoleMessages.length) {
  console.log('console:', consoleMessages.join('\n'))
  process.exitCode = 1
}
