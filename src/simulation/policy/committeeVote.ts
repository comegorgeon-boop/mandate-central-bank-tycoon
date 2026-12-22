import type { PolicyPackage } from '../types/policy.ts'
import type { CommitteeView } from './staffRule.ts'

/** The rate change a package proposes, in basis points. Zero is a hold. */
export function chairMoveOf(pkg: PolicyPackage): number {
  return (
    pkg.actions.find((action) => action.instrument === 'policy_rate')?.magnitude ?? 0
  )
}

/**
 * The vote, and the dissents that get published with it.
 *
 * ## Why the chair always wins
 *
 * Because that is what a central bank is. The FOMC chair has been outvoted
 * once since the 1930s; the committee's power is not the ballot, it is the
 * *record* — a dissent is published with the decision, under the dissenter's
 * name, and the market reads it as a statement about how durable the policy
 * is. So this does not take the decision away from the player. It prices it.
 *
 * The alternative — a committee that can block a package — was considered and
 * rejected, and the reasoning is in `docs/QUESTIONS.md` along with what to
 * change to reverse it. In short: a game whose central control can be refused
 * by an adviser is a game about lobbying advisers, and the one this is would
 * have to be rebuilt around that.
 *
 * ## What a dissent is
 *
 * A member dissents when the chair's move is further from their own preferred
 * move than they can live with. The tolerance is deliberately wider than one
 * detent: a committee that dissented over 25 basis points at every meeting
 * would publish noise, and the publication would stop meaning anything, which
 * is the opposite of the mechanic's point.
 *
 * It is *not* a judgement about whether the chair is right. A member who wanted
 * +75 dissents from a hold whether or not holding turns out to have been
 * correct, and the scoreboard that judges doctrines after the fact is a
 * separate thing — see `features/game/doctrineScoreboard.ts`.
 *
 * ## And why one dissent costs nothing
 *
 * Because one dissent is ordinary. The Fed publishes them routinely and nobody
 * reads a 10–1 vote as an institution in trouble. What markets read is a
 * committee that cannot hold a majority behind its own decision — so the cost
 * is on the *margin*, and it starts above a single dissenting voice.
 */

export interface Ballot {
  /** The member, by wing. Never a named person. */
  readonly voice: string
  /** What this member would have done, in basis points. */
  readonly preferred: number
  readonly dissents: boolean
  /** Published alongside the decision when they dissent. Empty otherwise. */
  readonly statement: string
}

export interface CommitteeVote {
  /** One per *other* member. The chair does not cast a published ballot. */
  readonly ballots: readonly Ballot[]
  /** Including the chair's own vote. See `committeeVote`. */
  readonly inFavour: number
  readonly against: number
  /** True when nobody dissented. */
  readonly unanimous: boolean
  /**
   * Credibility cost of the published record, in points, never negative.
   *
   * Zero for unanimity and for a single dissent. See the note above: what is
   * expensive is a committee that cannot hold a majority, not one that
   * disagrees out loud.
   */
  readonly credibilityCost: number
  /** One line for the press, or null when there is nothing to report. */
  readonly headline: string | null
}

/**
 * How far from their own position a member will follow the chair.
 *
 * Two detents, and a member dissents only *beyond* them: one who wanted +50
 * follows a +25 and a hold without comment, and dissents from a cut. The
 * comment here once said "dissents from a hold" while the test was strict;
 * making the test `>=` was measured and refused (QUESTIONS #78): a competent
 * ECB chair on hard would lose the Council on 47 % of mandates instead of 0 %.
 */
const TOLERANCE = 50

/** Credibility points per dissenting voice beyond the first. */
const COST_PER_DISSENT = 1.6

function statementFor(preferred: number, chair: number): string {
  const direction = preferred > chair ? 'tighter' : 'looser'
  const gap = Math.abs(preferred - chair)
  const wanted =
    preferred === 0
      ? 'no change'
      : `${preferred > 0 ? '+' : '−'}${Math.abs(preferred)} bp`
  // Said once. "Preferring +200 bp: a stance 150 basis points tighter than
  // the one adopted" gave the same fact twice, per dissenter, on the
  // heaviest screen of the turn (ECB first-five walk, phase 5).
  // Against the chair's move by name (QUESTIONS #68): "dovish wing wanted
  // +25 bp, 75 bp tighter" read as a dove asking for tightening, with no
  // reference for "tighter" (tester round 8).
  const yours = chair === 0 ? 'a hold' : `${chair > 0 ? '+' : '−'}${Math.abs(chair)} bp`
  return `Voted against: wanted ${wanted}, not ${yours} (${gap} bp ${direction}).`
}

/**
 * Put the chair's move to the committee.
 *
 * Returns a vote with no ballots when there is no committee to ask — which
 * happens at the difficulties that do not publish one, and in any meeting
 * whose releases did not arrive. A vote nobody cast must read as *absent*
 * rather than as unanimous: a 0–0 result reported as "the committee was of one
 * mind" is the interface inventing a consensus.
 */
export function committeeVote(
  views: readonly CommitteeView[],
  chairMove: number,
  institution: 'fed' | 'ecb' = 'fed',
): CommitteeVote {
  if (views.length === 0) {
    return {
      ballots: [],
      inFavour: 0,
      against: 0,
      unanimous: false,
      credibilityCost: 0,
      headline: null,
    }
  }

  const ballots = views.map((view): Ballot => {
    const dissents = Math.abs(view.basisPoints - chairMove) > TOLERANCE
    return {
      voice: view.voice,
      preferred: view.basisPoints,
      dissents,
      statement: dissents ? statementFor(view.basisPoints, chairMove) : '',
    }
  })

  const against = ballots.filter((ballot) => ballot.dissents).length
  // The chair's own vote, which is the one certainty in the room: nobody puts
  // a package to a committee and then votes against it. Counting only the
  // other members produced "decision taken 0-3", which reads as a decision
  // nobody supported — in a game where the player is the chair and has just
  // made it.
  const inFavour = ballots.length - against + 1
  const credibilityCost = Math.max(0, against - 1) * COST_PER_DISSENT

  return {
    ballots,
    inFavour,
    against,
    unanimous: against === 0,
    credibilityCost,
    headline: institution === 'ecb' ? councilHeadline(ballots.length - against, against) : headlineFor(inFavour, against),
  }
}

/**
 * The Governing Council in words (QUESTIONS #66). The engine reads the
 * Council as camps, not as its 25+ members, and the President's own vote is
 * one of many: "Outvoted 1-3: the decision stands on the chair's authority
 * alone" and "4-0" were a Fed committee's arithmetic, and the Council decides
 * by majority (tester round 7). So the line counts camps, and says what a
 * camp against costs here rather than claiming a vote the game does not hold.
 */
function councilHeadline(withYou: number, against: number): string | null {
  const total = withYou + against
  if (against === 0) return 'Every camp of the Governing Council backs the decision.'
  if (against < withYou) return `${withYou} of the Council's ${total} camps back the decision; ${against === 1 ? 'one dissents' : `${against} dissent`}.`
  if (against === withYou) return `The Council's camps are split ${withYou}–${against}: the decision goes out with half the Council against it.`
  return `${against} of the Council's ${total} camps oppose the decision. A real Council would vote it down; here it goes out, and the opposition is on the record.`
}

function headlineFor(inFavour: number, against: number): string | null {
  if (against === 0) return `Decision taken unanimously, ${inFavour}–0.`
  if (against === 1) {
    return (
      `Decision taken ${inFavour}–${against}, with one dissent published ` +
      `alongside it.`
    )
  }
  if (inFavour > against) {
    return (
      `Decision taken ${inFavour}–${against}. A committee this divided is read ` +
      `as a policy that may not last.`
    )
  }
  // The chair's decision still stands — see the note at the top of this file —
  // but a chair carrying a minority of their own committee is the worst
  // reading the record can produce, and the line says so plainly.
  if (inFavour === against) {
    return `Decision taken ${inFavour}–${against}: a tie, and the chair's vote carries it.`
  }
  // Outvoted: one vote does not "carry" three (round 5, "voted 1–3" and the
  // decision passed). It stands on the chair's authority, and says so.
  return (
    `Outvoted ${inFavour}–${against}: the decision stands on the chair's ` +
    `authority alone, against most of the committee.`
  )
}

/**
 * Is a *bloc* of the committee against this decision, rather than a voice?
 *
 * The distinction the ECB's ending turns on. One dissent is ordinary and the
 * Fed publishes them routinely; `credibilityCost` already prices the margin
 * above a single voice. What this asks is different and narrower: has a
 * substantial part of the room refused the policy, in a way that would not be
 * resolved by anybody changing their mind about one meeting?
 *
 * A share rather than a count, so it does not silently change meaning when the
 * committee's size does — which is how `maxOccurrences` came to stop working
 * when mandates got longer, recorded in journal 19.
 */
export function dissentingBloc(vote: CommitteeVote): boolean {
  if (vote.ballots.length === 0) return false
  const against = vote.ballots.filter((ballot) => ballot.dissents).length
  return against / vote.ballots.length >= BLOC_SHARE
}

/**
 * The share of the committee that makes a dissent a bloc.
 *
 * A third, and it is the historically loaded number rather than a round one:
 * the 2011 Governing Council had 23 members and the opposition to the
 * Securities Markets Programme was a national-central-bank minority, not a
 * near-majority — Weber, Stark and the Bundesbank position behind them. A bar
 * at a half would describe a committee that had already lost the vote, which
 * is not what happened and is not what ends a presidency; a bar at one voice
 * would fire on ordinary disagreement.
 *
 * Measured against what play actually produces, in `dev/councilProbe.ts`.
 */
const BLOC_SHARE = 1 / 3
