import type { Institution } from '../types/core.ts'
import type { SeriesDefinition, SeriesId } from '../types/observation.ts'
import { EXCHANGE, SPREADS, VOLATILITY } from '../config/model.ts'
import { STRESS_PENALTY_FLOOR } from '../config/scoring.ts'
import { THRESHOLDS } from '../config/thresholds.ts'

/**
 * The observable indicator series.
 *
 * The organising rule of this file is the difference between a *price* and a
 * *statistic*:
 *
 *   - Market data — the policy rate, the priced path, spreads, the exchange
 *     rate, valuations, sovereign spreads — is observed exactly and at once.
 *     It is a price, so there is nothing to estimate and nothing to revise.
 *
 *   - Official statistics and internal estimates arrive late, carry
 *     measurement error, and are revised afterwards. The output gap is the
 *     worst offender, as it is in reality: it is not measured at all, it is
 *     inferred.
 *
 * That asymmetry is the heart of the information problem. A player who reads
 * only the statistics is always looking at an economy that has already moved;
 * markets are the fast, unbiased, but noisy-in-a-different-way alternative.
 */

const BOTH: readonly Institution[] = ['fed', 'ecb']

/**
 * Every number these descriptions quote is interpolated from the constant the
 * engine actually uses. None is written out as a literal.
 *
 * A threshold stated in prose is a second source of truth, and it drifts
 * silently because nothing type-checks a sentence. The banking stress
 * indicator told players "above 50 the system is impaired" — a number no part
 * of the engine has ever known. The real bar on easy is 95, held for three
 * consecutive meetings, so a player who stopped tightening at 43 was steering
 * by a cliff that did not exist. `descriptions.test.ts` fails on any number in
 * this file's player-facing copy that no config constant accounts for.
 */

/** Neutral level of the consumer confidence survey, shared with `read`. */
const CONFIDENCE_CENTRE = 50

/** Fair value on the asset valuation index: it is a deviation measure. */
const FAIR_VALUE = 0

/**
 * The equity index at fair value in a neutral economy.
 *
 * A round number on purpose: the index exists so a player can see at a glance
 * that the market is 8 % down on the quarter, and a base of 1000 makes that
 * arithmetic free.
 */
export const EQUITY_BASE = 1000

/**
 * How the fictional equity index reads the economy around it.
 *
 * Chosen so the index moves the way an equity market visibly does — hard on
 * credit and fear, more slowly on activity — while remaining a pure function
 * of latent state. It holds nothing of its own, so it can never drift from the
 * economy it is supposed to be pricing, and it needs no balance guard.
 */
const EQUITY = {
  /** Per point of output gap. */
  outputGap: 0.05,
  /** Per percentage point of credit spread above its base. */
  creditSpread: 0.14,
  /** Per index point of volatility above its base. */
  volatility: 0.004,
  /** No factor may take the index below this share of itself. See `read`. */
  floor: 0.1,
} as const

export const SERIES: readonly SeriesDefinition[] = [
  // ---- Prices -------------------------------------------------------------
  {
    id: 'headline_inflation',
    label: 'Headline inflation',
    unit: '% y/y',
    definition:
      'Total consumer price inflation including energy and food. This is what ' +
      'households experience, and what the public judges the institution on.',
    meaning:
      'A rise means prices are running further from the objective and the ' +
      'public is feeling it; a fall means the pressure is easing. Your ' +
      'standing is judged on this number, but it is a poor guide to where ' +
      'inflation is heading next.',
    read: (latent) => latent.inflationHeadline,
    category: 'official_statistic',
    publicationLagMeetings: 1,
    revisionLagMeetings: 2,
    baseNoiseSd: 0.25,
    baseRevisionSd: 0.2,
    decimals: 2,
    twelveMonthRate: true,
    institutions: BOTH,
  },
  {
    id: 'core_inflation',
    label: 'Core inflation',
    unit: '% y/y',
    definition:
      'Consumer prices excluding energy and food. A better guide to the ' +
      'underlying trend, because it strips out the most volatile components.',
    meaning:
      'A rise means price pressure is spreading into the slow-moving parts of ' +
      'the basket, which are hard to reverse; a fall means the underlying ' +
      'trend is cooling. This is the better number to set policy on.',
    read: (latent) => latent.inflationCore,
    category: 'official_statistic',
    publicationLagMeetings: 1,
    revisionLagMeetings: 2,
    baseNoiseSd: 0.2,
    baseRevisionSd: 0.18,
    decimals: 2,
    twelveMonthRate: true,
    institutions: BOTH,
  },
  {
    id: 'inflation_expectations',
    label: 'Inflation expectations, 5 years',
    unit: '%',
    definition:
      'Where surveys and swaps put inflation five years out. If this drifts ' +
      'from the target, the anchor is slipping and policy has a much harder job.',
    meaning:
      'A rise means people are starting to doubt the objective will be met, ' +
      'which makes inflation far more expensive to bring back down; a fall ' +
      'means the anchor is holding.',
    read: (latent) => latent.expectedInflationLong,
    category: 'survey',
    publicationLagMeetings: 0,
    revisionLagMeetings: 0,
    baseNoiseSd: 0.22,
    baseRevisionSd: 0,
    decimals: 2,
    institutions: BOTH,
  },
  {
    id: 'inflation_expectations_1y',
    label: 'Inflation expectations, 1 year',
    unit: '%',
    definition:
      'Where households, firms and markets expect prices to be a year from now. ' +
      'This is the number the policy rate is deflated by, so it decides whether ' +
      'a given nominal rate is actually tight or loose.',
    meaning:
      'A rise eats into your real rate: the same nominal rate becomes looser ' +
      'policy. A fall does the reverse. Read it against your own decision — a ' +
      'rise here larger than your hike means you eased.',
    read: (latent) => latent.expectedInflationShort,
    category: 'survey',
    publicationLagMeetings: 0,
    revisionLagMeetings: 0,
    baseNoiseSd: 0.3,
    baseRevisionSd: 0,
    decimals: 2,
    institutions: BOTH,
  },
  {
    // Published only where the anchor's strength is the question
    // (`Scenario.uncertainAnchor`, QUESTIONS #39), and only through
    // `anchorObservation` — no institution carries it by default, so every
    // other mandate's dashboard is what it was.
    id: 'expectations_anchor',
    label: 'The anchor',
    unit: '/100',
    definition:
      'How firmly people believe inflation will come back to the objective, ' +
      'whatever it prints today. 100 is unshakeable; under 50, expectations ' +
      'are following the prices instead of the objective.',
    meaning:
      'Holding: an energy shock can be looked through. Falling: wages start ' +
      'to chase prices, and waiting becomes the expensive choice.',
    read: (latent) => latent.anchoring * 100,
    category: 'survey',
    publicationLagMeetings: 0,
    revisionLagMeetings: 0,
    baseNoiseSd: 0,
    baseRevisionSd: 0,
    decimals: 0,
    institutions: [],
  },
  {
    id: 'neutral_rate_estimate',
    label: 'Neutral real rate, staff estimate',
    unit: '%',
    definition:
      'The real interest rate that neither stimulates nor restrains the economy. ' +
      'It cannot be observed, only estimated, and the estimate carries a wide ' +
      'error band — which is why the line between tight and loose policy is ' +
      'never as sharp as it looks.',
    meaning:
      'A higher estimate means it takes a higher real rate to restrain the ' +
      'economy, so the same policy is doing less than you thought; a lower ' +
      'one means the reverse. It moves rarely, and the error band never goes ' +
      'away.',
    read: (latent) => latent.neutralRealRate,
    category: 'internal_estimate',
    publicationLagMeetings: 0,
    revisionLagMeetings: 0,
    // Wide on purpose. Published r* estimates disagree by more than this.
    baseNoiseSd: 0.35,
    baseRevisionSd: 0,
    decimals: 2,
    institutions: BOTH,
    persistentError: true,
  },
  {
    id: 'wage_growth',
    label: 'Wage growth',
    unit: '% y/y',
    definition:
      'Negotiated and actual compensation growth. Wages above productivity ' +
      'plus target inflation put persistent pressure on core prices.',
    meaning:
      'A rise means labour costs are pushing on prices from the inside, which ' +
      'is the kind of inflation policy can actually address; a fall means ' +
      'that pressure is draining away.',
    read: (latent) => latent.wageGrowth,
    category: 'official_statistic',
    publicationLagMeetings: 2,
    revisionLagMeetings: 2,
    baseNoiseSd: 0.4,
    baseRevisionSd: 0.35,
    decimals: 2,
    institutions: BOTH,
  },
  {
    id: 'import_prices',
    label: 'Import prices',
    unit: '% y/y',
    definition:
      'Prices of imported goods at the border. The main route by which the ' +
      'exchange rate and world commodity prices reach domestic inflation.',
    meaning:
      'A rise means world costs or a weaker currency are pushing prices up ' +
      'from outside the economy; a fall means the reverse. Policy has little ' +
      'grip here — read it as a supply signal rather than something to fight.',
    read: (latent) => latent.importPriceInflation,
    category: 'official_statistic',
    publicationLagMeetings: 1,
    revisionLagMeetings: 0,
    baseNoiseSd: 0.8,
    baseRevisionSd: 0.5,
    decimals: 1,
    institutions: BOTH,
  },

  // ---- Labour -------------------------------------------------------------
  {
    id: 'unemployment',
    label: 'Unemployment rate',
    unit: '%',
    definition:
      'Share of the labour force without work and looking for it. Slow to ' +
      'turn, which is why it lags the output cycle by several quarters.',
    meaning:
      'A rise means slack is opening and the labour half of the mandate is ' +
      'deteriorating; a fall means a tightening labour market that will ' +
      'eventually show up in wages and prices.',
    read: (latent) => latent.unemployment,
    category: 'official_statistic',
    publicationLagMeetings: 1,
    revisionLagMeetings: 1,
    baseNoiseSd: 0.15,
    baseRevisionSd: 0.12,
    decimals: 2,
    institutions: BOTH,
  },
  {
    id: 'employment_growth',
    label: 'Employment growth',
    unit: '% y/y',
    definition:
      'Change in the number of people employed against a year earlier. ' +
      'Published fast and revised heavily: the first print is the least ' +
      'reliable number here.',
    meaning:
      'A rise means hiring is accelerating; a fall means it is stalling. It ' +
      'arrives fast and is revised heavily, so treat the first print with ' +
      'suspicion.',
    read: (latent) => latent.employmentMomentum,
    category: 'official_statistic',
    publicationLagMeetings: 0,
    revisionLagMeetings: 2,
    baseNoiseSd: 0.55,
    baseRevisionSd: 0.7,
    decimals: 2,
    institutions: BOTH,
  },

  // ---- Growth -------------------------------------------------------------
  {
    id: 'real_growth',
    label: 'Real output growth',
    unit: '% annualised',
    definition:
      'Growth of real output. Published with a long lag and revised for years ' +
      'afterwards, so the current quarter is always a guess.',
    meaning:
      'A rise means the economy is expanding faster; a fall means it is ' +
      'slowing. It arrives so late, and is revised so much, that it usually ' +
      'only confirms what faster series told you meetings ago.',
    read: (latent) => latent.realGrowth,
    category: 'official_statistic',
    publicationLagMeetings: 2,
    revisionLagMeetings: 3,
    baseNoiseSd: 0.7,
    baseRevisionSd: 0.6,
    decimals: 2,
    institutions: BOTH,
  },
  {
    id: 'output_gap_estimate',
    label: 'Output gap estimate',
    unit: '% of potential',
    definition:
      'Staff estimate of output relative to potential. Potential output is not ' +
      'observed, so this is inferred, not measured: treat it as the least ' +
      'reliable number on the table.',
    meaning:
      'A positive and rising reading means demand is outrunning what the ' +
      'economy can supply, which pushes prices up; a negative one means spare ' +
      'capacity dragging them down. It is inferred rather than measured, so a ' +
      'small reading is close to no information at all.',
    read: (latent) => latent.outputGap,
    category: 'internal_estimate',
    publicationLagMeetings: 2,
    revisionLagMeetings: 3,
    baseNoiseSd: 1.1,
    baseRevisionSd: 0.9,
    decimals: 2,
    institutions: BOTH,
  },
  {
    id: 'consumer_confidence',
    label: 'Consumer confidence',
    unit: 'index',
    definition:
      `Survey of household sentiment, centred on ${CONFIDENCE_CENTRE}. Timely ` +
      'and forward-looking, but noisy and prone to reacting to headlines ' +
      'rather than conditions.',
    meaning:
      'A rise means households intend to spend more, supporting demand before ' +
      'any statistic records it; a fall warns of a slowdown ahead of the ' +
      'official data.',
    read: (latent) =>
      CONFIDENCE_CENTRE + latent.confidenceShock * 8 + latent.outputGap * 3,
    category: 'survey',
    publicationLagMeetings: 0,
    revisionLagMeetings: 0,
    baseNoiseSd: 2.5,
    baseRevisionSd: 0,
    decimals: 1,
    institutions: BOTH,
  },
  {
    id: 'credibility_index',
    // Named for the instrument that produces it. Both institutions run a
    // Survey of Professional Forecasters that asks very nearly this question,
    // so "institutional credibility" named the quantity and left the reader
    // with no idea who was being asked or how often.
    label: "Credibility, forecasters' survey",
    unit: 'index',
    definition:
      'Survey of forecasters and market participants on whether this ' +
      'institution will do what it says. It is the exchange rate between ' +
      'your words and their effect: every announcement is discounted by it.',
    meaning:
      'A rise means promises about the rate path move expectations and ' +
      'market prices more; a fall means the same words do less. Keeping a ' +
      'published promise builds it, breaking or quietly rewriting one costs ' +
      `it. Below ${THRESHOLDS.dismissal.watchCredibility} the institution is ` +
      `considered damaged, and a collapse held below ` +
      `${THRESHOLDS.dismissal.failCredibility} for ` +
      `${THRESHOLDS.dismissal.meetingsToFail} consecutive meetings ends the ` +
      'mandate. Forgiving difficulties move both of those bars further out.',
    read: (latent) => latent.credibility,
    category: 'survey',
    publicationLagMeetings: 0,
    revisionLagMeetings: 0,
    baseNoiseSd: 2.0,
    baseRevisionSd: 0,
    decimals: 0,
    institutions: BOTH,
  },

  // ---- Policy and markets. Observed exactly: these are prices. ------------
  {
    id: 'public_approval',
    // Likewise: both institutions are polled on public trust — and the
    // distinction from the line above is that one asks people who forecast
    // the economy and the other asks people who live in it.
    label: 'Public trust, household survey',
    unit: 'index',
    definition:
      'How the public rates the institution. Distinct from credibility, which ' +
      'is what forecasters and markets think: the public judges the prices ' +
      'and the jobs they live with, not whether a promise about the rate path ' +
      'was kept.',
    meaning:
      'It rises when inflation is close to the objective and people are in ' +
      'work, and falls when either slips — and it feels headline inflation, ' +
      'not core. It buys nothing mechanically and can be ignored for a whole ' +
      'mandate, which is exactly why watching it climb is the clearest signal ' +
      'that the mandate is going well rather than merely not going wrong.',
    read: (latent) => latent.publicTrust,
    category: 'survey',
    publicationLagMeetings: 0,
    revisionLagMeetings: 0,
    baseNoiseSd: 3.0,
    baseRevisionSd: 0,
    decimals: 0,
    institutions: BOTH,
  },
  {
    id: 'policy_rate',
    label: 'Policy rate',
    unit: '%',
    definition: 'The rate currently in force, as set by this committee.',
    meaning:
      'Raising it tightens and lowering it loosens — but only relative to ' +
      'expected inflation. The nominal level on its own tells you nothing ' +
      'about whether policy is tight or loose.',
    read: (latent) => latent.policyRate,
    category: 'market_data',
    publicationLagMeetings: 0,
    revisionLagMeetings: 0,
    baseNoiseSd: 0,
    baseRevisionSd: 0,
    decimals: 2,
    institutions: BOTH,
  },
  {
    id: 'market_expected_rate',
    label: 'Market-implied rate, 1 year',
    unit: '%',
    definition:
      'The policy rate markets price roughly a year out. The gap against the ' +
      'current rate is what markets think this committee will do next.',
    meaning:
      'Above the current rate, markets expect you to tighten; below it, to ' +
      'ease. Meeting that path costs nothing; departing from it moves ' +
      'financial conditions the same day.',
    read: (latent) => latent.marketExpectedRate,
    category: 'market_data',
    publicationLagMeetings: 0,
    revisionLagMeetings: 0,
    baseNoiseSd: 0,
    baseRevisionSd: 0,
    decimals: 2,
    institutions: BOTH,
  },
  {
    id: 'long_rate',
    label: 'Ten-year government yield',
    unit: '%',
    definition:
      'The yield on ten-year government debt: the expected average policy ' +
      'rate over the decade, plus a term premium for bearing the risk of ' +
      'being wrong about it.',
    meaning:
      'A rise means borrowing costs are rising for everyone who does not ' +
      'borrow overnight — mortgages, corporate debt, the government itself. ' +
      'It can rise because you are expected to tighten, or because the ' +
      'premium for holding duration has widened, and those are very ' +
      'different problems.',
    // A pure function of state the engine already computes: the expected path
    // out to a year, an inflation-expectations component beyond it, and the
    // term premium that is already a latent variable in its own right. No new
    // dynamics — there is nothing here the model was not already tracking.
    read: (latent) =>
      0.6 * latent.marketExpectedRate +
      0.4 * (latent.expectedInflationLong + latent.neutralRealRate) +
      latent.termPremium,
    category: 'market_data',
    publicationLagMeetings: 0,
    revisionLagMeetings: 0,
    baseNoiseSd: 0,
    baseRevisionSd: 0,
    decimals: 2,
    institutions: BOTH,
  },
  {
    id: 'equity_index',
    // A broad equity index, named for what it is.
    //
    // It used to carry an invented brand — "Meridian 400" — which is a name
    // this game has no business teaching anyone. Every other series here is a
    // real macroeconomic concept a reader can look up afterwards, and an
    // index of listed shares is one too; giving it a made-up ticker was the
    // one place the interface asked the player to learn a fiction.
    label: 'Broad equity index',
    unit: 'index',
    definition:
      `A capitalisation-weighted index of listed shares, rebased to ` +
      `${EQUITY_BASE} at fair value in a neutral economy. It is a price, so ` +
      'it is observed exactly and moves the instant anything changes.',
    meaning:
      'It rises when valuations are rich, activity is strong and financing is ' +
      'cheap; it falls hardest when credit spreads widen, because that is ' +
      'both the cost of capital and the market saying it doubts the future. ' +
      'The fastest thing on this table, and the least patient.',
    // Derived, deterministically, from four things the engine already tracks:
    // where valuations sit against fundamentals, how the real economy is
    // doing, what capital costs, and how frightened the market is. It carries
    // no state of its own and cannot drift from the economy underneath it.
    //
    // Each factor is floored at EQUITY.floor. Linear factors cross zero in a
    // deep enough slump — 1929's output gap and spreads take two of them there
    // — and a product of two negative factors is a *positive* price: the index
    // printed 0, then "gains Infinity % on the quarter" in the press. A price
    // of listed shares cannot reach zero, so the floor is the model admitting
    // its own range rather than a tuning. Inside that range nothing moves.
    read: (latent) =>
      EQUITY_BASE *
      Math.max(EQUITY.floor, 1 + latent.assetPricePressure / 100) *
      Math.max(EQUITY.floor, 1 + EQUITY.outputGap * latent.outputGap) *
      Math.max(EQUITY.floor, 1 - EQUITY.creditSpread * Math.max(0, latent.creditSpread - SPREADS.base)) *
      Math.max(EQUITY.floor, 1 - EQUITY.volatility * Math.max(0, latent.marketVolatility - VOLATILITY.base)),
    category: 'market_data',
    publicationLagMeetings: 0,
    revisionLagMeetings: 0,
    baseNoiseSd: 0,
    baseRevisionSd: 0,
    decimals: 0,
    institutions: BOTH,
  },
  {
    id: 'market_volatility',
    // Named for the instrument it is. Both institutions have one — the
    // volatility index of their own equity market — and "market volatility"
    // named a quantity rather than a measure of it.
    label: 'Implied volatility index',
    unit: 'index',
    definition:
      `Implied volatility priced into equity index options. It sits near ` +
      `${VOLATILITY.base} ` +
      'in a calm market with no geopolitical risk priced in, and rises from ' +
      'there. The one series that reacts to a decision on the day it is taken, ' +
      'before any statistic can.',
    meaning:
      'A rise means the decision landed differently from what markets had ' +
      'priced, or that risk is building; a fall means they were expecting it. ' +
      'Surprising markets is not automatically a mistake, but it is never free.',
    read: (latent) => latent.marketVolatility,
    category: 'market_data',
    publicationLagMeetings: 0,
    revisionLagMeetings: 0,
    baseNoiseSd: 0,
    baseRevisionSd: 0,
    decimals: 1,
    institutions: BOTH,
  },
  {
    id: 'credit_spread',
    label: 'Corporate credit spread',
    unit: 'pp',
    definition:
      'Yield premium on corporate credit over the risk-free curve. Widens ' +
      'early in a downturn, which makes it one of the fastest warning signals.',
    meaning:
      'A rise means lenders are charging more for risk, tightening conditions ' +
      'without you deciding anything; a fall means credit is flowing more ' +
      'freely. It moves before any statistic does.',
    read: (latent) => latent.creditSpread,
    category: 'market_data',
    publicationLagMeetings: 0,
    revisionLagMeetings: 0,
    baseNoiseSd: 0,
    baseRevisionSd: 0,
    decimals: 2,
    institutions: BOTH,
  },
  {
    id: 'exchange_rate',
    label: 'Effective exchange rate',
    unit: 'index',
    definition:
      `Trade-weighted value of the currency; ${EXCHANGE.baseline} is the ` +
      'baseline. A stronger currency lowers import prices and tightens ' +
      'conditions for exporters.',
    meaning:
      'A rise means a stronger currency: cheaper imports, lower inflation, ' +
      'and a harder time for exporters. A fall does the reverse.',
    read: (latent) => latent.exchangeRate,
    category: 'market_data',
    publicationLagMeetings: 0,
    revisionLagMeetings: 0,
    baseNoiseSd: 0,
    baseRevisionSd: 0,
    decimals: 1,
    institutions: BOTH,
  },
  {
    id: 'asset_valuation',
    label: 'Asset valuation pressure',
    unit: 'index',
    definition:
      `Housing and equity valuations relative to fundamentals; ${FAIR_VALUE} is ` +
      'fair value. Sustained positive readings are where future financial ' +
      'stress is built.',
    meaning:
      'A rise means housing and equities are getting expensive relative to ' +
      'fundamentals, storing up financial stress for later; a fall means that ' +
      'pressure unwinding, sometimes painfully.',
    read: (latent) => latent.assetPricePressure,
    category: 'market_data',
    publicationLagMeetings: 0,
    revisionLagMeetings: 0,
    baseNoiseSd: 0,
    baseRevisionSd: 0,
    decimals: 1,
    institutions: BOTH,
  },
  {
    id: 'balance_sheet',
    label: 'Balance sheet',
    unit: '% of GDP',
    definition: "The institution's own holdings, published by the institution itself.",
    meaning:
      'A rise means holding more assets, which supports markets and eases ' +
      'conditions beyond what the policy rate does; a fall means the reverse.',
    read: (latent) => latent.balanceSheet,
    category: 'official_statistic',
    publicationLagMeetings: 0,
    revisionLagMeetings: 0,
    baseNoiseSd: 0,
    baseRevisionSd: 0,
    decimals: 1,
    institutions: BOTH,
  },

  // ---- Banking and transmission -------------------------------------------
  {
    id: 'bank_stress_proxy',
    label: 'Banking system stress',
    unit: 'index',
    definition:
      'Supervisory composite of liquidity, capital and funding conditions. ' +
      'Assembled from returns that reach the supervisor with a lag.',
    meaning:
      'A rise means banks are under strain and may pull back lending, which ' +
      'tightens conditions sharply and unpredictably. Readings above ' +
      `${STRESS_PENALTY_FLOOR} count against your financial stability record; ` +
      `supervisors start warning near ${THRESHOLDS.bankingCrisis.watchStress}, ` +
      `and a systemic crisis becomes possible as it approaches ` +
      `${THRESHOLDS.bankingCrisis.failStress} and stays there. Forgiving ` +
      'difficulties move both of those bars further out. This is the fastest ' +
      'route to ending a mandate early.',
    read: (latent) => latent.bankingStress,
    category: 'internal_estimate',
    publicationLagMeetings: 1,
    revisionLagMeetings: 1,
    baseNoiseSd: 3.5,
    baseRevisionSd: 2.5,
    decimals: 1,
    institutions: BOTH,
  },
  {
    id: 'fragmentation_spread',
    label: 'Sovereign fragmentation spread',
    unit: 'bp',
    definition:
      'Spread between the widest and narrowest euro-area sovereign yields. A ' +
      'market price, so it is exact — and it decides how much of the policy ' +
      'rate actually reaches the whole currency area.',
    meaning:
      'A rise means the policy rate is reaching some parts of the currency ' +
      'area and not others, so the same decision does less work overall; a ' +
      'fall means transmission is even.',
    read: (latent) => latent.fragmentation,
    category: 'market_data',
    publicationLagMeetings: 0,
    revisionLagMeetings: 0,
    baseNoiseSd: 0,
    baseRevisionSd: 0,
    decimals: 0,
    institutions: ['ecb'],
  },
  {
    id: 'regional_bank_stress',
    label: 'Regional banking stress',
    unit: 'index',
    definition:
      'Supervisory composite for regional and mid-sized lenders, where duration ' +
      'losses and deposit flight concentrate. An estimate, not a market price.',
    meaning:
      'A rise means smaller lenders are absorbing losses from the speed of ' +
      'your tightening; a fall means they are recovering. Here the speed of ' +
      'your moves matters more than their level.',
    read: (latent) => latent.fragmentation,
    category: 'internal_estimate',
    publicationLagMeetings: 1,
    revisionLagMeetings: 1,
    baseNoiseSd: 3.0,
    baseRevisionSd: 2.2,
    decimals: 1,
    institutions: ['fed'],
  },
]

const SERIES_BY_ID = new Map<SeriesId, SeriesDefinition>(
  SERIES.map((series) => [series.id, series]),
)

export function getSeries(id: SeriesId): SeriesDefinition | undefined {
  return SERIES_BY_ID.get(id)
}

/** Series published for a given institution. */
export function seriesFor(institution: Institution): readonly SeriesDefinition[] {
  return SERIES.filter((series) => series.institutions.includes(institution))
}

/** Series that get a fan chart in the Staff Forecasts panel. */
export const FORECAST_SERIES: readonly SeriesId[] = [
  'headline_inflation',
  'unemployment',
  'output_gap_estimate',
]
