/**
 * The contrast audit.
 *
 * Walks every rendered text node on every screen of a real mandate, in both
 * visual directions, resolves the background actually *painted* behind each one
 * (not the nearest ancestor's declared background, which is usually
 * transparent), and fails anything under WCAG AA.
 *
 * ## Read this before trusting an ALL CLEAR
 *
 * This tool has reported ALL CLEAR over a broken interface three times, and
 * the cause was the same every time: **a screen it never visited cannot have
 * failed.**
 *
 *  1. It clicked past the between-meetings panels before measuring, while the
 *     transition screen sat at 1.04:1.
 *  2. It only ever played easy, so the standing-settings panel, the instrument
 *     disclosures and the realised-effect readout went unmeasured.
 *  3. `locator.count()` does not wait. Read on the same tick as a React
 *     re-render it returns 0, the walk concluded the mandate had ended, and it
 *     stopped on its first iteration — reporting clean over six unvisited
 *     screens.
 *
 * Which is why **the itinerary is part of the output**. A pass is only a pass
 * if the list at the bottom is long and contains the screens you expected. The
 * navigation itself now lives in `drive.mjs`, which waits for selectors and
 * never infers a screen's absence from a count.
 *
 * Run with: node tools/contrast.mjs
 */

import { readFileSync } from 'node:fs'
import { DIRECTIONS, PANELS, decideAndAdvance, enterFirstMeeting, isResult, open, openPanel, quiet, settleMeeting, startMandate } from './drive.mjs'

/**
 * The fewest states a complete walk can produce.
 *
 * Set from a measured complete run less a margin for a mandate that happens to
 * end early on one of its seeds. Its only job is to make the difference
 * between "nothing failed" and "nothing was looked at" into an error rather
 * than a number nobody reads.
 *
 * **Raised from 640 when the walk learned to click sub-tabs.** A complete run
 * is now 788 states, up from 664, because `openPanel` lands the desk on "The
 * case" and the other two faces — including "The toolkit", which is every
 * instrument stepper in the game — had never been visited. A floor left at the
 * old itinerary's height is a floor that cannot notice the new screens going
 * missing again, which is this guard's entire purpose: it exists because three
 * separate navigation changes silently cut the walk short and the output was
 * an ALL CLEAR over screens that were never rendered. Leaving it at 640 would
 * have made it the fourth.
 */
const MINIMUM_STATES = 760

/**
 * Measure every text node in the page.
 *
 * Runs in the browser because it needs `getComputedStyle` and the paint order.
 * Resolving the real background means walking *up* from the text node until an
 * ancestor declares a non-transparent background — which is what the browser
 * itself does — and compositing any partially transparent layers on the way.
 */
const MEASURE = () => {
  function parseColor(value) {
    const match = /^rgba?\(([^)]+)\)$/.exec(value)
    if (!match) return null
    const parts = match[1].split(',').map((p) => Number.parseFloat(p.trim()))
    const [r, g, b] = parts
    const a = parts.length > 3 ? parts[3] : 1
    return { r, g, b, a }
  }

  function over(top, bottom) {
    const a = top.a
    return {
      r: top.r * a + bottom.r * (1 - a),
      g: top.g * a + bottom.g * (1 - a),
      b: top.b * a + bottom.b * (1 - a),
      a: 1,
    }
  }

  function luminance({ r, g, b }) {
    const channel = (value) => {
      const c = value / 255
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    }
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
  }

  function ratio(fg, bg) {
    const a = luminance(fg)
    const b = luminance(bg)
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
  }

  /** The colour actually painted behind this element. */
  function backgroundBehind(element) {
    let stack = []
    let node = element
    while (node && node !== document.documentElement.parentNode) {
      const style = styleOf(node)
      const colour = parseColor(style.backgroundColor)
      if (colour && colour.a > 0) {
        stack.push(colour)
        if (colour.a >= 0.999) break
      }
      node = node.parentElement
    }
    // Nothing opaque anywhere up the tree: the canvas is white by default.
    let result = { r: 255, g: 255, b: 255, a: 1 }
    for (let i = stack.length - 1; i >= 0; i -= 1) result = over(stack[i], result)
    return result
  }

  const findings = []
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  const seen = new Set()

  /**
   * `getComputedStyle` is not free and this walk calls it for every ancestor
   * of every text node, twice over: once up the tree for opacity and once up
   * the tree for the painted background. On a page with every disclosure open
   * that is tens of thousands of calls and it took the audit from about a
   * second a state to six. Memoised per element for the duration of one
   * measurement, which is correct because nothing is mutated in between.
   */
  const styleCache = new Map()
  const styleOf = (element) => {
    let style = styleCache.get(element)
    if (style === undefined) {
      style = getComputedStyle(element)
      styleCache.set(element, style)
    }
    return style
  }

  while (walker.nextNode()) {
    const node = walker.currentNode
    const text = (node.textContent ?? '').trim()
    if (text.length === 0) continue

    const element = node.parentElement
    if (!element || seen.has(element)) continue
    seen.add(element)

    const style = styleOf(element)
    if (style.visibility === 'hidden' || style.display === 'none') continue

    // Element opacity, accumulated up the tree. A `.opacity-60` wrapper or a
    // panel caught part-way through its entrance animation paints its text at
    // a fraction of the declared colour, and reading `style.color` alone
    // measures a colour nobody is looking at. Animations are settled before
    // this runs — see `quiet` in drive.mjs — so what is left here is
    // deliberate transparency, which is exactly what should be measured.
    let stackOpacity = 1
    for (let node = element; node; node = node.parentElement) {
      const value = Number.parseFloat(styleOf(node).opacity)
      if (Number.isFinite(value)) stackOpacity *= value
      // An opaque ancestor's opacity cannot be undone further up, and once the
      // product is zero nothing above changes it.
      if (stackOpacity === 0) break
    }
    if (stackOpacity <= 0.01) continue

    const rect = element.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) continue

    // Screen-reader-only text is not painted and has no contrast to fail.
    if (rect.width <= 1 && rect.height <= 1) continue
    if (style.clip === 'rect(0px, 0px, 0px, 0px)') continue

    const fg = parseColor(style.color)
    if (!fg) continue
    const bg = backgroundBehind(element)
    const effective = { ...fg, a: fg.a * stackOpacity }
    const composited = effective.a >= 0.999 ? effective : over(effective, bg)

    const size = Number.parseFloat(style.fontSize)
    const weight = Number.parseInt(style.fontWeight, 10) || 400
    // WCAG's definition of large: 18pt (24px), or 14pt (18.66px) bold.
    const large = size >= 24 || (size >= 18.66 && weight >= 700)
    const required = large ? 3.0 : 4.5
    const measured = ratio(composited, bg)

    if (measured + 0.005 < required) {
      findings.push({
        text: text.slice(0, 70),
        ratio: Math.round(measured * 100) / 100,
        required,
        fontSize: size,
        fontWeight: weight,
        color: style.color,
        background: `rgb(${Math.round(bg.r)}, ${Math.round(bg.g)}, ${Math.round(bg.b)})`,
        selector:
          element.tagName.toLowerCase() +
          (element.className && typeof element.className === 'string'
            ? `.${element.className.split(/\s+/).slice(0, 3).join('.')}`
            : ''),
      })
    }
  }
  return findings
}

const itinerary = []
const failures = []

async function audit(page, label) {
  // **Open every disclosure first.**
  //
  // Blind spot number four, pre-empted. The density pass moved a great deal of
  // prose behind `<details>` — the reading and the definition under every
  // indicator, the stance decomposition, the instrument brief — and text
  // inside a closed `<details>` is not rendered, so a walk that measured the
  // page as it arrives would have reported clean over several hundred
  // characters it had simply never drawn. Folding text is a legitimate answer
  // to density and it is not an answer to contrast.
  //
  // Opened by setting the property rather than by clicking, because clicking
  // three dozen summaries per state is slow and a summary inside a closed
  // parent is not clickable at all.
  await page.evaluate(() => {
    for (const element of document.querySelectorAll('details')) element.open = true
  })
  // **Then wait until the page has stopped moving.**
  //
  // Blind spot number five, and unlike the four above it this one was not
  // pre-empted — it was found by the audit reporting `1.02:1` on a claret
  // figure against the vault, a pair that is really 7:1. Nothing was wrong
  // with the colour. The element was measured on a frame where its entrance
  // was still at opacity 0.02, and an opacity of 0.02 composites any colour
  // into its background, so the audit faithfully measured the background
  // against itself.
  //
  // One animation frame was enough when the longest thing on screen was a
  // 90 ms fade. A figure now rolls for 420 ms and a chip is thrown on a
  // spring. An audit that measures mid-animation does not merely miss
  // failures — it *invents* them, which is worse, because the fix for an
  // invented failure is a change to a colour that was always correct.
  await quiet(page)
  const findings = await page.evaluate(MEASURE)
  itinerary.push(`${label} (${findings.length === 0 ? 'clean' : `${findings.length} FAIL`})`)
  for (const finding of findings) failures.push({ state: label, ...finding })
  // Printed as it goes rather than only at the end. A tool that walks 250
  // screens in silence is a tool whose hang looks exactly like its success,
  // and this one's whole purpose is to be trusted when it says nothing is
  // wrong.
  process.stderr.write(
    `  ${findings.length === 0 ? ' ok ' : `FAIL`} ${label}${findings.length ? ` ×${findings.length}` : ''}\n`,
  )
}


/**
 * The engine version, read from the source rather than copied.
 *
 * A record's bucket key carries it, so a pre-seeded record written against a
 * stale version lands in a bucket nothing matches — and the comparison this
 * exists to reach silently falls back to "this is your first mandate", which
 * looks exactly like success.
 */
const SIMULATION_VERSION = (
  readFileSync(new URL('../src/simulation/version.ts', import.meta.url), 'utf8')
    .match(/SIMULATION_VERSION = '([^']+)'/) ?? [, 'unknown']
)[1]

/** One full mandate in one direction, measured at every screen it has. */
async function walk({
  direction,
  seed,
  scenario,
  institution,
  difficulty,
  meetings,
  move = 0,
  first = false,
  /**
   * Play to the end of the term, auditing only what is at the end of it.
   *
   * The result screen needs a *finished* mandate to exist, and every other
   * walk here stops after three to five meetings — so for most of this
   * project's life the report was the one screen every player reaches and the
   * audit had never measured. This mode plays the term out without measuring
   * each meeting, which costs a minute and buys the report, its disclosures
   * and the achievements on it.
   */
  toTheEnd = false,
}) {
  const tag = scenario ?? `${institution}/${difficulty}`
  // The play-to-term walk gets a mandate already in its history, so the
  // result screen's comparison against the player's own best is measured
  // rather than only its "this is your first" branch.
  const { browser, page, consoleMessages } = await open({
    direction,
    priorRecord: toTheEnd
      ? {
          finishedAt: '2026-01-01T00:00:00.000Z',
          score: 4200,
          outcome: 'mandate_completed',
          outcomeLabel: 'Mandate completed',
          meetingsServed: 16,
          meetingCount: 16,
          seed: 'AUDIT-PRIOR',
          institution,
          difficulty,
          scenario,
          bucket: scenario ?? `${institution}:${difficulty}:${SIMULATION_VERSION}`,
        }
      : null,
  })

  const base = process.env.MANDATE_URL ?? 'http://localhost:4173'
  await page.goto(`${base}/`)
  await audit(page, `${direction}:${tag}:home`)

  // The standing pages, measured on the first walk of each direction only:
  // they do not depend on the mandate, and auditing them six times a
  // direction would be five-sixths wasted and would pad the itinerary that
  // the floor below is meant to make meaningful.
  if (first) {
    for (const path of ['glossary', 'records', 'about']) {
      await page.goto(`${base}/${path}`)
      await audit(page, `${direction}:page:${path}`)
    }
    // Build Europe: every kind of screen, once, from the difficulty to the
    // grand recap (docs/CAMPAGNE-EUROPE.md, part 3).
    await page.evaluate(() => {
      globalThis.localStorage.removeItem('mandate.campaign.europe.v1')
      globalThis.localStorage.removeItem('mandate.campaign.difficulty')
    })
    await page.goto(`${base}/campaign`)
    const storyPhase = () => page.locator('[data-story-phase]').first().getAttribute('data-story-phase')
    const seen = new Set()
    for (let i = 0; i < 160; i += 1) {
      const now = await storyPhase()
      if (now === 'cards') {
        const advised = page.locator('[data-option]:has([data-advised])')
        const count = await advised.count()
        if (count > 0) for (let k = 0; k < count; k += 1) await advised.nth(k).click()
        // A card a refusal holds back is not pressable (QUESTIONS #59).
        else await page.locator('[data-option]:not([disabled])').first().click()
      }
      if (!seen.has(now)) {
        seen.add(now)
        await audit(page, `${direction}:page:campaign:${now}`)
      }
      // The parts a phase shows only on some stops (QUESTIONS #61): a crisis fork, a consequence
      // named on the effect screen, on the years' deck, on a crisis moment. Each audited once.
      for (const [part, selector] of [['fork', '[data-fork]'], ['immediate', '[data-immediate] [data-tied]'], ['tied-back', '[data-tied-back]'], ['moment-tie', '[data-moment-tie]']]) {
        const key = `${now}:${part}`
        if (seen.has(key) || (await page.locator(selector).count()) === 0) continue
        seen.add(key)
        await audit(page, `${direction}:page:campaign:${key}`)
      }
      if (now === 'final') break
      if (now === 'run') await page.locator('[data-skip]').click()
      else {
        if (now === 'vote') {
          const remedy = page.locator('[data-remedy="optOut"], [data-remedy="revote"]')
          if ((await remedy.count()) > 0) await remedy.last().click()
          // No opt-out and no second vote on offer (QUESTIONS #59): give up.
          else if ((await page.locator('[data-remedy="abandon"]').count()) > 0) await page.locator('[data-remedy="abandon"]').click()
        }
        await page.locator('[data-primary]').click()
      }
      await page.waitForTimeout(150)
    }
    await page.evaluate(() => globalThis.localStorage.removeItem('mandate.campaign.europe.v1'))
    // The prologue: a band under pressure, then its recap with the trilemma.
    await page.goto(`${base}/campaign/prologue/ems`)
    await audit(page, `${direction}:page:prologue:period`)
    await page.locator('[data-band-follow]').click()
    for (let i = 0; i < 12 && (await page.locator('[data-band-follow]').count()) > 0; i += 1) {
      await page.locator('[data-band-follow]').click()
    }
    await audit(page, `${direction}:page:prologue:recap`)
    // The sandbox, with the future chapter under it.
    await page.goto(`${base}/campaign/sandbox`)
    await page.getByRole('button', { name: 'More Lender of last resort' }).click()
    await audit(page, `${direction}:page:sandbox`)
    await page.evaluate(() => globalThis.localStorage.removeItem('mandate.campaign.difficulty'))
    await page.goto(`${base}/`)
  }

  await startMandate(page, { seed, scenario, institution, difficulty, fullDesk: true })
  await audit(page, `${direction}:${tag}:setup`)
  await audit(page, `${direction}:${tag}:briefing`)

  // With the hook, so the first-meeting explanation is measured. It exists
  // only on a fresh profile at this one moment, and every walk here runs on a
  // fresh profile — so it is in front of the player on the most common path
  // through the game and was, until this line, never audited at all.
  await enterFirstMeeting(page, async (kind) => {
    await audit(page, `${direction}:${tag}:${kind}`)
  })

  for (let meeting = 1; meeting <= meetings; meeting += 1) {
    if (await isResult(page)) break

    if (toTheEnd) {
      // Straight through. The desk is measured by every other walk; what is
      // not measured anywhere else is what comes after the last meeting.
      await openPanel(page, 'desk')
      await page.getByRole('button', { name: 'Review policy package' }).click()
      await page.waitForSelector('text=Confirm the policy package')
      await page.getByRole('button', { name: 'Confirm and advance' }).click()
      if ((await settleMeeting(page)) === 'result') break
      continue
    }

    // The quick surface, before anything opens the room. It is now most of
    // the meetings a player sees, and until this line the audit had never
    // measured one: every walk went straight for the tabs, which open the
    // full apparatus and discard the screen the game actually shows.
    const quick = page.locator('[data-tempo="quick"]')
    if (await quick.isVisible().catch(() => false)) {
      await audit(page, `${direction}:${tag}:m${meeting}:quick`)

      // The wager, offered and taken, and the stake that appears once the
      // dial leaves the priced path. Three states that exist only here.
      const tight = page.locator('[data-call-band="tight"]')
      if (await tight.isVisible().catch(() => false)) {
        await tight.click()
        await audit(page, `${direction}:${tag}:m${meeting}:quick:call`)
      }
      const slider = page.locator('[data-tempo="quick"] input[type="range"]').first()
      if (await slider.isVisible().catch(() => false)) {
        const step = Number((await slider.getAttribute('step')) ?? 25)
        const max = Number((await slider.getAttribute('max')) ?? 150)
        await slider.fill(String(Math.round(max / step) * step))
        await audit(page, `${direction}:${tag}:m${meeting}:quick:stake`)
        // The press conference: a move this far from the priced path asks
        // its question on medium and hard. Audited, then closed unanswered by
        // returning the dial — a changed decision closes the card.
        // Medium and hard only (easy has no press conference, and a confirm
        // there would submit the meeting). If no question comes, the meeting
        // was submitted: settle it and go on to the next.
        if (/\/(medium|hard)/.test(tag)) {
          await page.locator('[data-confirm]').click()
          if (await page.locator('[data-press]').isVisible().catch(() => false)) {
            await audit(page, `${direction}:${tag}:m${meeting}:quick:press`)
          } else {
            if ((await settleMeeting(page)) === 'result') break
            continue
          }
        }
        await slider.fill('0')
      }
    }

    for (const panel of PANELS) {
      if (await openPanel(page, panel)) {
        await audit(page, `${direction}:${tag}:m${meeting}:tab:${panel}`)

        /*
         * **The desk has sub-tabs, and two of its three faces had never been
         * measured.** Blind spot number four, and the same one every time: a
         * screen this tool never visited cannot have failed. `openPanel` lands
         * the desk on "The case", so "The words" and "The toolkit" — which is
         * every instrument stepper in the game, the corridor, the facilities,
         * the whole balance sheet — were unaudited in both directions for as
         * long as they have existed.
         *
         * Found while checking that an instrument opened at a new difficulty
         * reached the screen at all: a separate tool reported it ABSENT at
         * every difficulty, including the one where it had always been
         * available, because that tool made this exact mistake first.
         */
        const subTabs = page.locator(`#panel-${panel} [role="tab"]`)
        const subCount = await subTabs.count()
        for (let index = 0; index < subCount; index += 1) {
          const tab = subTabs.nth(index)
          /*
           * The face the panel opened on is re-measured here, so `tab:desk`
           * and `tab:desk:the-case` are the same screen audited twice. That is
           * redundant and it is deliberate for now: skipping the selected tab
           * changes the state count, and **760 and the 788 in REPRISE were
           * measured with the duplicate in place.** Removing it without
           * re-running the forty-minute walk would put an unmeasured number
           * in the floor, which is the defect this pass already corrected once
           * (848 written where 788 was measured). Skip it when the audit is
           * next run end to end, and move `MINIMUM_STATES` with it.
           */
          const name = (await tab.textContent().catch(() => null))?.trim() ?? `${index}`
          await tab.click().catch(() => {})
          await quiet(page)
          // Disclosures inside a face that was closed when the page-wide sweep
          // ran are still shut, so each face needs its own.
          await page.evaluate(() => {
            for (const element of document.querySelectorAll('details')) element.open = true
          })
          await audit(
            page,
            `${direction}:${tag}:m${meeting}:tab:${panel}:${name.toLowerCase().replace(/\s+/g, '-')}`,
          )
        }
      }
    }

    // The desk's second face: the confirmation screen, which is a whole
    // screen and was unmeasured for two of this tool's three blind spots.
    await openPanel(page, 'desk')
    // Some walks tighten deliberately, to reach the screens that only exist
    // under pressure. The slider is driven the way a keyboard player drives
    // it, which also exercises the accessible path.
    if (move !== 0) {
      const slider = page.locator('input[type="range"]').first()
      if (await slider.isVisible().catch(() => false)) {
        const step = Number((await slider.getAttribute('step')) ?? 25)
        const max = Number((await slider.getAttribute('max')) ?? 200)
        await slider.fill(String(Math.min(max, Math.round(move / step) * step)))
      }
    }
    await page.getByRole('button', { name: 'Review policy package' }).click()
    await page.waitForSelector('text=Confirm the policy package')
    await audit(page, `${direction}:${tag}:m${meeting}:confirm`)
    await page.getByRole('button', { name: 'Confirm and advance' }).click()

    // And the two transient screens between meetings, measured *before* they
    // are clicked past. Blind spot number one.
    const where = await settleMeeting(page, async (kind) => {
      await audit(page, `${direction}:${tag}:m${meeting}:${kind}`)
    })
    if (where === 'result') break
  }

  if (await isResult(page)) {
    await audit(page, `${direction}:${tag}:result`)
    if (toTheEnd) {
      // The achievements panel in its earned state, which is a different set
      // of tokens from the dimmed unearned rows the standing-page walk sees.
      await audit(page, `${direction}:${tag}:result:earned`)
    }
    // The result screen's own disclosures, which are a click each.
    const buttons = page.locator('summary')
    const count = await buttons.count()
    for (let i = 0; i < count; i += 1) {
      await buttons.nth(i).click().catch(() => {})
    }
    await audit(page, `${direction}:${tag}:result:open`)

    if (toTheEnd) {
      // And the records page with something on it: a finished mandate in a
      // group, and earned achievements beside unearned ones. The standing-page
      // pass above measures it empty, which is a different screen.
      await page.goto(`${base}/records`)
      await page.waitForSelector('main h1')
      await audit(page, `${direction}:page:records:filled`)
    }
  }

  await browser.close()
  return consoleMessages
}

async function main() {
  const runs = [
    // Easy, which is the tutorial and has panels no other mode shows.
    { seed: 'AUDIT-EASY', institution: 'fed', difficulty: 'easy', scenario: null, meetings: 4 },
    // Hard on the ECB, which is where almost everything the audit has ever
    // missed lives: the divided committee, the whole toolkit, the free tone,
    // the area tab, the instrument disclosures.
    { seed: 'AUDIT-HARD', institution: 'ecb', difficulty: 'hard', scenario: null, meetings: 4 },
    // And two scenarios, because the historical mandates have screens of
    // their own: the procedure choice, the dated header, the standard at the
    // end — and, in 1929, a gold floor drawn on the dial in claret and an
    // objective of zero.
    { seed: 'AUDIT-VOLCKER', institution: 'fed', difficulty: 'hard', scenario: 'volcker_1979', meetings: 3 },
    { seed: 'AUDIT-1929', institution: 'fed', difficulty: 'hard', scenario: 'great_contraction_1929', meetings: 3 },
    // 1972-74, which opens with political pressure already above the level at
    // which the government starts asking for things — so the demand panel can
    // appear in the first few meetings of a *scenario*, which no other walk
    // here produces.
    { seed: 'AUDIT-BURNS', institution: 'fed', difficulty: 'hard', scenario: 'nixon_burns_1972', meetings: 3 },
    // A seed and a policy that produce a demand from the government by the
    // fourth meeting, because the demand panel is a screen that only exists
    // under pressure and nothing else in this walk creates any.
    { seed: 'DEMO-8', institution: 'fed', difficulty: 'hard', scenario: null, meetings: 5, move: 100 },
    // And one mandate served to term, for the screens that only exist after
    // the last meeting: the report, its disclosures, and the achievements
    // panel on it. Nothing above ever reaches them.
    {
      seed: 'AUDIT-TERM',
      institution: 'fed',
      difficulty: 'easy',
      scenario: null,
      meetings: 40,
      toTheEnd: true,
    },
  ]

  const consoleProblems = []
  for (const direction of DIRECTIONS) {
    for (const [index, run] of runs.entries()) {
      const messages = await walk({ direction, ...run, first: index === 0 })
      for (const message of messages) {
        consoleProblems.push(`${direction}:${run.scenario ?? run.difficulty}: ${message}`)
      }
    }
  }

  console.log('')
  console.log('Contrast audit — WCAG AA on every painted text node')
  console.log('='.repeat(78))

  if (failures.length === 0) {
    console.log(`No contrast failures across ${itinerary.length} states.`)
  } else {
    const byState = new Map()
    for (const failure of failures) {
      if (!byState.has(failure.state)) byState.set(failure.state, [])
      byState.get(failure.state).push(failure)
    }
    for (const [state, list] of byState) {
      console.log('')
      console.log(`  ${state}`)
      for (const f of list) {
        console.log(
          `    ${String(f.ratio).padStart(5)}:1 (needs ${f.required})  ` +
            `${f.color} on ${f.background}  ${f.fontSize}px/${f.fontWeight}`,
        )
        console.log(`           "${f.text}"`)
        console.log(`           ${f.selector}`)
      }
    }
    console.log('')
    console.log(`${failures.length} failure(s) across ${byState.size} state(s).`)
  }

  if (consoleProblems.length > 0) {
    console.log('')
    console.log('Console output during the walk (should be empty):')
    for (const problem of [...new Set(consoleProblems)]) console.log(`  ${problem}`)
  }

  console.log('')
  console.log(`States audited (${itinerary.length}) — a pass is only a pass if this list is right:`)
  for (const state of itinerary) console.log(`  ${state}`)
  console.log('')

  // The floor on the itinerary, which is the only defence against this tool's
  // one recurring failure: reporting clean because it never arrived. Three
  // separate times a navigation change silently cut the walk short and the
  // output was an ALL CLEAR over screens that were never rendered. A count is
  // a crude guard and it is the guard that would have caught all three.
  if (itinerary.length < MINIMUM_STATES) {
    console.log(
      `! Only ${itinerary.length} states audited, against a floor of ${MINIMUM_STATES}. ` +
        `Something stopped the walk early: an ALL CLEAR here would be meaningless.`,
    )
    process.exitCode = 1
  }

  if (failures.length > 0 || consoleProblems.length > 0) process.exitCode = 1
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
