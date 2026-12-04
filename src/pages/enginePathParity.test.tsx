import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import App from '../App'
import {
  MEETING_COUNT,
  SIMULATION_VERSION,
  advanceTrueState,
  applyPolicyPackage,
  createInitialState,
  createRunConfig,
  evaluateEndConditions,
  generateObservation,
  resolveEvent,
  type PolicyPackage,
} from '../simulation/index.ts'
import { deriveTone } from '../features/policy/statement.ts'

/**
 * Open the full room if this meeting is a quick one.
 *
 * Most meetings now render a five-second surface — one sentence, the dial,
 * done — and the apparatus these tests drive is one gesture behind it. A
 * player reaches the tabs by pressing "Open the room"; so does a test. See
 * `simulation/meeting/tempo.ts`.
 */
function openRoom(): void {
  const open = document.querySelector('[data-open-room]')
  if (open !== null) fireEvent.click(open)
}



/**
 * The interface and the engine play the same game.
 *
 * Every balance measurement in docs/BALANCE.md drives the engine directly —
 * `applyPolicyPackage`, then `resolveEvent`, then `advanceTrueState` — while a
 * player goes through React state, a routed meeting page, a confirmation
 * screen and the run provider. Nothing had ever checked that those two paths
 * produce the same economy, so a sweep saying a mandate is winnable and a
 * player finding it unwinnable could both have been right.
 *
 * This is the test that settles it. The same aggressive sequence is played
 * twice on the same seed, once each way, and the *published* numbers are
 * compared meeting by meeting. Published rather than latent on purpose: an
 * observation is a pure function of the state and the run seed, so if what the
 * screen prints matches what the engine's own observation layer would print
 * from the direct path, the two economies are the same one.
 */

// Medium, because easy is a tutorial now and ends on its objective rather than
// after a known number of meetings — and this harness has to know how many
// meetings to play in advance. What it measures, that the interface and the
// engine produce identical published numbers, is difficulty-independent.
const MEETINGS = MEETING_COUNT.medium
const SEED = 'PARITY'

/** Sustained aggressive tightening: the hardest case for a transmission bug. */
const MOVE_BP = 100

/**
 * And announced at full strength under a conditional commitment, delivered
 * every meeting — so the parity path exercises the whole communication
 * channel: the same-day market jump, the standing pull on expectations, and a
 * promise ledger that accrues kept promises as the announced path is met.
 */
const SIGNAL_BP = 100
const COMMITMENT = 'conditional_path' as const

/** Exactly the package the Policy Desk assembles for these choices. */
function packageFor(moveBp: number, signalBp: number): PolicyPackage {
  return {
    actions: [
      { instrument: 'policy_rate', magnitude: moveBp },
      { instrument: 'forward_guidance', magnitude: signalBp },
    ],
    communication: {
      tone: deriveTone(moveBp, signalBp, COMMITMENT),
      emphasis: 'inflation',
      commitment: COMMITMENT,
      channel: 'statement',
    },
  }
}

interface Published {
  readonly meeting: number
  readonly policyRate: number
  readonly headline: number | null
  readonly core: number | null
  readonly unemployment: number | null
}

// ---- Path A: the engine, driven directly, exactly as the sweep drives it ----

function playEngineDirectly(): Published[] {
  const config = createRunConfig({
    institution: 'fed',
    difficulty: 'medium',
    seed: SEED,
    simulationVersion: SIMULATION_VERSION,
  })

  let state = createInitialState(config)
  let outcome = evaluateEndConditions(state)
  const published: Published[] = []

  // Kept, so the engine path can hand the committee the same published set the
  // interface hands it. A decision taken without one is a decision no
  // committee voted on, and the two paths would disagree about credibility —
  // which is exactly what this file exists to notice, and did.
  let latestObservation = generateObservation(state, {
    meetingIndex: state.meetingIndex,
    newswire: [],
    clues: [],
  })

  const record = (): void => {
    const observation = generateObservation(state, {
      meetingIndex: state.meetingIndex,
      newswire: [],
      clues: [],
    })
    latestObservation = observation
    published.push({
      meeting: state.meetingIndex + 1,
      policyRate: state.stance.targetRate,
      headline: observation.indicators.headline_inflation?.value ?? null,
      core: observation.indicators.core_inflation?.value ?? null,
      unemployment: observation.indicators.unemployment?.value ?? null,
    })
  }

  while (outcome.status === 'active') {
    record()
    const applied = applyPolicyPackage(
      state,
      packageFor(MOVE_BP, SIGNAL_BP),
      latestObservation,
    )
    if (!applied.ok) throw new Error('the engine rejected the sequence')
    state = advanceTrueState(resolveEvent(applied.state).state)
    outcome = evaluateEndConditions(state, outcome.breachCounters)
  }

  return published
}

// ---- Path B: the game, driven through the interface ------------------------

/**
 * The published value on one indicator row, read the way a player reads it.
 *
 * Scraped from the row's text rather than by element, because the number and
 * its unit share a span: the printed figure is the first thing after the label.
 */
function readIndicator(label: string): number | null {
  const row = screen.getByText(label).closest('li')
  if (row === null) throw new Error(`no indicator row for ${label}`)
  const text = row.textContent ?? ''
  const match = new RegExp(`${label}\\s*(-?\\d+\\.\\d+|—)`).exec(text)
  if (match === null) throw new Error(`no published value on the ${label} row`)
  return match[1] === '—' ? null : Number(match[1])
}

function policyRateInForce(): number {
  openRoom()
  const strip = screen.getByRole('region', { name: 'Policy stance' })
  const match = /Policy rate\s*(-?\d+\.\d+) %/.exec(strip.textContent ?? '')
  if (match === null) throw new Error('the stance strip does not show a policy rate')
  return Number(match[1])
}

function playThroughTheInterface(): {
  readonly published: Published[]
  readonly confirmedRates: number[]
} {
  render(
    <MemoryRouter initialEntries={['/play/setup']}>
      <App />
    </MemoryRouter>,
  )

  // The mode has to be chosen through the interface too, or this compares the
  // engine on medium against a player on easy.
  fireEvent.click(screen.getByRole('button', { name: /^Medium/ }))
  fireEvent.change(screen.getByLabelText('Scenario seed', { selector: 'input' }), {
    target: { value: SEED },
  })
  // The full desk from meeting one: these tests drive the panels, which
  // the opening introduces later (`opening.test.tsx` covers the opening).
  fireEvent.click(document.querySelector('[data-full-desk]') as HTMLElement)
  fireEvent.click(screen.getByRole('button', { name: 'Start the mandate' }))
  fireEvent.click(screen.getByRole('button', { name: 'Enter the first meeting' }))

  const published: Published[] = []
  // What the confirmation screen promised the rate would become, meeting by
  // meeting. Compared below against the rate actually in force next time.
  const confirmedRates: number[] = []

  for (let meeting = 1; meeting <= MEETINGS; meeting += 1) {
    // The interval between meetings plays first; skip it, exactly as a
    // player in a hurry would.
    const skipInterval = screen.queryByRole('button', { name: 'Skip to the meeting' })
    if (skipInterval !== null) fireEvent.click(skipInterval)

    const reaction = screen.queryByRole('button', {
      name: 'Continue to the next meeting',
    })
    if (reaction !== null) fireEvent.click(reaction)

    // The sequence this plays is deliberately extreme, and an extreme sequence
    // can end a mandate before its last scheduled meeting — which is the
    // engine working, not a parity failure. Both paths stop at the same point
    // *because* they are the same game, and that is asserted below.
    /*
     * The heading no longer carries "of N", because under a survival
     * structure there is no N — see `features/meeting/tenureLine.ts`. It
     * opens with the meeting number and then says where that sits in the
     * tenure, so this matches the prefix and leaves the rest alone.
     *
     * Matching the whole string is what broke when the structure changed:
     * the regex found nothing, the loop broke on its first pass, and the
     * parity test reported zero meetings played — which looks exactly like
     * a catastrophic engine failure and was a stale label.
     */
    const heading = screen.queryByRole('heading', {
      name: meeting === 1 ? /Sworn in today/ : new RegExp(`In post ${meeting - 1} meeting`),
    })
    if (heading === null) break

    const rate = policyRateInForce()

    openRoom()

    fireEvent.click(screen.getByRole('tab', { name: 'Prices' }))
    const headline = readIndicator('Headline inflation')
    const core = readIndicator('Core inflation')

    openRoom()

    fireEvent.click(screen.getByRole('tab', { name: 'Labor' }))
    const unemployment = readIndicator('Unemployment rate')

    published.push({ meeting, policyRate: rate, headline, core, unemployment })

    openRoom()

    fireEvent.click(screen.getByRole('tab', { name: 'Policy Desk' }))
    fireEvent.change(screen.getByRole('slider', { name: /rate|range/i }), {
      target: { value: String(MOVE_BP) },
    })
    // The words are a bench on the desk now: the dial and the rate it lands on
    // are what stands in front of the chair, and everything else is one click
    // away. See `PolicyDeskPanel`.
    openRoom()
    fireEvent.click(screen.getByRole('tab', { name: 'The words' }))
    fireEvent.click(
      screen.getByRole('button', { name: /We expect to go materially further/ }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'A conditional commitment' }))
    fireEvent.click(screen.getByRole('button', { name: 'Review policy package' }))

    // "Rate after the decision: X % → Y %" — capture the Y the screen promises.
    const promised = /(-?\d+\.\d+) % → (-?\d+\.\d+) %/.exec(document.body.textContent ?? '')
    if (promised === null) throw new Error('the confirmation screen shows no resulting rate')
    expect(Number(promised[1])).toBeCloseTo(rate, 5)
    confirmedRates.push(Number(promised[2]))

    fireEvent.click(screen.getByRole('button', { name: 'Confirm and advance' }))
  }

  return { published, confirmedRates }
}

describe('the interface and the engine play the same game', () => {
  const direct = playEngineDirectly()
  const { published: viaInterface, confirmedRates } = playThroughTheInterface()

  it('plays the same number of meetings', () => {
    // Not `MEETINGS`: this sequence is extreme enough to end a mandate early,
    // and *where* it ends is itself a fact about the engine that both paths
    // have to agree on. Several meetings in either case, or the comparison
    // below would be vacuous.
    expect(viaInterface.length).toBeGreaterThan(3)
    expect(viaInterface).toHaveLength(direct.length)
  })

  it('holds the same policy rate at every meeting', () => {
    // A one-meeting offset between what the player decides and what the engine
    // applies would show up here first, and nowhere else.
    for (let index = 0; index < viaInterface.length; index += 1) {
      expect(viaInterface[index].policyRate).toBeCloseTo(direct[index].policyRate, 5)
    }
  })

  it('applies exactly the decision the confirmation screen displayed', () => {
    // The rate the screen promised at meeting N must be the rate in force at
    // meeting N+1 — no rounding drift, no dropped move, no double application.
    for (let index = 0; index < viaInterface.length - 1; index += 1) {
      expect(viaInterface[index + 1].policyRate).toBeCloseTo(confirmedRates[index], 5)
    }
  })

  it('publishes the same inflation at every meeting', () => {
    for (let index = 0; index < viaInterface.length; index += 1) {
      expect(
        viaInterface[index].headline,
        `headline inflation differs at meeting ${index + 1}: ` +
          `interface ${viaInterface[index].headline}, engine ${direct[index].headline}`,
      ).toBe(direct[index].headline)
      expect(viaInterface[index].core).toBe(direct[index].core)
    }
  })

  it('publishes the same unemployment at every meeting', () => {
    for (let index = 0; index < viaInterface.length; index += 1) {
      expect(viaInterface[index].unemployment).toBe(direct[index].unemployment)
    }
  })

  it('actually tightened, so the comparison had something to disagree about', () => {
    const first = direct[0].policyRate
    const last = direct[direct.length - 1].policyRate
    expect(last - first).toBeCloseTo(((direct.length - 1) * MOVE_BP) / 100, 5)
  })
})
