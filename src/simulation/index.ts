/**
 * Public API of the simulation engine.
 *
 * This module is framework-independent by contract: nothing under
 * src/simulation/ imports React, touches the DOM, or makes a network call.
 * The interface layer talks to the engine only through what is exported here.
 */

export { SCORING_VERSION, SIMULATION_VERSION } from './version.ts'

export type * from './types/index.ts'

export {
  createPrng,
  hashGaussian,
  hashSeed,
  hashUnit,
  restorePrng,
  type Prng,
  type PrngState,
} from './rng/prng.ts'

// ---- Configuration (read-only; the UI reads labels and bounds from here) ---
export {
  DIFFICULTIES,
  getDifficulty,
  meetsDifficulty,
  type DifficultyConfig,
} from './config/difficulty.ts'
export {
  INSTITUTIONS,
  getInstitution,
  type InstitutionConfig,
} from './config/institutions.ts'
export {
  COMMUNICATION_AVAILABILITY,
  INSTRUMENTS,
  POLICY_RATE_FLOOR,
  availableInstruments,
  getInstrument,
  getInstrumentRange,
  setsStandingLevel,
  standingLevel,
} from './config/instruments.ts'
export { LATENT_BOUNDS, isWithinBounds } from './config/bounds.ts'
export {
  DT,
  LAG_KERNEL_LENGTH,
  MEETINGS_PER_YEAR,
  MEETING_COUNT,
  SUBSTEPS_PER_MEETING,
  YEARS_PER_MEETING,
} from './config/time.ts'
export { BANKED, MAX_SCORE, SCORE_WEIGHTS } from './config/scoring.ts'
export { TENURE } from './config/tenure.ts'
export { latestPublished, publishedView } from './explain/published.ts'
export {
  OPENING,
  arrivalOf,
  arrivalsAt,
  elementsAt,
  hasArrived,
  inOpening,
  type OpeningElement,
} from './opening/opening.ts'
export { FISCAL } from './config/model.ts'
export { fanReference, livingFan } from './policy/livingFan.ts'
export type { LivingBand, LivingFan } from './policy/livingFan.ts'
export {
  GUIDANCE_DELIVERY_TOLERANCE,
  GUIDANCE_HORIZON_MEETINGS,
  THRESHOLDS,
} from './config/thresholds.ts'
// The two blocks the Policy Desk's guidance preview is derived from, so the
// estimate the player is shown cannot drift from the mechanism behind it.
// `INSTITUTIONAL` joins them for the promise ledger: what a broken promise
// costs on screen has to be the number the dynamics actually charge.
export { COMMUNICATION, EXPECTATIONS, INSTITUTIONAL, VOLATILITY } from './config/model.ts'
export {
  CALL_HORIZON,
  allCallTerms,
  callStake,
  callTerms,
  settleCall,
  type CallBand,
  type CallOutcome,
  type CallTerms,
  type ForecastCall,
} from './policy/forecastCall.ts'
export { readTempo, decisiveMeetingOf, type MeetingTempo } from './meeting/tempo.ts'

// ---- Engine ---------------------------------------------------------------
export {
  createInitialState,
  createRunConfig,
  effectivePolicyRate,
  runSeedString,
} from './engine/initialState.ts'
export { advanceTrueState } from './engine/advanceTrueState.ts'
export {
  applyPolicyPackage,
  detectContradictions,
  validatePolicyPackage,
  type PolicyApplication,
} from './engine/applyPolicyPackage.ts'
export {
  financialConditionsIndex,
  purchaseEffectiveness,
  realPolicyRate,
  realRateGap,
  taylorBenchmark,
  transmissionEfficiency,
  unemploymentGap,
} from './engine/indices.ts'
export { buildLagKernel } from './engine/lags.ts'

// ---- Events ---------------------------------------------------------------
export { EVENT_CATALOG, isMajorEvent } from './events/catalog.ts'
export { buildEventContext, eligibleEvents, resolveEvent } from './events/resolveEvent.ts'
export { revealedDispatches, type RevealedDispatch } from './events/dispatches.ts'

// ---- Observation ----------------------------------------------------------
export { generateObservation } from './observation/generateObservation.ts'
export { EQUITY_BASE, FORECAST_SERIES, SERIES, getSeries, seriesFor } from './observation/series.ts'
export {
  LIVE_SERIES,
  buildIntervalFrames,
  calendarLabel,
  type IntervalDispatch,
  type IntervalFrame,
} from './observation/interval.ts'
export { diagnoseShock } from './observation/diagnose.ts'
export { isUnlocked, unlockedAt } from './observation/unlock.ts'
export {
  observeMembers,
  type AreaObservation,
  type MemberObservation,
} from './observation/memberObservation.ts'
export {
  MEMBERS,
  MEMBER_DYNAMICS,
  getMember,
  type MemberId,
  type MemberProfile,
} from './config/members.ts'
export {
  dispersion,
  memberLevel,
  memberTransmission,
} from './engine/members.ts'
export {
  readStance,
  readStanceChange,
  stanceAfterMove,
  type StanceChange,
  type StanceLabel,
  type StanceReading,
} from './observation/stance.ts'

// ---- Policy ---------------------------------------------------------------
export {
  PROJECTION_HORIZON,
  projectPackage,
  projectPath,
  holdForecastShift,
  eventForecastPart,
  type HoldShift,
  projectSeries,
  projectionTarget,
  type PackageProjection,
  type ProjectedSeries,
} from './policy/projection.ts'
export { FORECAST_DRIFT, FORECAST_MISS, forecastDrift, forecastMiss } from './config/forecastBand.ts'
export { drawnDrift, driftAt, DRAWN_HORIZON, type DrawnDrift } from './policy/drawnDrift.ts'
export {
  projectInstrument,
  type InstrumentEffect,
  type InstrumentEffectLine,
} from './policy/instrumentEffect.ts'
export {
  committeeAgrees,
  committeeViews,
} from './policy/staffRule.ts'
export {
  chairMoveOf,
  committeeVote,
  type Ballot,
  type CommitteeVote,
} from './policy/committeeVote.ts'
export {
  staffRecommendation,
  type CommitteeView,
  type StaffRecommendation,
} from './policy/staffRule.ts'

// ---- The doctrines ---------------------------------------------------------
export {
  DOCTRINES,
  doctrineContext,
  doctrineViews,
  getDoctrine,
  type Doctrine,
  type DoctrineContext,
  type DoctrineId,
  type DoctrineView,
} from './doctrines/doctrines.ts'
export {
  openDebate,
  type Debate,
  type DoctrineSpeaker,
} from './doctrines/debate.ts'

// ---- Historical scenarios --------------------------------------------------
export {
  SCENARIOS,
  getScenario,
  instrumentRangesFor,
  inflationTargetFor,
  measurementRegime,
  rateInstrumentLabel,
  sustainableRateFor,
  mandateSummaryFor,
  meetingLabel,
  thresholdsFor,
  scenarioOf,
  anchorFragilityOf,
} from './scenarios/scenarios.ts'
export { VOLCKER_1979 } from './scenarios/volcker.ts'
export { goldFloorAt, goldLabel } from './scenarios/goldStandard.ts'
export { isScheduledMajor } from './scenarios/scheduled.ts'
export {
  DEMAND_THRESHOLDS,
  demandConsequences,
  politicalDemand,
} from './politics/demands.ts'
export type { DemandResponse, PoliticalDemand } from './politics/demands.ts'
export type {
  OperatingProcedure,
  Scenario,
  ScenarioEvent,
  ScenarioId,
  ScenarioMeeting,
} from './types/scenario.ts'

// ---- The counterfactual ----------------------------------------------------
export {
  FROZEN_LABEL,
  advanceArm,
  attribute,
  withoutGroup,
  type FrozenSet,
  type SeriesAttribution,
} from './counterfactual/counterfactual.ts'

// ---- The press ------------------------------------------------------------
export {
  decisionFrontPages,
  type DecisionSummary,
  type FrontPage,
  type Stance,
} from './press/frontPage.ts'
export {
  buildPressPage,
  type PressDesk,
  type PressPage,
  type PressStory,
  type Prominence,
} from './press/pressPage.ts'

// ---- Scoring --------------------------------------------------------------
export { calculateScore, scoreBucketKey } from './scoring/calculateScore.ts'
// The score. There is one — see the file's own argument.
export { theScore, type TheScore } from './scoring/theScore.ts'
export { PLEDGE_BAND, pledgeOf, pledgeStakes, settlePledge, type PledgeVerdict, type SettledPledge } from './scoring/pledge.ts'
export { bankLedger, type MeetingBank } from './scoring/banked.ts'
export { type Cheer, type CheerKind } from './explain/cheers.ts'
// How long a mandate lasts, said once. See the file: two screens were quoting
// lengths from two different dead structures.
export {
  difficultyLength,
  isTutorial,
  tenureSentence,
  termOfOffice,
} from './explain/tenureCopy.ts'
// What the player is trying to do, in five lines. Direction, never decisions.
export {
  aimLine,
  lagInMeetings,
  orientation,
  type OrientationPoint,
} from './explain/orientation.ts'
// The bulletin that takes the screen. Majors and the critical only — see the
// file for why the gating is on transitions rather than on states.
export {
  readBulletin,
  type Bulletin,
  type BulletinKind,
  type BulletinReading,
} from './explain/bulletin.ts'
export {
  tutorialExhausted,
  tutorialProgress,
  type TutorialProgress,
} from './scoring/tutorialGoal.ts'
export { endingGauges, evaluateEndConditions, type EndingGauge, type EndingPart } from './scoring/endConditions.ts'

// ---- Replay ---------------------------------------------------------------
export {
  configFromLog,
  decodeDecisionLog,
  encodeChallenge,
  encodeDecisionLog,
  type DecisionLog,
  type DecisionLogEntry,
  type DecodeResult,
} from './replay/decisionLog.ts'
export {
  playRun,
  rehearseMeeting,
  replayRun,
  startRun,
  submitMeeting,
  type MeetingResult,
  type ReplayResult,
  type RunSession,
} from './replay/replayRun.ts'

export * from './config/tenure.ts'
export { EFFECT_GAIN } from './config/amplification.ts'
export * from './scoring/banked.ts'
export * from './explain/whyInflation.ts'
export * from './explain/indicators.ts'
export * from './explain/liveShocks.ts'
export * from './explain/ranks.ts'
export * from './explain/mandate.ts'

// The euro-area campaign (docs/EURO.md).
export {
  LADDER,
  LAUNCH_ARCHITECTURE,
  LEVERS,
  ENGINE_LEVERS,
  LEVER_MAX,
  MONETARY_UNION,
  NO_ARCHITECTURE,
  effectsOf,
  encodeArchitecture,
  decodeArchitecture,
  ladderPosition,
  ladderShown,
  rungOf,
  sovereigntyCost,
  withLever,
} from './euro/architecture.ts'
export type { Architecture, Lever, Rung } from './euro/architecture.ts'
export { putToCouncil, creditorPosition, QUALIFIED_MAJORITY } from './euro/council.ts'
export type { CouncilResult, Vote } from './euro/council.ts'
export {
  CHAPTERS,
  STRAIN_SPREAD,
  campaignFigures,
  chapterOfScenario,
  getChapter,
} from './euro/campaign.ts'
export type { CampaignFigures, Chapter, ChapterId } from './euro/campaign.ts'
export {
  HISTORY_MEMBERS,
  HISTORICAL_SHOCKS,
  FIRST_YEAR,
  LAST_YEAR,
  runHistory,
  inForce,
  memberPath,
} from './euro/history.ts'
export type { HistoryOutcome, HistoryMemberId, HistoryChoices, AreaYear, MemberYear } from './euro/history.ts'
export { HISTORICAL_CHOICES, REFERENCE_STRATEGIES, finalSovereignty, verdict } from './euro/strategies.ts'
export { BORN_OF, TREATY_TABLES, choicesFrom, eraEnd, newAtTable, onTheTable, signable, withinOneStep } from './euro/tables.ts'
export type { TableDecision, TreatyTable } from './euro/tables.ts'
export { eraPreview, tableAdvice, tableHelp } from './euro/tutor.ts'
export type { EraPreview, EraReading, TableAdvice } from './euro/tutor.ts'
export { lessonsOf, ownRate } from './euro/lessons.ts'
export type { Lesson, LessonId } from './euro/lessons.ts'
export { economicChain, lessonsInChain, refusalLink } from './euro/causes.ts'
export { cardOwnOutlook, fateNote, historyLosses, swingCause, refusalLine, refusalsOf, refusedCards, stoodKey, choiceLine, countedChoices, crisisFork, departuresFromHistory, forkFigure, historyMomentTieBack, historyTieBacks, immediateLines, keyLine, ledgerOf, momentTieBack, outlookOf, priceOf, riskLine, roundedParts, wholePoints, wholeRows, tiedBackLines, upsideLine, viewOfDecision, wordsOn } from './euro/consequences.ts'
export type { CrisisFork, Departure, Departures, ImmediateLine, Outlook, RefusalLine, TiedLine } from './euro/consequences.ts'
export { foundingLessons, tradeTheory } from './euro/foundingLessons.ts'
export type { FoundingLesson, FoundingLessonId } from './euro/foundingLessons.ts'
export type { Link } from './euro/causes.ts'
export { ADVISERS, treatyDebate } from './euro/advisers.ts'
export type { DebateContext, DebateLine } from './euro/advisers.ts'
export { tutorAdvice } from './policy/tutor.ts'
export type { TutorAdvice } from './policy/tutor.ts'
export { promiseHorizon } from './config/promiseHorizon.ts'
export { remedyFor, type Remedy } from './policy/remedy.ts'
export {
  toolOffers,
  decisiveFork,
  PREVIEW_MEETINGS,
  type ToolOffer,
  type ToolEffect,
  type OfferId,
  type DecisiveFork,
  type ForkOption,
  type ForkOptionId,
} from './policy/toolOffers.ts'
export { readSeries } from './counterfactual/counterfactual.ts'
export {
  BAND_CHAPTERS,
  adviserStory,
  FORCED_PENALTY,
  SUSTAINABLE_UNEMPLOYMENT,
  bandAdvice,
  bandHelp,
  bandPressure,
  bandScore,
  isBandOver,
  runBand,
  startBand,
  cornersOf,
  REALIGNMENT,
  pressureParts,
  stepBand,
} from './euro/band.ts'
export type { BandAction, BandChapter, BandChapterId, BandDecision, BandRun, BandState, Corners } from './euro/band.ts'
export { DOWNTURN_GAP, policyMix, policyMixLine } from './euro/policyMix.ts'
export type { BudgetStance, MemberMix, PolicyMix } from './euro/policyMix.ts'
export { FUTURE_FIRST, FUTURE_LAST, futureEvents, futureShocks, readFuture, runFuture, withInvestmentPlan } from './euro/future.ts'
export type { FutureEpisode, FutureEvent, FutureReading } from './euro/future.ts'
export { admissionCard } from './euro/admission.ts'
export type { AdmissionCard, Criterion } from './euro/admission.ts'
export { admissionGain } from './euro/strategies.ts'
export { rodrik, rodrikLine } from './euro/rodrik.ts'
export type { RodrikCorner, RodrikReading } from './euro/rodrik.ts'
export { CORE_THRESHOLD, coreAndPeriphery } from './euro/core.ts'
export type { CoreReading } from './euro/core.ts'

// Build Europe (docs/CAMPAGNE-EUROPE.md): support, ratification, the stops.
export {
  POLITIES,
  SUPPORT,
  EXIT_LOW_YEARS,
  BEFORE_MAASTRICHT,
  baseSupport,
  canStayOut,
  crisisWindow,
  playRoad,
  ratificationOdds,
  roadVerdict,
} from './euro/support.ts'
export type {
  CountryOdds,
  Gate,
  CrisisKind,
  CrisisWindow,
  OnRefusal,
  Polity,
  PolityId,
  PolityState,
  Ratification,
  RoadResult,
  RoadStep,
} from './euro/support.ts'
export {
  ERAS,
  MAASTRICHT_START,
  STOPS as EUROPE_STOPS,
  adviserDecision,
  cardAvailable,
  cardsOf,
  cardsOn,
  exitNews,
  momentOf,
  oddsWith,
  premiseHolds,
  weightiestChoices,
  historyDecision,
  historyRecord,
  historyRun,
  titleOf,
  futureOf,
  scoreOfResult,
  nextStop,
  playBy,
  playEurope,
  previewOf,
  quietYears,
  remedies,
  cardGate,
  reopeningOf,
  revoteOffer,
  scoreOfRun,
  scorePartsOf,
  standingOf,
  toggleCard,
  voteAt,
} from './euro/europe.ts'
export type { EraId, EuropeDecision, EuropeRun, EuropeStop, Preview, ReformCard, ScoreParts, StopView, StoryFacts, WeighedChoice } from './euro/europe.ts'
export {
  FOUNDING_MEMBERS,
  FOUNDING_FIRST_YEAR,
  FOUNDING_LAST_YEAR,
  TRADE_LEVELS,
  runFounding,
  foundingVerdict,
  memberAt as foundingMemberAt,
} from './euro/founding.ts'
export type { FoundingId, FoundingOutcome, FoundingPolicy, MoneyRegime, TradeLevel } from './euro/founding.ts'
export {
  FOUNDING_MAX_TENTHS,
  HISTORY_1990,
  foundingRung,
  foundingDepth,
  foundingTenths,
  playFounding,
  FOUNDERS,
  foundingEconomyOf,
} from './euro/foundingRoad.ts'
export type { FoundingMove, FoundingRoad, FoundingStanding } from './euro/foundingRoad.ts'
export { FOUNDING_STOPS, startOf } from './euro/europe.ts'
export type { EuropeResult } from './euro/europe.ts'
export { hearingOutlook, hearingWord, hearingName, councilStrain, type HearingOutlook, type CouncilStrain } from './explain/hearing.ts'
