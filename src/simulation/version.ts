/**
 * Version of the simulation engine.
 *
 * Bump this whenever a change would make a previously recorded run replay
 * differently: model coefficients, the order in which random draws are
 * consumed, the state layout, event definitions, or end-condition thresholds.
 *
 * Local records are bucketed by this value, so runs produced by different
 * engine versions are never compared against each other.
 */
// Not bumped for QUESTIONS #52 although the model moved: the version enters
// every seed (`runSeedString`), so a bump reseeds the whole calibration. The
// records stay apart through SCORING_VERSION 4.0.0, which the bucket carries.
export const SIMULATION_VERSION = '1.3.0'

/**
 * Version of the scoring formula only.
 *
 * Kept separate from SIMULATION_VERSION so the post-mandate report can state
 * which formula produced a stored score even if the engine itself moved on.
 *
 * **2.0.0: the score is the banked total.** It was `calculateScore`'s graded
 * total, which under a survival structure rewards an early exit — see
 * `scoring/theScore.ts` for the decision and the numbers behind it. A major
 * bump because a stored 1,741 and a stored 5,437 are now the same mandate
 * measured two different ways, and a records page that compared them would be
 * a leaderboard of which build each run happened to be played on.
 *
 * **3.0.0: you are charged only for what you can see.** During the opening
 * (`opening/opening.ts`) a meeting banks on the readings that have arrived,
 * renormalised — so the first meetings of a 3.0.0 mandate and a 2.0.0 one
 * are scored on different things, and the totals are not comparable.
 * **4.0.0: a meeting banks on inflation without energy**, not headline
 * (QUESTIONS #52), on a price scale of 2.0 rather than 3.4.
 */
export const SCORING_VERSION = '4.0.0'
