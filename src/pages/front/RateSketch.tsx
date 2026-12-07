import { useState } from 'react'
import { Knob, Lane, LaneLegend, Verdict, type State } from '../../components/instrument/parts.tsx'

/**
 * The front door's one moving part: the game in a glance.
 *
 * A knob and two lanes. Turn the rate up and inflation comes down — late,
 * a few meetings on — while unemployment goes up; turn it down and the
 * reverse. That is the whole problem the game sets, and a visitor can feel it
 * here before reading a word about it.
 *
 * It is a drawing, not the model: the paths are a fixed shape scaled by the
 * knob, nothing is simulated, and no figure is shown — only where each line
 * ends relative to its target. The note under it says so. The real
 * projection, with the real economy, is in the meeting.
 */

const STEPS = 8
/** How much of a move has reached the economy, meeting by meeting: nothing now, all of it by the sixth. */
const LAG = Array.from({ length: STEPS }, (_, i) => Math.min(1, Math.max(0, (i - 1) / 5)))
const INFL_BASE = [5.2, 5.2, 5.1, 5.1, 5, 5, 4.9, 4.9]
const JOBS_BASE = [4.2, 4.2, 4.2, 4.1, 4.1, 4.1, 4.1, 4]
const INFL = { min: 0, max: 7, low: 1.5, high: 2.7 }
const JOBS = { min: 2, max: 8, low: 3.4, high: 5.2 }

function reading(end: number, low: number, high: number, highWord: string): { state: State; word: string } {
  if (end > high) return { state: 'bad', word: highWord }
  if (end < low) return { state: 'watch', word: 'too low' }
  return { state: 'good', word: 'on target' }
}

export function RateSketch() {
  const [move, setMove] = useState(0)
  const points = move / 100
  const infl = INFL_BASE.map((v, i) => v - points * 1.15 * (LAG[i] ?? 0))
  // Steep enough that the biggest raise lands inflation on target and pushes
  // unemployment over it: the dilemma the headline promises (test round 3:
  // at full raise the jobs lane still read "on target").
  const jobs = JOBS_BASE.map((v, i) => v + points * 0.8 * (LAG[i] ?? 0))
  const inflRead = reading(infl[STEPS - 1] ?? 0, INFL.low, INFL.high, 'too high')
  const jobsRead = reading(jobs[STEPS - 1] ?? 0, JOBS.low, JOBS.high, 'too high')

  return (
    <section aria-labelledby="sketch-heading" className="in-plate in-plate--deck in-plate--screws fr-sketch">
      <div className="fr-sketch-knob">
        <Knob
          value={move}
          min={-200}
          max={200}
          step={25}
          onChange={setMove}
          label="Try the rate"
          valueText={move === 0 ? 'unchanged' : move > 0 ? 'raised' : 'cut'}
        />
        <span className="fr-sketch-hint" aria-hidden="true">
          {move === 0 ? 'Turn me' : `${move > 0 ? 'Raised' : 'Cut'} ${(Math.abs(move) / 100).toFixed(2)} pt`}
        </span>
      </div>
      <h2 id="sketch-heading" className="fr-sketch-head">
        One rate. Prices answer late, and jobs pay for it.
      </h2>
      <div className="fr-sketch-lanes">
        <div className="fr-lane fr-lane--infl">
          <div className="fr-lane-top">
            <span className="fr-lane-name">Inflation</span>
            <Verdict state={inflRead.state} word={inflRead.word} />
          </div>
          <Lane withYou={infl} without={INFL_BASE} {...INFL} slow />
        </div>
        <div className="fr-lane fr-lane--jobs">
          <div className="fr-lane-top">
            <span className="fr-lane-name">Unemployment</span>
            <Verdict state={jobsRead.state} word={jobsRead.word} />
          </div>
          <Lane withYou={jobs} without={JOBS_BASE} {...JOBS} slow />
        </div>
      </div>
      <div className="fr-sketch-foot">
        <LaneLegend />
        <span>A drawing to try. The game runs the real model.</span>
      </div>
    </section>
  )
}
