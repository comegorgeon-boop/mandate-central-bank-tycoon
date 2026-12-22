# Reprise

## WINTER 2026-27 — read this block first (BRIEF.md is the plan)

1. **What it is.** A static, seeded central-bank game: Fed or ECB, three difficulties, seven historical scenarios, a 6-member euro-area model, advisers who debate, survival structure (serve until revoked), one banked score.
2. **What works.** The engine and its guardrails: about 1450 tests, lint/contrast/classes/words/figures/offline checks, determinism, replay, counterfactuals, an advisers' room settled by replay.
3. **What testers say.** "Nobody understands it unless they are an economist", "we don't know where to go", too much text, no feeling of winning, interface not attractive. Someone who *knows* economics was lost on page one: it is the GAME that is unexplained.
4. **What I saw (tools/firstFive.mjs, phone, fed/easy).** Meeting 1 for a newcomer is a 3,900 px page with ~620 words and ~72 figures; after the guide it lands on The Press, not the desk; the reaction screen lists ten market readings; the briefing is ~450 words.
5. **Phase in progress: phase 5, and inside it the ABSOLUTE PRIORITY `docs/CAMPAGNE-EUROPE.md`. See "Now" below.** Order: 0 reprise → 1 mega check (≤3 days) → 2 foundations (progressive complexity, gauges with landing zones, recaps, congratulations, first-five test) → 3 euro-area campaign (the flagship) → 4 propagate → 5 own ideas.
6. **Deadlines.** First playable euro mode deployed ~14 Dec 2026; complete and polished early Jan 2027. If budget runs short, the euro area must be the most advanced.
7. **Sources.** `docs/sources/zone-euro/La_construction_europeenne_V2026.pdf` — the teacher's 50-page handout; READ IN FULL before phase 3 (own-words notes may go in `docs/sources/notes.md`, ignored). Never commit `docs/sources/`; never copy handout text.
8. **Deploy** = `npm run deploy` (wrangler, needs the player's approval) at the end of each phase, after merging to main.
9. **Memory** = this file (state), JOURNAL.md (3 lines per chantier), QUESTIONS.md (decisions taken without waiting, with how to reverse them).
10. **Never**: force push, history rewrite, branch deletion, plugin/MCP install, LLM calls, network in play, invented quotes of real people.

## Now (2026-12-08) — THE PLAYER'S FEEDBACK, START HERE

BRIEF's absolute priority 1 is now **the player's and a friend's feedback** (8 Dec). The sprint is over. Steady pace; the player is back **Friday 11 Dec**; **make the week's limit (from Tue 9:00) last until Saturday** — few agents at a time, only where parallel work really saves time. No questions to the player before Friday.

The plan, in order (JOURNAL 79 for what is done):
1. ~~Merge the round-4 fixes~~ — **deployed bc6452a5** (QUESTIONS #57, #58).
2. **Votes in Build Europe made honest** — **deployed 1d0c0256 (JOURNAL 81, QUESTIONS #59)**. Follow-ups, in order: (a) France's late-1980s boom missing from the founding economy, so history's euro is built on 11/40 seeds from 1950; (b) political union passes at the first ask in 1950 on 36/100 seeds: find what the founding support model lacks; (c) Britain's support-only Brexit (migration channel, Goodwin & Heath 2016). The original item: a failed vote costs support; a revote only if something changed (concession, opt-out, crisis, support up), else wait several years; an absurd measure stays refused; a treaty = each government yes in Council, then its parliament or people ratify (closes QUESTIONS #55's 0 % law that passes at 72 % in a treaty); shown odds match outcomes (measure it). New QUESTIONS entry.
3. **Agency, both modes** (point 1) — **mandate done, deployed 9dcfd5f9 (JOURNAL 80, QUESTIONS #60)**: tool keys, forks at crises, "You"/"Landing" lines. Weak: "Promise the path" shows at most easy meetings; a fork meeting reaches 14 figures on a phone; key/fork labels are not counted by check:words. **Build Europe's agency: deployed d8b0e0c8 (JOURNAL 82, QUESTIONS #61)**: the ledger and its counterfactual arms (`euro/consequences.ts`), the named immediate line on the effect screen, tied-back lines on the years' screens and crisis moments, crisis forks from 1993, a price in words on every key. Weak: 2022 has no real fork; effect/years screens over 13 figures on a phone (they already were); no fork before 1991. The original item: an immediate visible reaction to each decision, later consequences tied back to it by name; bold options shown with price and risk, not greyed; more distinct tools and decisive moments (mandate: meetings 8–13 on easy are "Hold" many times, market nerves rise with nothing to do); amplification raised if still too faint (#54). Design each change in QUESTIONS first.
4. ~~Interface variants~~ — **deployed 05cb06b9**, `?theme=v1|v2|v3`; comparison page https://claude.ai/artifact/4LUaZRinY5bryVNnRtYAp2, player notified. Keep the default until the player chooses.
5. **Tester rounds** by `docs/TESTERS.md` (four fresh profiles, marks defined in advance, exact words in JOURNAL) until every tester gives 9/10 on the interface AND on agency. Run the first after 2 and 3.
6. **Friday's page** (thirty seconds): what changed, the variants to compare, the decisions waiting.

- **Live: 085aeeaa** (main e564a6e; before: fb5572c7, abda2223): tester round 7's fix wave and the on-the-spot fixes (JOURNAL 89).
  - What it holds:
    - the mandate model, #66 (JOURNAL 90): the anchor answers the player; the forecast is the expected path and says what moved it; one measure everywhere; promises judged once;
    - Build Europe, #67 (JOURNAL 91): one arithmetic from the key to the final screen; stakes, not verdicts, on medium; forks that differ; texts for the Europe built.
  - Finish line green; offline clean against the site.
  - **Round 7 (JOURNAL 89): interface 6/6/6/6, able to act 5/5/4/4.**
  - **Now: tester round 8** with four new testers (two at a time), reports in `scratchpad/testers/r8/`. Subagents cannot write REPORT.md: save their final message by hand.
  - **Round 8 done (JOURNAL 92): interface 6/7/6/6, able to act 5/5/4/6.** The weekly limit stopped all work 9–15 Dec.
  - **Deployed 53104fa7 (main 0d16fe6, 16 Dec):** Build Europe after round 8 (#69, JOURNAL 93) and the on-the-spot fixes. Finish line green (1671 tests, words max 63, figures in cap, contrast 1737 lines 0 FAIL, campaign clean); offline clean against the site.
  - **Deployed edcba9b1 (main a2444d3, 18 Dec):** the mandate after round 8 (#68, JOURNAL 94: measurement noise averaged over the twelve-month window, markets answer a surprise, press follows the move, committee words match the ballots, 2010–12 near history) and Build Europe's follow-ups (#69 follow-up, JOURNAL 95). Finish line green: 1693 tests, words max 55, figures in cap, contrast 1739 lines 0 FAIL, campaign clean, orderOnly 40/40 easy; offline clean against the site.
  - **#68 leftovers:** the hearing; the newswire over shock choices; identical crisis bars; promises in the move's direction; "Markets more nervous" after every meeting; scales for nerves and pressure; the title dial's keyboard; result page headline vs core, the after-term year, the empty policy-rate chart; "8.8 → 8.7 worse"; "held" beside closer/further; the interval date on reload. The 9 % natural rate is on for 2010–12 only (Volcker's depression otherwise).
  - **#69 leftovers:** sovereignty weight for majority voting; Britain's 1957 vote; France's late-1980s boom.
  - **Diagnosed (18 Dec), for the next mandate wave:** the easy tutor's order contradicts its own forecast (rounds 7, 8, 9: "Raise the rate by 25 bp" beside "further" on both lines; the novice won by ignoring it). Cause: `policy/tutor.ts` rolls the run forward through `submitMeeting`, events included, so it prepares for shocks the forecast (`projectSeries`, expected path, no future shocks) cannot see. Options: the tutor says why when its move reads "further" ("ready for what is coming"); or the easy forecast shows the tutor's own rollout for its move; or the tutor scores on the expected path (then measure `dev/tutorHold.ts`: following must still win 40/40). Decide in QUESTIONS #70.
  - **Measured (18 Dec, `dev/forecastError.ts`, 12 seeds, holding throughout): the hold forecast's bias, outcome − forecast, 16 meetings ahead.** Core: ecb/medium −0.03, fed/medium −0.12, fed/easy +0.02, but **fed/hard +0.68** (+0.5 from 7 meetings ahead). Unemployment: **+0.48 / +0.53** at medium, +0.35 at hard (the forecast sees too few jobless). The round-9 designer saw a low core forecast on ecb/medium over 64 meetings with an active policy: not reproduced holding from the start; measure from mid-mandate states and with the player moving before deciding. The likely cause on hard: shocks are not mean-zero (supply and energy push prices up), and the forecast assumes none.
  - **Round 9 done (JOURNAL 96): interface 6/6/5/6, able to act 4/4/4/4** — a step back; the mandate's forecast, "Your policy" and static phone meters are not trusted; Build Europe ~6 for the strategist.
  - **Deployed b1719e89 (main ef19474, 19 Dec):** round 9's waves. Mandate #70 (JOURNAL 98): the tutor rolls on the forecast's road and gives its reason ("further" on both lines 83/186 → 21/115 fed, 86/208 → 27/134 ecb; tutorHold 40/40); the forecast carries `FORECAST_DRIFT`, the mean of events to come (unemployment bias ±0.09, fed/hard core +0.65 → +0.28 at 16); Your policy judged against the objective; a folded "Nearest ending" gauge; one market figure per quantity; press varied. Build Europe #71 (JOURNAL 97): 1998's departures carry into 1999; verdicts read at their year naming the choice behind the gap; the record names what the no took; votes name who objects; floats stay floating 1991–98. Finish line green: 1724 tests, words max 55, figures in cap, contrast 1735 lines 0 FAIL (after the deck link's ink), campaign clean, orderOnly 40/40; offline clean against the site.
  - **Leftovers:** #70: "Markets more nervous" and the hero sentence repeating; Volcker's recession depth (14.5 % vs 10.8 %, needs a re-fit); Volcker's score floor (the player's). #71: implausible country figures from the model (Germany 2 % 1952, Italy 15 % 1978); the 2024 last card; support word flicker; debt and 1998 inflation not carried into 1999 (no budgets, no convergence criteria in the founding model).
  - **Measured (19 Dec, `dev/forkSpread.ts`, 8 seeds): the crisis fork's answers (rounds 8–10: "all three show the same bar").** The engine tells "Let markets sort it out" apart every time (e.g. bank stress 45 against 18), but "Lend freely" and "Buy bonds" land on the same figure at most bank and housing crises (18.3/18.3, 13.0/13.0; ECB sovereign: protect = buy), and the bars print no figure (only the aria label). Not reproduced as three equal bars on the designer's seed holding (m9: 14 · 14 · 35). For the next wave: why lending and buying act identically on bank stress, a figure at each bar's end, and a fork where each answer has its own trade-off.
  - **Deployed fcf284bb (main ff21b63, 19 Dec):** between-meetings move on its own row (overlap, round 10); the tutor's reason on the compact banner (QUESTIONS #72); JOURNAL 99. Finish line green: 1726 tests, words quick max 55, figures in cap, contrast 1739 lines 0 FAIL, campaign clean, orderOnly 40/40; offline clean against the site.
  - **Round 10 done (JOURNAL 99): interface 6/6/6/6, able to act 6/5/4/6.** Roots: "Your policy 0.1 pt" for whole mandates and unemployment that does not answer; identical crisis bars; tools on unseen; the hearing's bar never shown; labels against labels; repeated newswires; Build Europe verdicts against their tables, packages "almost sure" failing, Brexit unseen, fallen treaties leaving pieces, history text ignoring the path, desktop column, phone/desktop score differing. Next: waves mandate #73 and Build Europe #74 (two agents), then round 11.
  - **19 Dec:** waves #73 and #74 started in worktrees (`worktree-agent-a418e93c887601877` mandate, `worktree-agent-adaf132bb562afb42` Europe); both stopped twice by the 5-hour limit (12:20, 17:20 resets) and resumed by SendMessage; told to commit in small steps. If a session ends, resume them or merge what they committed.
  - **Weekly limit 19 Dec 19:45 → 22 Dec 9:00:** all work stopped. Committed by then: mandate 3754887 (Your policy on the figure moved most; QE to Gagnon 2011), dc4a993 (crisis fork figures and trade-offs); Europe 711075f (one sign for a no; score counts to its total), 9b2d052 (recap verdict = era points; opt-outs fall with their treaty). Both resumed 22 Dec 9:55.
  - **Merged on winter/phase-3-euro, not deployed (22 Dec): mandate wave #73 (JOURNAL 100)** — Your policy on its largest mover, bond buying two years out + Gagnon term premium, fork trade-offs with figures, standing tools named and switchable, the hearing's bar and credibility's cause, order/labels/repetition. Left: end-of-term moment, political gauges on the dial, fork meeting ~3 figures over cap on phone.
  - **Deployed 5695cb06 (main 06daa4b, 22 Dec):** round 10's waves, mandate #73 (JOURNAL 100) and Build Europe #74 (JOURNAL 101); at the merge, fork bar figures fold on phones (the fork meeting measured 16 figures before them) and the long-shot link's ink (contrast). Finish line green: 1744 tests, words quick max 55, figures in cap, contrast 1737 lines 0 FAIL, campaign clean, orderOnly 40/40; offline clean against the site (first run a transient error, rerun clean). Lesson: the 9 Dec preview on 4320 made words.mjs hang; restart the preview before a finish line.
  - **Leftovers #73:** end-of-term moment after reappointment; political gauges previewing on the dial; markets pricing a rise at most meetings; the fork meeting at 16 figures on a phone (not in figures.mjs's buckets); 2.5 % 'a bit high'→'on target' and 'held · closer' not reproduced. **#74:** Spain's jumps from the ×2 amplifier (#54, the player's decision); the 2016 card calls no referendum; medium's 'At stake: a lot' direction.
  - **Now: tester round 11** on 5695cb06, four new testers, two at a time, reports in `scratchpad/testers/r11/`.
  - **On the branch, held until round 11 closes (so the testers all play one version):** QUESTIONS #75, four untrue wordings from the round-11 novice (6d52005). Novice r11: interface 6, able to act 6. Designer 6/4, student 6/5; more #75 fixes on the branch (ordinals, plural verb, press on a cut against a priced rise, wings named by their ask).
  - **22 Dec:** Build Europe wave #76 started early (worktree agent, JOURNAL 103 reserved; 102 is round 11) on the three reports in; mandate wave #77 after the strategist reports.
  - **Round 11 done (JOURNAL 102): interface 6/6/6/7, able to act 6/4/5/6.** #75 deployed abda2223 (main c59c2ad; finish line green, contrast 1739/0, offline clean live). **Build Europe #76 merged on the branch (3a17fbb), not deployed** — waits for mandate #77 (worktree agent running), then one finish line and deploy, then round 12.
  - **Deployed fb5572c7 (main 30e9892):** Build Europe #76 (JOURNAL 103) + the snake pressure line's ink. **Deployed 085aeeaa (main e564a6e, 22 Dec):** mandate #77 (JOURNAL 104). Finish line green on both: 1753 tests, words max 55, figures in cap, contrast 1735/1739 lines 0 FAIL, campaign clean, orderOnly and tutorHold 40/40. Offline against the site: the first run after each deploy fails, the rerun is clean (edge propagation; rerun once before calling it a failure). QUESTIONS #78: committee tolerance kept strict (measured). Lesson: a wait loop `pgrep -f contrast.mjs` matches itself; use `pgrep -f 'node tools/contrast'`.
  - **Leftovers #76:** no 2016 card to keep Britain in; creditor-minded governments; the snake's floating rate and the exchange rate; the Single Act fails on half of history's seeds (#47); 'Let them float' shown with an upside and no risk. **#77:** crowded phone meeting; the room's look; a scale on the with-you bar; the hearing answer on the simple view; a second term with something to do; the ECB council as four votes; easy wins declared on the player's own move without seeing it land.
  - **Now: tester round 12** on 085aeeaa, reports in `scratchpad/testers/r12/`.
  - **Round 12 so far:** strategist 5/5, student 6/5; novice and designer playing. On the branch, held until the round closes: QUESTIONS #78 (comment only), #79 (Germany over Germany; a tie at the hearing). For the next mandate wave, first: tools armed on the simple desk vanish when confirmed from the room (strategist r12, m33).
  - **Round 12 done (JOURNAL 105): interface 6/7/6/5, able to act 5/5/5/5.** Waves: Build Europe #80 (worktree agent, JOURNAL 106), mandate #81 (JOURNAL 107). Deploy #78/#79 now (round closed).
  - **Friday's page:** https://claude.ai/artifact/NhMdFm9x2PQiLYoKYM2L2U (slug afb25f91-9abf-4c78-897b-1918e87b7449; file `scratchpad/friday/index.html`). Republish after each deploy or round.
  - **Open for the player:** listed on Friday's page.
    - the theme;
    - energy in or out of the score (#65, #66 — the student objects that the Fed and ECB target headline);
    - the score's new credits;
    - Volcker;
    - the record as Europe's marker;
    - human testers.
  - **Leftovers:**
    - #66: the press ("Backs your decision" on opposite answers, "gone soft"); cut-off texts; the empty desktop fed/hard "Two years out" panel; the tutor's call "further"; Volcker; ECB 2021–23 calibration; ecb/hard forecast stability; the do-nothing spiral on fragile seeds.
    - #67: package keys read "worse" when built card by card; the adviser's advice vs its score; Britain's entry without a vote; annual record series; card screens possibly slow on phone.
- **Deployed 60ece0ba** (JOURNAL 77, QUESTIONS #56): Build Europe step 3's social and industrial options. Step 3 left: calibration from 1950 (the two misses of #50 stay documented, not bent), the explanations chain, finish. Check the SOCX figures of #56 against a source when online research is allowed.
- **Earlier, deployed 895992de (main 55ea520 + font fix):** the judges' fix round, the effect's verdict naming what moved, Build Europe's final screen at 8 figures, every font face loaded at start-up. Full finish line green; offline: 0 requests after load on the live site (JOURNAL 74, 75).
- **Before/after page** (republished after the judges' round, the player notified): https://claude.ai/artifact/H42Y2wZE1qfbjoXCw8jfo5 (slug 81fe6558-a65e-4d25-9222-2c7e60899d48, version 1796665699-72e0, files in `scratchpad/beforeafter/`).
- **The sprint's Tuesday deliverables are met.** Small items left on the interface:
  - The exchange-rate line was never seen live (unit test only); no word when market nerves are far above calm.
  - Build Europe's final: on a phone the new panel pushes "Play again" below the fold.
  - "0 is history's road" spends a figure on a zero (a test pins the wording).
  Then go back to BRIEF's phases.
- **Open for the player:** QUESTIONS #55. A law alone goes to the Council at 0 %, but can pass inside a treaty.
- **Still open:**
  - fragile anchor: leaning loses to looking through;
  - the hard staff rule ends early more often under ×2;
  - reload replays the effect;
  - the interval's dates are fictional in history.

## Previously (2026-12-05, evening)

> **Trap, 2026-12-06.** `tools/firstFive.mjs` overwrites its numbered files but never deletes them, so a shorter walk leaves older, higher-numbered ones behind (`19-bulletin.txt` from 4 December). These have caused two false alarms already, most recently a "neutral rate" contradiction fixed long before. Fixed the same day: the walk now clears its numbered files before writing.

**The state in one line.** CAMPAGNE-EUROPE steps 1–3 are merged and deployed; latest deploy **a79ab54e** (1929, the count and the causes, JOURNAL 66), offline clean against the site. Captures artifact version 1796509432-4759. **Now: phase 5's loop** — Build Europe first, then the Fed. Ideas still open: Britain's early entry without a de Gaulle veto (QUESTIONS #50, declined as a person's decision unless a mechanism is found); the founding economy's late-1980s boom (#48).

### The absolute priority: `docs/CAMPAGNE-EUROPE.md` ("Build Europe")

The player wrote it on 5 Dec. BRIEF.md's priority block points to it. **Read it in full.**
- It replaces the *route* of `docs/STORYBOARD-EURO.md` (the corridor deployed this morning), but its **four screen rules stay**: one thing per screen; at the top the year, one sentence and one primary button; history as a landmark, never an order; theory after the experience.
- Implement it **in the order of its part 9**, deploying at each step, with phone captures of one complete stop and of the route to the first recap, each checked against the four rules, on a page the player can read in thirty seconds.
- **The player said: do not ask, decide, and write each choice in QUESTIONS.md.**

The player's answers on 5 Dec (in CAMPAGNE-EUROPE and in their message):
- **QUESTIONS #42:**
  - a stop at **every** crisis and key moment, 2008 and 2012 included;
  - the fiscal rules fixed **in the model** (done, 1a);
  - common debt on the table from 2010, but **much dearer in support than in 2020**: a shock blamed on some members does not pool like a pandemic.
- **#39:** both caveats accepted. Each chapter tests something else. Nothing to do.

Step 1 (part 9, due around 10 Dec) is split into four parts, planned in QUESTIONS #43:
- **1a DONE, deployed (1655a552), QUESTIONS #43.** The fiscal rules have their reason to exist. In `euro/history.ts`: `deficitBias` (common pool, sized on the record's 2008 debts) and `contagion` (from the worst other spread onto the exposed). The Maastricht adviser now recommends the Pact.
- **1b DONE, deployed (66d58b54), QUESTIONS #44.**
  - Two new levers in `euro/architecture.ts`, appended so old codes still decode (4, 9 or 11 digits): `politicalUnion` and `nationalCurrency` (0 is the euro).
  - Their effects in `history.ts`: credibility per member, the national rate, the currency premium, `floatingAbsorbs`, devaluations and their spillover, `nationalSpreadCap` with monetisation, the euro's trade gain, inflation cost, and the federation.
  - `verdict` (in `strategies.ts`) subtracts `tradeGain` and adds `0.5 × inflationCost`.
  - Roads (part 6): `euro/roads.ts`, `roads.test.ts`, `npx tsx src/simulation/dev/europe.ts`. Lower is better: mastermind 17.1, history 38.8, no euro 33.2, bare euro 116.2, federation 17.1.
  - **The federation is cheapest because it has no political price yet: that is 1c.**
- **1c DONE, deployed (ddf32dc6), QUESTIONS #45, JOURNAL 41.** `src/simulation/euro/support.ts` (+ `support.test.ts`, 29 tests):
  - 14 countries of the union (the UK and Denmark included; the economy model is unchanged, the UK's own economy comes with step 2);
  - support per country, computed: temperament, the reform's sovereignty price and money, size (Alesina–Spolaore), era (Monnet, Haas), results (Scharpf), programmes, transfers, enlargement;
  - crisis windows read from *your* Europe (`crisisWindow`): blamed (2008–12) keeps the purse shut, fate (2020) opens it;
  - ratification (`ratificationOdds`, `ratify`): referendums only for constitutional treaties; Council laws with unanimity or QMV; `signMove` with opt-outs (under 10 % of the population), second votes with guarantees;
  - exit referendums (`exitVotes`, euro lock 20, once in 15 years); voted exits reach the economy via `HistoryChoices.departures`; founders may opt out of the euro via `refused`;
  - `playRoad(proposals, seed)` reruns the economy on what passed; `roadVerdict` adds the exits the economy does not carry.
  - Roads with politics (40 seeds, `npx tsx src/simulation/dev/europe.ts`): mastermind 24.3, no euro 32.3, history 42.3, federation 1999 56.6, bare euro 103.6.
  - Known misses (not bent): the 2005 Constitution passes too easily in FR and NL; Brexit is rare on history's road.
- **1d DONE, deployed (6642cad4), QUESTIONS #46 (+ addendum: a failed second vote), JOURNAL 42.** `euro/europe.ts` (15 stops 1992–2024 as reform cards) and `src/features/campaign/europe/` (`BuildEurope.tsx`, `europeView.ts`, `europeStorage.ts`, `pieces.tsx`); the corridor (`story/`) is gone. Saved under `mandate.campaign.europe.v1`. Easy's adviser beats history on 40/40 seeds (17.9 against 30.9). Contrast: 820 states clean. Walk: `MANDATE_INSTITUTION=campaign node tools/firstFive.mjs && node tools/storyboardPage.mjs` (20 screens to the first recap, all passing the four rules).
- **Step 2 DONE, deployed (93cca5ed), QUESTIONS #47, JOURNAL 43.** `euro/founding.ts` (economy 1950–1998), `euro/foundingRoad.ts` (the founding moves, same peoples and votes; `oddsFor`/`voteOn`), 9 stops 1950–1986 (`FOUNDING_STOPS`), `EuropeRun.start` (1950 | 1991), the arrival's "Start in 1950" / "Or start at Maastricht", a 1950–1990 recap, the band mini-game at the 1972 and 1979 stops. Contrast 820 states clean. From 1950 easy's adviser beats history 40/40; from 1991 nothing changed. From 1950 France reaches Maastricht at ~58 support and the euro fails twice in ~11 % of the adviser's runs (2 % from 1991): closer to France's real 51 % yes.
  - The misses of part 6 from 1950 (#47): the 1954 federation does not break; Britain from 1958 comes out best (no de Gaulle veto); Werner never passes; the Single Act passes in ~1/3 of history's seeds (Denmark).
- **Step 2, the plan (done):** 1950–1990, the pre-euro model (trade: Viner, Krugman, Cecchini, the CAP; the snake and the EMS, the incompatible quartet, Giavazzi and Pagano), and the choice of starting point. The band prologue (`/campaign/prologue/*`, `ProloguePage`) becomes the 1972 and 1979 stops.
- **Step 3a DONE, deployed (2f9103d5), QUESTIONS #48, JOURNAL 44:** why a Europe failed (`euro/causes.ts`, recap and final), refused treaties explained in the recap, the founding theories (`euro/foundingLessons.ts`), PROGRAMME.md rewritten, a signed government weighing on support before 1991, the 1986 oil counter-shock.
- **Step 3b DONE, deployed (33b5c044 then 4e8be65f):** competition policy card (Cecchini's competition share, #49), Airbus as context, Triffin named, the six roads of part 6 from 1950 (#50), the band opt-out fix (#51).
- **Step 3 (early Jan), the rest:** calibration from 1950, explanations (a chain of three causes plus the theory), references to the programme in `docs/PROGRAMME.md`, social and industrial options, finish.
- **Step 3c DONE on a worktree branch (not merged), QUESTIONS #56:** the social and industrial options.
  - "Build European champions" at 1986. It excludes competition policy and loses Cecchini's share.
  - "A social chapter" at 1997, marked as history, with a London variant. It moves support only, priced by minimum harmonisation over social spending.
  - The six roads are unchanged (`dev/sixRoads.ts`).

### What is live today in the campaign

**Build Europe** (deployed in 93cca5ed).
- Engine: `src/simulation/euro/europe.ts` (the stops 1950–2024 as reform cards, `playEurope`, `nextStop`, `previewOf`, `voteAt`, `adviserDecision`, `historyRun(seed, start)`, `scoreOfRun`), on `support.ts` (from 1991) and `foundingRoad.ts` + `founding.ts` (1950–1990), with `history.ts` for the economy from 1999.
- Screens: `src/features/campaign/europe/` — `BuildEurope.tsx` (difficulty, arrival, moment, cards, vote, effect, run, recap, final), `europeView.ts` (pure helpers), `europeStorage.ts` (`mandate.campaign.europe.v1`), `pieces.tsx` (Top, Primary, the gauges).
- `src/pages/CampaignPage.tsx` is a thin wrapper, with "Other modes" (the chair and the sandbox) for returning players.
- Tests: `src/pages/campaign.test.tsx`. Walk: `MANDATE_INSTITUTION=campaign node tools/firstFive.mjs && node tools/storyboardPage.mjs` writes `captures/first-five/campaign/storyboard.html` (each screen against the four rules). Careful: the walk and the checks use `MANDATE_URL` or port 4173 — check which build a preview serves (`lsof -i :PORT`, then the process's cwd) before trusting a result.
- The captures page is a private artifact: https://claude.ai/artifact/8QTPvJkADU7eRQr9uro7UT (slug 3bf6580b-5619-4322-9acf-44e13af99c50), last version 1796500403-d495; republish with `publish_files` (call `list_files` first, mode `replace`).
- `tools/campaign.mjs` plays easy's adviser from 1950 to the end, then the 2010 chair if the euro exists. `tools/contrast.mjs` audits each phase.

### Also done today (all deployed)

- **The 2021 chapter (QUESTIONS #39 and #41):**
  - a hidden anchor fragility per seed (`anchorFragilityOf`);
  - the reading "The anchor /100", exact up to medium, a noisy survey on hard; the player's difficulty reaches a historical chair through `RunConfig.chairDifficulty`;
  - credit drag: a strained member costs the aggregate (`fragmentationDrag`, not on easy);
  - the counterfactual applies events' member hits (`memberDeltas`);
  - after the run, the two-camp debrief (`result/anchorDebrief.ts`, `AnchorDebriefPanel`);
  - the anchor on the quick surface (`AnchorLine` in `QuickMeeting.tsx`).
- **The home page:** the campaign's line now reads "From Maastricht to today…". CAMPAGNE-EUROPE part 8 wants it to become **"Build Europe"**, with a line such as "From 1950 to 2040: trade, money, budget — and maybe a federation." Do it with 1d or step 2.

### How to work (lessons from today)

- **Finish line (CLAUDE.md):**
  - `npm run build`, `npm test`, `npm run lint` (0 errors), `check:words`, `check:figures`, `check:classes` (after a fresh build), `check:offline` (and again with `MANDATE_URL=https://mandate-central-bank-tycoon.comegorgeon.workers.dev` after deploying);
  - `node tools/contrast.mjs` takes **about 25 min**. Run it in the background, and **do not rebuild `dist` while it runs**. It was skipped for 1a and 1b because they changed no UI. **Run it before deploying 1d.**
- **Deploying:** commit on `winter/phase-3-euro`, push, `git checkout main && git pull --ff-only && git merge --no-ff winter/phase-3-euro`, push, `npm run build && npm run deploy`, offline against the site, then `git checkout winter/phase-3-euro && git merge --ff-only main`.
- **Typecheck:** `npx tsc --noEmit -p tsconfig.app.json`. Quick probes: a `src/**/zz*.test.ts` that `throw new Error(output)` to print, deleted afterwards.
- **Playwright tools:** a `locator.textContent()` on an element that is absent waits **30 s**. Always pass `{ timeout: 500 }` (that was what made `firstFive` crawl).
- **A historical scenario forces its own rules** (`createRunConfig`): the chosen difficulty only travels as `chairDifficulty`.
- **Model rule (CAMPAGNE-EUROPE part 6):** never bend a coefficient or invent a cost to force a result. Calibrate on the record, look for the missing mechanism, and report what does not hold in QUESTIONS.

## Earlier (2026-12-05, late morning — phase 4 done, phase 5 started)

- **PHASE 4 DONE.**
  - Foundations propagated to every screen (records, home, setup, result, briefing, the room on a phone, the reaction screen).
  - First-five walk rerun on fed, ecb and campaign; the ECB reaction screen went from 254 words and 36 figures to about 200 and 26.
  - Two batches merged and deployed (d0225507, bc4feaf5).
- **PHASE 5 STARTED.** The rule: reread the feedback, fix the constant complaints, measure, start again.
  - **The press conference** (QUESTIONS #36). On medium and hard, after a decision 50 bp or more from what was priced, a question with three answers that the engine prices. The reaction screen echoes the answer.
  - **The dated objective** (QUESTIONS #37). The first meeting asks for a date to be halfway back. Paid in credibility when it settles, shown on the reaction screen and in the report.
  - JOURNAL 39. **Merged and DEPLOYED (version 517e3e54).** Contrast was clean on 812 states, including the press card; 1436 tests passed; offline is clean against the site.
  - **NEXT BATCH, in order.**
    1. **DONE (`replay/commitments.test.ts`).** Bug, predates phase 5: `replay/decisionLog.ts` encodes only actions, communication and procedure. `call` (the forecast wager) and `demandResponse` are lost, so a saved run that used them replays differently from what was played. Encode `call`, `demandResponse` and `pledge`, and add a round-trip test (play, encode, decode, replay, compare the state).
    2. **DONE.** Price the pledge in credibility at settlement (state field + engine, the same pattern as `forecastCall.ts`), then rerun the balance suites.
    3. ~~The committee's no-confidence vote~~: declined, QUESTIONS #38 (no real chair was ever removed by their committee).
    4. Euro chapters in the chair measured (probe extended): 2010 is sound; in 2021 waiting scores best, see QUESTIONS #39 (open, nothing changed).
    5. First-five on medium is done (`MANDATE_DIFFICULTY=medium`): no console errors, and screens stay in the easy walk's budget. Two fixes: the press card is never asked at two meetings running, and while it is open the action bar gives way to "Back to the dial". **Merged and DEPLOYED (version 935e9c4c).** Contrast was clean on 812 states; offline is clean against the site.
  - **Where phase 5 stands.** All three ideas DIRECTION.md left unbuilt have been dealt with: the press conference and the dated objective are built; the no-confidence vote is declined.
  - **ECB first-five on medium: DONE.** No console errors. The reaction screen was the heaviest, at 270 words and 32 figures. Dissents now say their fact once and the neutral press answer is no longer echoed, which brings it to about 243. **Merged and DEPLOYED (version 232b48de).** Offline is clean against the site.
  - **Campaign walk: DONE.** No console errors. The debate folds on easy, and the first era draws no chart. About −50 words per table and recap. Committed; contrast11 is running. **Merge and deploy as phase 5 batch 4 when it is clean.**
  - ~~Next: the campaign landing page~~: superseded by the storyboard (deployed in f699425f).
  - **#39 decided by the player → QUESTIONS #41:**
    - BUILT: the hidden anchor, the anchor reading, the credit drag, `chairDifficulty`.
    - ALSO BUILT, after the deployment of f699425f:
      - the two-sided debrief (`result/anchorDebrief.ts`): the anchor revealed after the run, both camps, quoting nobody;
      - the anchor on the quick surface (`AnchorLine`: one figure and one word, "surveyed" on hard).
    - To merge with the next batch.
  - **NEW ABSOLUTE PRIORITY (player, 2026-12-05, afternoon): `docs/CAMPAGNE-EUROPE.md`**, implemented in the order of its part 9. It replaces the storyboard's route; the four screen rules stay.
    - The plan for step 1 is in QUESTIONS #43: 1a rules → 1b no euro and political union → 1c support and ratification → 1d stops 1990–2024.
    - 1a DONE, deployed (1655a552): the fiscal rules now have their reason to exist.
    - 1b DONE (QUESTIONS #44): no euro and political union are levers in the model, and the score sees trade and inflation. Roads: `dev/europe.ts`.
    - NEXT: 1c support and ratification (`euro/support.ts`), then 1d the stops from 1990 to 2024.
  - **(Previous) ABSOLUTE PRIORITY (player, 2026-12-05):** "I could not get past the campaign's arrival screen." Implement `docs/STORYBOARD-EURO.md` screen by screen, as written.
    - **BUILT** (`features/campaign/story/`): `script.ts` holds the choices, stops and record; `EuroStory.tsx` the screens; `storyStorage.ts` resumes where the player was.
    - The old treaty-table page (`Construction.tsx`) is removed. Decisions taken: QUESTIONS #42.
    - Walk: `MANDATE_INSTITUTION=campaign FIRST_FIVE_DECISIONS=9 node tools/firstFive.mjs && node tools/storyboardPage.mjs` gives `captures/first-five/campaign/storyboard.html`: 20 screens, 0 failing.
    - **Merged and DEPLOYED (version f699425f).** Contrast was clean on 818 states. Offline and the campaign walk (through to the 2010 chair) are clean against the site. Captures page: https://claude.ai/artifact/8QTPvJkADU7eRQr9uro7UT

## Earlier (2026-12-05, morning — phase 3 deployed)

- **Phase 3 built in full on `winter/phase-3-euro`** (up to `921db57`). This includes:
  - point 8;
  - the prologue (snake and EMS, with the Werner and EMS cards);
  - the policy-mix panel;
  - admissions as decisions (Greece in 2001, the Baltic states in 2014) with the criteria card (criteria, real convergence, openness);
  - the sandbox, with two speeds, the future to 2040, and the 2024 report's road;
  - the sovereigntist adviser, Rodrik under the ladder, and the imbalances lesson.

  All PROGRAMME rows are "built" or "partly". Checks on `9277f24`: build OK, 1409 tests, lint 0 errors, words max 49/65, figures inside the cap, classes and offline clean, no console error on the new pages. Contrast is re-running on that build.
- Decisions: QUESTIONS #34 and #35. Journal: 37.
- **PHASE 3 DONE: merged into `main` (`27c5d4c`) and DEPLOYED (version 17cf2a98).**
  - After the deploy: offline is clean against the site, and the served bundle carries the sandbox, the admission card and the two speeds.
  - Before it: contrast clean on 796 states (on build `9277f24`; later commits change wording and one margin only), 1411 tests, lint 0 errors, words max 49/65, figures 13/13 at most, classes and offline clean.
- **PHASE 4 IN PROGRESS (propagate and polish).**
  - Done:
    - campaign mode in `tools/firstFive.mjs`;
    - the easy adviser above the levers;
    - the page follows a signature;
    - the empty band under "What am I trying to do?";
    - "the objective has moved" at most once per 6 meetings;
    - the low-but-fair equity line.
  - Done since, from the walks and phone captures of every page:
    - campaign mid-game: the table comes first (difficulty folded to one word, prologue below);
    - reaction: only what moved, papers counted, one-line note;
    - 'Your policy' names its series in full;
    - records: achievements still to earn folded behind their count;
    - home: the euro card says 1970s to 2040, and the mandate descriptions are two lines;
    - setup: each difficulty says what it is (tutor, true figures, late data);
    - result: the detail folds, each fold showing its result (5,800 → 2,400 px on a phone); 'What happened' reads as sentences; the footer no longer denies the records page.
  - **First phase 4 batch merged and DEPLOYED** (version d0225507). Contrast was clean on 796 states, 1415 tests passed, lint, words, figures, classes and offline were green, and offline is clean against the site after the deploy. Next: keep polishing (room on phone, briefing, euro chapters in the chair), then phase 5.
  - **Second batch** (on the branch, not deployed yet):
    - the briefing of a historical mandate now says what is happening and on what architecture (the campaign skipped setup, so 2010 went unexplained under a "fictional" footer);
    - meeting one points to the order;
    - the campaign's end places your euro on a scale of roads (expert, history, bare Maastricht) with a verdict line.

    Also: the era line draws itself, and the room's "Review policy package" is pinned on a phone.

    **Merged and DEPLOYED (version bc4feaf5).** Contrast was clean on 796 states, 1417 tests passed, the other checks were green, and offline is clean against the site.

## Earlier (2026-12-05, night)

- **PHASE 2bis point 8 built** (`c8e2d11`, branch `winter/phase-3-euro`):
  - institutions arrive with their crisis (`BORN_OF`);
  - the treaty table follows the difficulty scale (easy adviser, medium omniscient preview, hard debate), and the chair takes the same difficulty;
  - the expert strategy is signable and respects the dates.

  Decisions: QUESTIONS #33. Journal: 36. Merge and deploy once contrast is green, then **the rest of phase 3**: the prologue (snake, EMS, 1992), the East admission, the policy-mix panel, the sandbox, the future chapter, PROGRAMME statuses.

## Earlier (2026-12-05, late)

- **PHASE 2bis points 1–7 DONE, played by hand, merged into `main` (`6387d7b`) and DEPLOYED** (version 233003de). After the deploy: offline is clean against the site, and the bundle served carries the Act button. Before it: contrast was clean on 786 states, words 61/65, figures inside the cap, 1357 tests, lint at 0 errors.
  - **Point 7 figure, final: ecb/medium competent play holds 36/40 to meeting 32** (4 banking crises, meetings 8–20). fed/medium serves the full term on 39/40.
  - **Five ECB medium fictional games played by me via screenshots** (live driver in the scratchpad):
    - games 1–4 died: currency (33), Council (36), fragmentation (33), fragmentation (47);
    - **game 5 (seed FIFTH) served the full 64 meetings: 2,859 banked, 45 a meeting, ahead of all ten committee schools.**
  - Each loss became a fix, all tested:
    - demand tempo instead of a growth spike
    - a remedy for every alarm, behind the "Do it" button
    - a Council remedy that names and submits the room's median
    - an early "Risk: …" line, one at most, with an **Act** button for the fast endings (banks, spreads, markets)
    - a remedy that leads two meetings before an ending, carrying the warning's own sentence
    - the warning printed once instead of three times
    - the government request named
  - Measured: for a rate-only player the spreads remedy clears the watch in 400/400 cases. Decisions: QUESTIONS #32 (items 8–11). Journal: 34 and 35.
  - **Next: point 8** (the euro campaign under these rules; re-measure the euro hedge regret), then the rest of phase 3.
  - Still noted, not fixed: an empty strip under "What am I trying to do?"; the room reopens for "the objective has moved" at several meetings in a row; the "what went well" line about the equity index reads oddly when equities sat far below neutral.

- (earlier 2026-12-05) **PHASE 2bis: points 1–7 built and committed on `winter/phase-3-euro`** (`56a49f3` and after).
  - Euro campaign on the home page; every tool from meeting 1.
  - Easy tutor wins 160/160; medium is omniscient; hard is noisy and lagged.
  - Topic tabs fold the detail; a live trade-off sits under the dial.
  - The economy is 3× faster on easy and medium, with Friedman named on hard and "choose the pace" phrasing.
  - **Point 7 figure: ecb/medium competent play holds 35/40 to meeting 32** (the 5 losses are banking crises at meetings 9–20); fed/medium serves the full term on 39/40.
  - Decisions: QUESTIONS #32. Remaining before merge: the five-minute test and a full ECB medium fictional game reviewed via screenshots, then merge and deploy.
  - Then point 8: the euro campaign under these rules.

- (2026-12-04) **PHASE 2bis IN PROGRESS — the player's corrections (BRIEF.md, "PHASE 2bis"), PRIORITY over phase 3.** All tools from meeting 1 (opening dropped), difficulty = information + guidance (easy = tutorial adviser that wins 100 %, medium = omniscient, hard = noisy/lagged/revised), summaries that unfold, lag short in easy/medium and realistic in hard with an immediate visible reaction everywhere, never powerless, euro campaign as a big home choice. Measure the medium-ECB competent revocation and report the figure. Then back to the euro campaign under these rules.

- **Phase 1 DONE**, merged and deployed.
- **Phase 2 DONE**: merged into `main` (`d355bee`, with the first slice of phase 3) and **deployed** (version 482e6c8f). After deploy: offline clean against the site, five-minute walk all ok, a full game (19 meetings) clean, and the campaign played in a browser on the site (`npm run check:campaign` with MANDATE_URL: bargain adopted, 2010 chapter played and recorded, no console error).
- **Phase 3 IN PROGRESS** on `winter/phase-3-euro`. The first playable campaign is live (target was 14 Dec): handout read in full (own-words notes in `docs/sources/notes.md`, never committed). Design `docs/EURO.md`, concept map `docs/PROGRAMME.md`. Built: `src/simulation/euro/` (architecture + no-dominance test, Council, campaign chapters and figures), `/campaign` page, result block, decision-log options field. Next: the expert/naive/bad strategies and their separation test (JOURNAL 33 "bothers me"), chapters 'launch' and 'calm' as fixed-length eras, admissions and exit, the policy-mix panel, the remaining levers (common debt, SURE, mobility, ERDF, wage floor), the advisers at the treaty table, contrast on `/campaign`. First playable deploy target 14 Dec: reached early if today's deploy succeeds.
- Phases 4-5 after.

## The branch

`direction-and-alerts`, merged to main. Main is live and the player validates
the screen before anything lands there.

| commit | what |
| --- | --- |
| `7823353` | an instrument for the component it is charged for, and three rulers that were wrong |
| *this one* | a game that says what it is for, one score, an alarm that interrupts, and the unfolding |

## What the game is now

A dealing-room terminal. Amber on a near-black chassis, panels tiled edge to
edge with one-pixel rules of the chassis showing between them, IBM Plex Mono
carrying figures and labels alike in columns whose label width is a constant.
Spectral survives for the one written line. No radius, no shadow, no gradient
— `--radius-*` and `--shadow-*` are zero in `tokens.css`, which is why ninety
components went square without being touched.

You serve until you are revoked. A Fed Chair has 32 meetings and a
reappointment hearing whose bar is credibility raised by the political
pressure the term accumulated; an ECB President has 64 that cannot be renewed
or cut short, so political pressure has nothing to act on. The score is banked
meeting by meeting with a floor below zero, so a bad meeting is a bill and
being dismissed early can no longer protect a good average.

**What ends an ECB presidency is losing the Governing Council, and as of this
pass that is true rather than merely written here.** It could not fire: the old
condition wanted member dispersion at 2.4 *and* fragmentation at 290 bp at
once, and the two peak under opposite conditions — 0 of 60 in every cell, while
this page asserted it and the game told the player "you can lose the room". It
now fires on **sustained dissent by a bloc**: a third of the committee against,
for six consecutive meetings, the count resetting when the room comes back.
Measured, a competent chair never loses it and at hard is warned in 43 % of
mandates; neglect loses it in 65 to 92 %. QUESTIONS **#23**.

Every meeting opens with an **order** — an imperative verb, a number to close
and the cost of inaction — and `order.test.ts` walks every meeting of every
mandate at both institutions and all three difficulties to prove it.

## The verified claims

Run these before believing anything above. **Every reading in this table was
taken on this commit**, which is a change in how to read it: the previous
version carried a "no sweep warnings" line that had been false since the
survival restructure and that nobody had re-run.

| | command | last reading |
| --- | --- | --- |
| build | `npm run build` | clean |
| tests | `npm test` | **1177 passing** |
| lint | `npm run lint` | 0 errors, 13 warnings |
| contrast | `npm run check:contrast` | 0 failures / **796 states**, both directions |
| classes | `npm run check:classes` | **320** names, all real |
| words | `npm run check:words` | quick **53-68** steady (cap 75), heavy 325-342 |
| figures | `npm run check:figures` | default phone screen **12** (cap 13), the room 60-63 |
| offline | `npm run check:offline` | clean, all this origin |
| sweep | `npm run sim:sweep` | **2 balance warnings**, both diagnosed — QUESTIONS #24 |
| instrument reach | `node tools/instrument.mjs` | every open instrument is on the desk |
| order only | `npm test` (`orderOnly.test.ts`) | **40/40** easy mandates served blind |
| cohesion floor | `npx tsx src/simulation/dev/cohesion.ts` | competent floor 1.88 / 1.79 / 1.92 |
| fragmentation | `npx tsx src/simulation/dev/fragmentation.ts` | the penalty by channel, and what the tool costs |
| guidance value | `npx tsx src/simulation/dev/guidanceValue.ts` | what speaking is worth, in points |
| the ladder | `npx tsx src/simulation/dev/ladder.ts` | how many meetings the ladder lasts |
| council ending | `npx tsx src/simulation/dev/councilProbe.ts` | competent **0 %**, passive 65-92 %, warned 43 % at hard |
| bulletin rate | `npx tsx src/simulation/dev/bulletinRate.ts` | capped at **4 a mandate**, median 1-4 |
| skill gradient | `npx tsx src/simulation/dev/skillGradient.ts` | does skill outlast idleness on hard |
| severity | `npx tsx src/simulation/dev/severity.ts` | a major costs 2.0–7.8× a minor |
| cadence | `npx tsx src/simulation/dev/cadence.ts` | longest calm run **2** everywhere |

## The first thing to pick up

**The tutorial is still winnable by not pulling the lever it teaches.** At
fed/easy, doing nothing banks 2,876 against competent play's 2,860 — inside
seed noise — while completing 76 % of mandates against 100 %. So passivity
loses a quarter of its mandates and ties on the rest. Journal 21 recorded this
gradient as thin; it is still thin, and it is now one of only two balance
warnings the sweep reports.

The repair is an easy opening that does not heal itself, which is the mode's
character and therefore the player's call. QUESTIONS **#24** has it with the
other warning, which is the sweep measuring the wrong thing: "fed/hard: never
survived under any rule" asks whether the *full 64-meeting horizon* was
reached, and `config/tenure.ts` says in as many words that no mandate is meant
to reach it.

## The guardrails that now exist

Worth knowing before adding a fifth occurrence of something. **Four of these
were built after the same defect had already been recorded in the journal**,
which is the pattern: the habit gets written down, then the mechanism gets
built the next time the habit fails.

- **One score, by lint.** `calculateScore(...).score` — the old graded total —
  may not be read anywhere in `src/pages`, `src/features` or `src/components`.
  The defect was never a calculation; it was a dozen reasonable call sites,
  which together meant a fourteen-year mandate showed 5,437 banked beside 1,741
  graded and the records page ranked on the second. `scoring/theScore.ts` is the
  one definition.
- `scoring/reachable.test.ts` — **every ending the game announces must be an
  ending it can reach.** Plays 108 fictional mandates under three rules and
  fails if a listed condition never occurs, with every exclusion carrying its
  reason. It exists because `council_lost` was dead for as long as it existed
  while two documents asserted otherwise, and because `dev/gateProbe.ts` probes
  the *event* gates and nothing probed the end conditions.
- `features/meeting/lengthCopy.test.ts` — no screen may promise a mandate
  length the engine does not hold. Fails on any retired `MEETING_COUNT` value,
  on an institution whose real term is absent, on copy that states a length
  without saying that reaching it is not the expected case, and on a difficulty
  label containing a digit at all.
- `components/terminal/FoldedPanel.test.tsx` — the two rules that make a fold a
  saving rather than a tax: a shut panel shows its state, and the memory
  records **only a toggle the player performed**. It took three attempts, all
  the same mistake — `<details open={…}>` fires `toggle` on a programmatic
  change exactly as on a click, so React's own render was writing itself to
  storage as a preference, and the panel then outlived the reason it was open.
- `explain/bulletin.test.ts` — the interruption stays inside its per-mandate
  allowance on every seed, **and** can actually fire on more than one kind of
  thing. Both halves, because this feature has two opposite ways to be
  worthless.
- `scoring/instrumentReach.test.ts` — **a component the score charges must be a
  component the player can reach.** Fails the build when a weighted component
  has none of its instruments available at a difficulty, and separately when
  the component does not move as the instrument does. Typed on both sides, so
  a renamed component or a misspelled instrument is a compile error rather than
  an entry that quietly matches nothing.
- `engine/ladder.test.ts` — the difficulty ladder outlasts the opening screen:
  the two targets stay ordered by difficulty through at least meeting 4
  (measured 6 and 5), and the growth guard breaks more than twice as often at
  hard as at easy.
- `engine/guidanceValue.test.ts` — speaking keeps you in the job. Tenure at
  medium, with the banked total beside it so tenure cannot be bought with
  worse meetings.
- `src/lintGuards.test.ts` fails `npm test` on a hook after an early return and
  on `opacity-*` applied to a text element — **and now checks the rule itself**,
  handing it three forms it must reject and one it must not. The fifth
  occurrence of the opacity defect got past the rule because a Tailwind variant
  prefix is not whitespace, so `disabled:opacity-30` was invisible to a pattern
  written for exactly that mistake.
- `tools/instrument.mjs` — `config/instruments.ts` claims "adding a tool never
  means editing a screen". This checks it: opens an ECB mandate at each
  difficulty, clicks through to the toolkit, and requires the instrument's
  label to be on the desk in both directions.
- `npm run check:classes` extracts every `className` token from `src/` and
  fails on any with no matching rule in the generated stylesheet. **It was
  blind to the commonest shape in this codebase** — a ternary inside a `${…}`
  in a template-literal `className` — because it paired any quote with any
  other, so the opening backtick desynchronised everything after it. Fixed; it
  now sees 320 names where it saw 297, and it had let a genuinely dead class
  through to the contrast audit.
- `quiet()` in `tools/drive.mjs` waits for real visual stillness — three
  identical frames of every inline style **and the page's text**, nothing
  running in `getAnimations()`, **and 400 ms of continuous stillness**. All
  three conditions were added after a failure, and the last two this pass.
  `tools/play.mjs` called `page.screenshot` directly and inherited none of it,
  which is how an ECB report came to be photographed as "banked 0, a meeting
  35" — two numbers that cannot both be true over fifteen meetings. The total
  was 532. The 400 ms floor is the one that matters: the figure is a `Tally`
  with a 240 ms *delay*, so the page is genuinely still when `quiet()` samples
  it and the animation has not started yet. Stillness has to outlast the
  longest delay in the motion vocabulary, not merely exist.
- `order.test.ts`, `pressOptional.test.ts` and `tenure.test.ts` hold the three
  design rules that are stated as rules: every meeting commands, the press is
  never compulsory, and a longer good tenure outscores a short one.

## The audit's fourth blind spot, closed

The contrast audit walked every panel and never clicked a panel's **sub-tabs**.
`openPanel` lands the desk on "The case", so "The words" and "The toolkit" —
every instrument stepper in the game, the corridor, the facilities, the whole
balance sheet — were unaudited in both directions for as long as they have
existed. It found 2.3:1 on the stepper buttons the moment it looked.

It now walks every face of every panel and re-opens disclosures inside each
one, because a `<details>` inside a face that was closed during the page-wide
sweep is still shut. 664 states to **788**.

## The opening ladder

The difficulty is the **number of broken readings** at meeting zero, and it
holds on every seed (`initialState.test.ts`):

| | inflation | unemployment | growth | what it teaches |
| --- | --- | --- | --- | --- |
| easy | high | at sustainable | healthy | the lever works |
| medium | high | high | holding | no move fixes both |
| hard | high | high | falling | everything at once |

The triplet is **derived, not drawn**: the opening sets an output gap, and
unemployment follows through Okun while growth is potential plus whatever the
gap is still doing.

**How long it lasts is a different question, and it now has an answer**
(`dev/ladder.ts`, QUESTIONS #21). Counting all three readings gives one
meeting, and that is the wrong ruler — growth is declared a *guard* rather than
a target, and a guard nobody is pushing against should close. On the two
targets measured as a distance, the ladder is ordered through **meeting 6 on
the Fed and 5 on the ECB**; the guard breaks on 12-16 % of hard meetings
against 2-4 % of easy ones. Beyond meeting six the modes cross because hard
mandates *end* — mean tenure 12.5 against medium's 18.8 — so the late-mandate
ladder is tenure, not readings.

Hard's third reading is **not** held by the cut to trend growth, whatever
journal 22 says: the rebound out of a −5.5 gap is +4.6 points of growth against
a cut of 1.8, and the cut is floored at `POTENTIAL_GROWTH_FLOOR`, so below −1.2
it does nothing at all on the ECB.

## The unfolding: what the default screen carries

New this pass, after a second tester gave the same verdict as the first —
*"on est encore noyé dans les chiffres"*.

**The default phone screen is the order line, the three readings, the dial,
what the move buys and costs, and the button. Thirty figures became twelve.**
Everything else folds behind a header that says its own state:
`WHAT IS PUSHING IT — mostly expectations`, `LIVE SHOCKS — 1 running`,
`DISPATCHES — 1 item`, `AGAINST THE PRICED PATH — 150 bp of surprise`,
`YOUR CALL — none standing`.

**The lid rule is the feature and not a nicety.** Folding alone is the same
information with a click in front of each piece, and the rational response is
to open everything every meeting. `FoldedPanel` requires its `state` prop for
that reason: a player has to be able to decide *not* to open one.

`npm run check:figures` is the budget, on the finish line beside
`check:words`, and it measures the **phone**, which is where drowning happens.
The cap is 13 and the accounting is in the tool. The dispatches panel defaults
open while it carries one of the guided opening's three lessons — gated on
those three ids, not on `kind === 'guide'`, which also covers a late crossing
dispatch and had the panel opening itself at meeting seven.

## What the player is trying to do, in five lines

New this pass, because a first-time tester asked *"what is the goal, what am I
supposed to do"* **in a loop** — and the guided opening does not answer it,
because it guides the *decision* and not the *direction*.

`explain/orientation.ts` says it once, derived from the configuration so no
figure is written twice: you hold a mandate and not the economy; what it
requires of you; what your instrument does **and when**; how it ends; and that
you will never see the economy as it is, only as it was measured. The mandate
asymmetry is point two and is quoted rather than smoothed — the Fed's two
objectives "equal in law", the ECB's *without prejudice to* in the Treaty's own
words.

Two placements: the briefing, where it **replaces** the old mandate prose, and
a one-line `<details>` above both meeting surfaces, because a briefing read
once does not answer a question asked repeatedly.

## The alarm that interrupts, and what it cost to make it rare

`explain/bulletin.ts`. A major event, or something critical that has just
*become* critical: the post approaching revocation, the growth guard breaking,
a target coming badly adrift. Red or amber band, the headline, the three board
readings as a before-and-after, one line of what it means. Closes on the
button, Escape, or the scrim.

**Everything fires on a transition, never on a state**, and there are **four in
a career** — majors included. The first version exempted majors and
interrupted 18 to 27 % of meetings; journal 19 is why, having tripled the event
rate so the longest calm run is two meetings. Then the cap leaked, because it
was recomputed from history and `post_at_risk` fires off the end conditions,
which a history snapshot does not carry. The count now lives on the session and
the decision is taken in `submitMeeting`, so a replay produces the same
interruptions as the original run.

## The advisers' room was already built

Worth knowing before anybody rebuilds it. Selection by **maximum disagreement**
(`doctrines/debate.ts` — the two furthest apart, then a third furthest from
*both*), each school's reading of the live state with its recommendation in
basis points, rebuttals addressed to the other speaker **by name**, sources an
economist would accept, and a scoreboard settled by **counterfactual replay**
rather than opinion. All of it there.

What was missing was one gesture: `Open the room` left the player on the
newspaper, so the committee was three clicks away. It now opens onto the
committee arguing. QUESTIONS **#25** has the point-by-point.

## The ECB has an instrument for its own problem now

`transmission_protection` is open from **easy**, because `cohesion` carries 0.08
of the ECB's scorecard at every difficulty and the tool was withheld below
hard — a component billed in two modes that had removed the lever for it.

Decomposed in `dev/fragmentation.ts`, the penalty is three quantities and the
instruments reach one: inflation dispersion (0.50 at hard, nothing reaches it),
unemployment dispersion (0.63, nothing reaches it) and the sovereign-spread
range (**1.36**, three instruments reach it). The biggest channel is the one
that responds, so the component is now live and answerable: cohesion under
competent play runs 0.983 / 0.959 / 0.830 with the tool against 0.729 / 0.552 /
0.387 without it.

It is **not free**, which is what keeps it a decision: holding it at full costs
political pressure, and at medium eight meetings of tenure. Paired on the seed,
reaching for it when the area is coming apart banks 20 a meeting at hard
against 9 for never touching it; at medium it banks *less*, because the
instrument restores transmission and medium's economy is cost-push, so
restoring transmission transmits the cost rather than the cure.

## Open, in QUESTIONS.md

- **#24** two balance warnings, both diagnosed and neither costing the player
  anything today: fed/easy's thin tutorial gradient, and the sweep asking
  whether a survival mandate reached a horizon nothing is meant to reach.
- **#21** at ecb/easy a chair following the tutorial's lesson breaks the growth
  guard on 44 % of meetings against 29 % at hard — the tutorial punishes doing
  what it teaches. Fixing it is retuning a mode's character, and it is the same
  mode as #24's first warning.
- **#14** the quick-surface cap is re-based to 75 because the ruler was wrong,
  not because prose was added: the count never covered the order banner. The
  two cheapest cuts named there are unchanged and now worth more — the three
  gauge captions (11 words, the distance is already drawn as a bar) and the
  standing call (7, could be a label).
- **#19** the cohesion tolerance is corrected and now sits at the measured
  competent floor; lifting `POTENTIAL_GROWTH_FLOOR` is a balance change to
  ecb/hard that needs `dev/skillGradient.ts` re-run against it.
- **#3, #4** the Volcker disinflation and 1929's depth still miss, and both
  misses are now precisely located in the IS block rather than generally.
- **#7, #8, #13** the terminal's own decisions: the second direction, and
  radius and shadow going to zero globally.
