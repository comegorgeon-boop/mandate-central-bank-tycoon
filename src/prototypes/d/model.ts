/**
 * Prototype D ("the instrument"): what the two cockpit screens read from the
 * engine. Pure functions over the public simulation API, nothing drawn here.
 */
import {
  SIMULATION_VERSION,
  committeeViews,
  committeeVote,
  createRunConfig,
  meetingsLeftInTerm,
  projectSeries,
  readMandate,
  startRun,
  type MandateReading,
  type PolicyAction,
  type PolicyPackage,
  type RunSession,
} from '../../simulation/index.ts'

export const SEED = 'cockpit-1'
export const HORIZON = 8

export function freshSession(): RunSession {
  return startRun(
    createRunConfig({ institution: 'fed', difficulty: 'medium', seed: SEED, simulationVersion: SIMULATION_VERSION }),
  )
}

export type Tone = 'dovish' | 'neutral' | 'hawkish'

export interface Settings {
  /** Policy rate move, bp. */
  readonly rate: number
  readonly tone: Tone
  /** Balance sheet, % of GDP a year: above zero buys, below zero runs off. */
  readonly balance: number
  readonly discount: boolean
  readonly swaps: boolean
}

export const HOLD: Settings = { rate: 0, tone: 'neutral', balance: 0, discount: false, swaps: false }

export function packageOf(s: Settings): PolicyPackage {
  const actions: PolicyAction[] = []
  if (s.rate !== 0) actions.push({ instrument: 'policy_rate', magnitude: s.rate })
  if (s.balance > 0) actions.push({ instrument: 'asset_purchases', magnitude: s.balance })
  if (s.balance < 0) actions.push({ instrument: 'balance_sheet_runoff', magnitude: -s.balance })
  if (s.discount) actions.push({ instrument: 'discount_window', magnitude: 1 })
  if (s.swaps) actions.push({ instrument: 'swap_lines', magnitude: 1 })
  return {
    actions,
    communication:
      s.tone === 'neutral'
        ? null
        : {
            tone: s.tone,
            emphasis: s.tone === 'hawkish' ? 'inflation' : 'employment',
            commitment: 'weak_bias',
            channel: 'statement',
          },
  }
}

export interface Path {
  /** Index 0 is now; 1..HORIZON are meetings ahead. */
  readonly withYou: readonly number[]
  readonly without: readonly number[]
}

export interface Projection {
  readonly inflation: Path
  readonly jobs: Path
}

/** Eight meetings out, one engine projection per meeting ahead (~7 ms in all). */
export function projectionOf(session: RunSession, s: Settings): Projection | null {
  const pkg = packageOf(s)
  const iw: number[] = [session.state.latent.inflationCore]
  const ih: number[] = [session.state.latent.inflationCore]
  const uw: number[] = [session.state.latent.unemployment]
  const uh: number[] = [session.state.latent.unemployment]
  for (let h = 1; h <= HORIZON; h += 1) {
    const series = projectSeries(session.state, pkg, ['core_inflation', 'unemployment'], h)
    if (series === null) return null
    const core = series.find((x) => x.seriesId === 'core_inflation')
    const jobs = series.find((x) => x.seriesId === 'unemployment')
    if (core === undefined || jobs === undefined) return null
    iw.push(core.withPackage)
    ih.push(core.holding)
    uw.push(jobs.withPackage)
    uh.push(jobs.holding)
  }
  return { inflation: { withYou: iw, without: ih }, jobs: { withYou: uw, without: uh } }
}

export type State = 'good' | 'watch' | 'bad'

export interface Vital {
  readonly id: 'inflation' | 'unemployment' | 'growth'
  readonly label: string
  readonly value: number
  readonly reading: MandateReading
  readonly state: State
  readonly verdict: string
  /** Where it heads if you do nothing: -1 falling, 0 flat, 1 rising. */
  readonly heading: -1 | 0 | 1
}

function targetVerdict(r: MandateReading): { state: State; verdict: string } {
  const high = r.zone.high ?? Infinity
  if (r.value >= r.zone.low && r.value <= high) return { state: 'good', verdict: 'on target' }
  const miss = r.value > high ? r.value - high : r.zone.low - r.value
  const word = r.value > high ? 'high' : 'low'
  return miss <= 1 ? { state: 'watch', verdict: `a bit ${word}` } : { state: 'bad', verdict: `too ${word}` }
}

export function vitalsOf(session: RunSession, hold: Projection | null): readonly Vital[] {
  const board = readMandate(session.state.latent, session.state.config)
  const byId = (id: MandateReading['id']) => board.readings.find((r) => r.id === id)!
  const dir = (from: number, to: number | undefined): -1 | 0 | 1 =>
    to === undefined || Math.abs(to - from) < 0.05 ? 0 : to > from ? 1 : -1
  const inflation = byId('inflation')
  const jobs = byId('unemployment')
  const growth = byId('growth')
  const growthState: { state: State; verdict: string } =
    growth.value < growth.zone.low
      ? { state: 'bad', verdict: 'shrinking' }
      : growth.value < 1
        ? { state: 'watch', verdict: 'slowing' }
        : { state: 'good', verdict: 'healthy' }
  return [
    { id: 'inflation', label: 'Inflation without energy', value: inflation.value, reading: inflation, ...targetVerdict(inflation), heading: dir(inflation.value, hold?.inflation.without[2]) },
    { id: 'unemployment', label: 'Unemployment', value: jobs.value, reading: jobs, ...targetVerdict(jobs), heading: dir(jobs.value, hold?.jobs.without[2]) },
    { id: 'growth', label: 'Growth', value: growth.value, reading: growth, ...growthState, heading: 0 },
  ]
}

export interface Resources {
  readonly credibility: number
  /** Credibility this package's split vote would cost. */
  readonly credibilityRisk: number
  /** Share of the committee voting with you, 0..100. */
  readonly committee: number
  readonly committeeFor: number
  readonly committeeTotal: number
  /** Political room: 100 minus the pressure on the institution. */
  readonly room: number
}

export function resourcesOf(session: RunSession, s: Settings): Resources {
  const views = committeeViews(session.observation, 'fed', 'medium')
  const vote = committeeVote(views, s.rate)
  const total = vote.inFavour + vote.against
  return {
    credibility: session.state.latent.credibility,
    credibilityRisk: vote.credibilityCost,
    committee: total === 0 ? 100 : (vote.inFavour / total) * 100,
    committeeFor: vote.inFavour,
    committeeTotal: total,
    room: 100 - session.state.latent.politicalPressure,
  }
}

export function goalLine(session: RunSession): { readonly inflation: string; readonly jobs: string; readonly meetings: string } {
  const board = readMandate(session.state.latent, session.state.config)
  const i = board.readings.find((r) => r.id === 'inflation')!
  const u = board.readings.find((r) => r.id === 'unemployment')!
  const left = meetingsLeftInTerm('fed', session.state.meetingIndex)
  return {
    inflation: `${i.zone.low.toFixed(1)}–${(i.zone.high ?? 0).toFixed(1)} %`,
    jobs: `${u.zone.low.toFixed(1)}–${(u.zone.high ?? 0).toFixed(1)} %`,
    meetings: `${left} meetings to your hearing`,
  }
}

export function energyOf(session: RunSession): number {
  return session.state.latent.inflationHeadline - session.state.latent.inflationCore
}

const pts = (x: number) => Math.abs(x).toFixed(1)

/** One concrete sentence about the decision, from the engine's counterfactual. */
export function effectSentence(s: Settings, p: Projection): string {
  const di = p.inflation.withYou[HORIZON]! - p.inflation.without[HORIZON]!
  const du = p.jobs.withYou[HORIZON]! - p.jobs.without[HORIZON]!
  const jobs = Math.abs(du) < 0.05 ? '' : du > 0 ? ` It costs ${pts(du)} points of unemployment.` : ` It takes ${pts(du)} points off unemployment.`
  if (s.rate > 0) return `Your ${s.rate} bp hike takes ${pts(di)} points off inflation within two years.${jobs}`
  if (s.rate < 0) return `Your ${-s.rate} bp cut adds ${pts(di)} points to inflation within two years.${jobs}`
  if (Math.abs(di) < 0.05) return 'You held. The economy runs on its own momentum.'
  return `Your package ${di < 0 ? 'takes' : 'adds'} ${pts(di)} points ${di < 0 ? 'off' : 'to'} inflation within two years.${jobs}`
}
