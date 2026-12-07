/**
 * The game's one amplification of effects (docs/SPRINT-INTERFACE.md, part 8;
 * QUESTIONS #54). A game decision, not a calibration: the real economy moves
 * slowly, and a chair whose moves change the third decimal cannot feel what
 * they are doing. So what the player's own levers do is multiplied by this one
 * number, the same for every lever.
 *
 * **One number, applied the same way everywhere**, so it changes how much a
 * decision shows and not which decision is right: the direction of every
 * effect, their sizes relative to each other and the trade-offs between them
 * are the model's. The lags are untouched (they are the difficulty's).
 *
 * Chosen by measurement (QUESTIONS #54): 2 doubles what +100 bp does to core
 * inflation eight meetings out (−0.28 → −0.59 points on Fed medium) and keeps
 * the tutorial servable from the order line alone (40/40, `orderOnly.ts`);
 * 2.5 already loses one of those forty.
 *
 * Where it is applied, and why there:
 *
 * - **The rate** (`gripExtra`, engine/indices.ts). What the economy responds to
 *   is the real-rate gap; the lag buffers it is read from now hold the gap the
 *   economy *feels* — the gap plus `EFFECT_GAIN - 1` times the chair's grip —
 *   so everything downstream grows by the same factor in one place: demand,
 *   through the IS curve and the rate's own part of financial conditions, and
 *   the duration losses of a fast tightening on banks and on the Fed's
 *   regional lenders. Valuations, the currency, the ECB's spreads on the
 *   rate's level and the members' dispersion read the same felt gap. Leaning
 *   gets more visible, not cheaper. Okun and the Phillips curve are
 *   unchanged, so "rate → gap → inflation" grows by exactly this factor.
 *   The grip is measured from the economy's neutral rate in an invented
 *   economy, and from the rate that actually prevailed in a historical one:
 *   there the opening and the shocks are the record's, a chair who sets
 *   history's rate gets history's economy, and only a departure is amplified.
 * - **The balance sheet** — its impulse on demand, and what purchases and
 *   runoff do to spreads, the term premium, banking stress, valuations and
 *   fragmentation (engine/dynamics.ts).
 * - **The crisis tools** — emergency lending, swap lines, the discount
 *   window, targeted refinancing, transmission protection, minimum reserves —
 *   at the term where each one moves the variable it exists for.
 * - **Words** — what a statement's tone does to expectations on the day, what
 *   its emphasis does to the anchor, and the pull a standing path exerts on
 *   one-year expectations between meetings. What words do to the market's
 *   priced path is a belief about the rate, not an effect, and is not.
 * - **The architecture** — in a mandate (`effectsOf`, euro/architecture.ts),
 *   what each lever changes, and its sovereignty price in `measure.ts`; in
 *   Build Europe (`runHistory`, `runFounding`), the distance between the
 *   player's road and history's under the same shocks, member by member —
 *   unemployment, borrowing cost, growth, inflation, debt. History's road is
 *   the record and is returned untouched. Support is read off those paths
 *   and follows.
 *
 * Every comparison with history is made in this same engine (`theStandard.ts`
 * replays the historical chair here), so it stays fair.
 *
 * **To reverse:** set this to 1. Every site multiplies by it or by
 * `EFFECT_GAIN - 1`, and at 1 the game is bit for bit what it was
 * (measured: `energyLever.ts` and `orderOnly.ts` print identical tables).
 */
export const EFFECT_GAIN: number = 2

/**
 * How much an invented economy's shocks grow — the ambient ones and the
 * events — with the chair's grip. The brief asked for `EFFECT_GAIN`; measured,
 * it breaks control (QUESTIONS #54): at ×1.5 the order line serves 39 of the
 * tutorial's 40 mandates and looking through energy loses the ECB Council on
 * 27 seeds in 30 instead of 14; at ×2, events alone, the order line serves 34.
 * A world as violent as the chair is strong is a harder game, not a more
 * visible one. So 1; and a historical scenario never scales its shocks.
 */
export const WORLD_SHOCK_GAIN: number = 1
