/**
 * Does the last move of an easy mandate land? (QUESTIONS #77)
 *
 * Round 11's novice (fed/easy EWHQ-5H84) followed the tutor, then cut 50 at
 * the meeting the goal was met: "the cut never played out", and the result's
 * policy-rate chart stayed flat while a line said the rate ended lower. This
 * follows the tutor and prints, every meeting, the decision, the rate in the
 * last snapshot and the outcome.
 *
 * Run with: npx tsx src/simulation/dev/lastMove.ts [seed] [lastMove]
 */
import { SIMULATION_VERSION } from '../version.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { startRun, submitMeeting } from '../replay/replayRun.ts'
import { tutorAdvice } from '../policy/tutor.ts'

const argv = (globalThis as unknown as { process: { argv: string[] } }).process.argv.slice(2)
const seed = argv[0] ?? 'EWHQ-5H84'
const last = Number(argv[1] ?? -50)
let session = startRun(createRunConfig({ institution: 'fed', difficulty: 'easy', seed, simulationVersion: SIMULATION_VERSION }))
for (let m = 0; m < 30 && session.outcome.status === 'active'; m += 1) {
  const advice = tutorAdvice(session)
  const tutorMove = advice?.basisPoints ?? 0
  const pkg = advice?.pkg ?? { actions: [], communication: null }
  const r = submitMeeting(session, pkg)
  if (!r.ok) break
  if (r.session.outcome.status !== 'active') {
    // The meeting that ends it: play the novice's own move instead.
    const own = submitMeeting(session, { actions: [{ instrument: 'policy_rate', magnitude: last }], communication: null })
    if (own.ok) {
      console.log(`m${m}: own move ${last} (tutor ${tutorMove}) → ${own.session.outcome.status}; snapshot rate ${own.session.state.history.at(-1)?.latent.policyRate}, stance ${own.session.state.stance.targetRate}`)
      session = own.session
      break
    }
  }
  console.log(`m${m}: tutor ${tutorMove} → rate ${r.session.state.history.at(-1)?.latent.policyRate.toFixed(2)} ${r.session.outcome.status}`)
  session = r.session
}
console.log('history rates', session.state.history.map((h) => h.latent.policyRate.toFixed(2)).join(' '))
