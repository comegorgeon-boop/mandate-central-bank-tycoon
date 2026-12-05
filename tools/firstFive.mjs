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
import { mkdir, writeFile } from 'node:fs/promises'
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
 * The euro campaign, screen by screen as docs/STORYBOARD-EURO.md draws it:
 * from the difficulty to the first crisis choice, one capture per screen, a
 * newcomer following the adviser (easy) or history's mark. Each capture also
 * records the storyboard's checks: the year at the top, and how many primary
 * buttons there are (exactly one, or none while the years run).
 */
async function storyShot(name) {
  await shot(name)
  const last = shots[shots.length - 1]
  last.year = (await page.locator('[data-story-year]').first().textContent({ timeout: 500 }).catch(() => null)) ?? null
  last.line = (await page.locator('[data-story-line]').first().textContent({ timeout: 500 }).catch(() => null)) ?? null
  last.primaries = await page.locator('[data-primary]:visible').count()
  last.primary = (await page.locator('[data-primary]').first().textContent({ timeout: 500 }).catch(() => null)) ?? null
  last.phase = await page.locator('[data-story-phase]').first().getAttribute('data-story-phase', { timeout: 500 }).catch(() => null)
}

async function phase() {
  return page.locator('[data-story-phase]').first().getAttribute('data-story-phase')
}

async function waitPhase(wanted, timeout = 30_000) {
  await page.waitForSelector(`[data-story-phase="${wanted}"]`, { timeout })
  await page.waitForTimeout(300)
}

async function choose() {
  const advised = page.locator('[data-option]:has([data-advised])')
  const target = (await advised.count()) > 0 ? advised : page.locator('[data-option]:has([data-history-mark])')
  await target.first().click()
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
  for (let n = 1; n <= 4; n += 1) {
    await waitPhase('choice')
    await storyShot(`${n + 1}-maastricht-choice-${n}`)
    await choose()
    await page.locator('[data-primary]').click()
  }
  await waitPhase('treaty')
  await storyShot('6-treaty')
  await page.locator('[data-primary]').click()
  await waitPhase('run')
  await page.waitForTimeout(900)
  await storyShot('7-years-run')
  await waitPhase('choice')
  await storyShot('8-stop-2001-greece')
  await choose()
  await page.locator('[data-primary]').click()
  await waitPhase('run')
  await page.waitForTimeout(3500)
  await storyShot('7-years-run-2001')
  await waitPhase('recap')
  await storyShot('9-recap')
  await page.locator('[data-primary]').click()
  await waitPhase('shock')
  await storyShot('8-stop-2010-shock')
  await page.locator('[data-primary]').click()
  await waitPhase('choice')
  await storyShot('8-stop-2010-choice')
  if (DECISIONS > 3) {
    // The rest of the story, to the grand recap.
    for (let guard = 0; guard < 40 && (await phase()) !== 'final'; guard += 1) {
      const now = await phase()
      if (now === 'choice') {
        await choose()
        await page.locator('[data-primary]').click()
      } else if (now === 'run') {
        await page.locator('[data-skip]').click()
      } else {
        if (now === 'recap' || now === 'shock') await storyShot(`${now}-${((await page.locator('[data-story-year]').first().textContent()) ?? '').replace(/[^0-9]+/g, '-')}`)
        await page.locator('[data-primary]').click()
      }
      await page.waitForTimeout(250)
    }
    await storyShot('final')
  }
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
