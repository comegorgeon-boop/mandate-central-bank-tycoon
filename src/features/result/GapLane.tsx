import { useEffect, useState } from 'react'
import { useReducedMotion } from '../../components/engraving/motion.tsx'
import type { GapTone } from './firstScreen.ts'

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))

/**
 * The instrument's `Lane`, with each gap coloured by what it means.
 *
 * On the cockpit the stem between your dot and doing nothing's ring is
 * magenta: it is what your hand is about to change. At the end of a mandate
 * the question is different — did that change help? — so here each stem is
 * green when your path sat closer to target than doing nothing, red when
 * further, and quiet ink when the two are level. Same markup and classes as
 * `Lane` (`components/instrument/parts.tsx`); built locally because the shared
 * part is not this screen's to change. A candidate for a `tones` prop there.
 */
export function GapLane({
  withYou,
  without,
  tones,
  min,
  max,
  low,
  high,
}: {
  readonly withYou: readonly number[]
  readonly without: readonly number[]
  readonly tones: readonly GapTone[]
  readonly min: number
  readonly max: number
  readonly low: number
  readonly high: number
}) {
  const reduced = useReducedMotion()
  const [peeled, setPeeled] = useState(reduced)
  useEffect(() => {
    if (reduced) return
    const id = window.setTimeout(() => setPeeled(true), 420)
    return () => window.clearTimeout(id)
  }, [reduced])
  const f = (x: number) => clamp((max - x) / (max - min), 0.06, 0.94)
  return (
    <div className="in-lane in-lane--slow" style={{ ['--cols' as string]: withYou.length }} aria-hidden="true">
      <div className="in-lane-zone">
        <span style={{ top: `${f(high) * 100}%`, height: `${Math.max(0.5, (f(low) - f(high)) * 100)}%` }} />
      </div>
      {withYou.map((value, i) => {
        const g = f(without[i] ?? value)
        const y = peeled ? f(value) : g
        const top = Math.min(g, y)
        const delay = { transitionDelay: `${i * 70}ms` }
        const tone = tones[i] ?? 'level'
        return (
          <div key={i} className={i === 0 ? 'in-lane-col in-lane-now' : 'in-lane-col'} data-gap={tone}>
            <div className="in-carrier" style={{ transform: `translateY(${top * 100}%)`, ...delay }}>
              <span
                className={
                  tone === 'closer'
                    ? 'in-stem rs-stem--closer'
                    : tone === 'further'
                      ? 'in-stem rs-stem--further'
                      : 'in-stem rs-stem--level'
                }
                style={{ transform: `scaleY(${Math.abs(y - g)})`, ...delay }}
              />
            </div>
            {i > 0 && (
              <div className="in-carrier" style={{ transform: `translateY(${g * 100}%)` }}>
                <span className="in-ghost" />
              </div>
            )}
            <div className="in-carrier" style={{ transform: `translateY(${y * 100}%)`, ...delay }}>
              <span className="in-dot" />
            </div>
          </div>
        )
      })}
    </div>
  )
}
