# The euro-area campaign — design (BRIEF phase 3)

The flagship. Everything else in the game is a mandate; this is a **history
you can change**: you are the euro area's monetary authority from the first
attempts to fix European exchange rates to the present, and between the
eras you sit at the treaty table deciding how much of a federation to build.

## The one idea

**Every insurance you build costs sovereignty, and sovereignty is what the
governments came in with.** A federal budget absorbs a shock that would have
broken a member — and it moves the area a rung up Balassa's ladder, which
the voters of the creditor members have to accept. A common debt lowers the
spreads — and every member now pays for every other member's choices. The
game never says which architecture is right. It measures what yours does.

The ladder (Balassa, 1961) is the campaign's progress bar, drawn on every
treaty screen: free-trade area → customs union → common market → economic
and monetary union → political union. The trilemma (Mundell; Rodrik's
political version for the treaty table) is the aid that explains why the
rungs cannot be skipped.

## Structure

A **campaign** is a sequence of **eras**. Each era is a short mandate on the
existing engine (members, spreads, the bulletin, the opening — all of it)
with its own starting conditions, dated events and members. Between eras:
the **treaty table**.

| # | era | years | what the player does | what it teaches |
| --- | --- | --- | --- | --- |
| 0 | Prologue: the snake and the EMS | 1972–1979 | keep a currency inside its band against the anchor currency; leave or realign | the trilemma, by losing to it |
| 1 | The EMS crisis | 1992–1993 | defend the peg through German reunification's tight money | why fixed-but-adjustable breaks; the case for one currency |
| 2 | The launch | 1999–2001 | one rate for eleven economies; Greece asks to join | one size fits none; nominal vs real convergence |
| 3 | The calm and the East | 2002–2007 | spreads collapse, credit booms in the periphery; admissions | the imbalances nobody priced |
| 4 | The sovereign crisis | 2008–2012 | the 2010 scenario, played on *your* architecture | the doom loop; lender of last resort; "whatever it takes" |
| 5 | The pandemic and the energy shock | 2020–2023 | a symmetric shock, then a supply shock with fragmentation | common debt, SURE, TPI |
| 6 | The future | 2024– | sandbox: your federation against random shocks | no dominant architecture |

**Sandbox replay of 2010–12** is era 4 with the treaty table opened at the
start: rebuild the architecture and replay the same shocks.

## The treaty table

Between eras the governments convene. The player proposes; each proposal has
a **price in sovereignty** (rungs and fractions of rungs) and must pass the
Council: members vote by their economic interest (creditor/debtor position,
debt loading, exposure), never by national character. A proposal that passes
changes the engine for the rest of the campaign.

| lever | engine effect (what it buys) | the cost it carries |
| --- | --- | --- |
| Federal budget (size, % of area GDP) | transfers to a member in a bad shock (Kenen) | sovereignty; creditor members object |
| Common debt (eurobonds) | spreads load less on member debt | moral hazard: member discipline erodes |
| Banking union (supervision → resolution → deposit insurance) | breaks the bank–sovereign loop: banking stress stops loading on spreads | sovereignty over banks; deposit insurance is the step creditors refuse |
| Fiscal rules (deficit/debt ceilings, sanctions) | restrains member deficits | pro-cyclical: austerity in a downturn deepens it |
| Lender of last resort (OMT-type, then TPI-type) | caps spreads when markets panic, conditional or not | credibility and legal challenge; moral hazard |
| EU unemployment reinsurance (SURE-type) | cushions member unemployment in a common shock | small, temporary; partial by design |
| Labour mobility (portability) | member unemployment gaps close faster (Mundell) | brain drain from the periphery |
| Structural funds (ERDF-type) | slow real convergence (lower structural gaps) | slow; budget |
| Minimum-wage framework | narrows labour-cost competition | nominal rigidity, less internal devaluation |

**Neutrality.** Every lever is a trade-off measured by the engine: insurance
against moral hazard, discipline against pro-cyclicality. Calibration target
(and test): **no architecture dominates** across the shock sets — for each
lever there is a shock set where taking it loses.

## Admissions and breakup

- **Admissions** (Greece 2001; the East from 2007) are proposals too: a
  member joins with its own structure; the player sees the convergence
  criteria (nominal) beside the real-convergence gaps the criteria do not
  measure.
- **Breakup**: a member under unbearable stress can leave. The exit has a
  cost the engine computes: redenomination of its debt, a devaluation that
  raises foreign-held debt, a risk premium, and contagion to the remaining
  members' spreads. An exit can end the campaign (the euro breaks) or leave
  a smaller area.

## The policy mix

From era 2 the player sees the area's fiscal stance (sum of member budgets
and the federal budget) beside the rate: IS–LM–BP, in pictures. With rules
binding and every member consolidating, the rate is alone; that is the
mechanism by which the fiscal rules lever can lose.

## Strategic depth, measured

Three reference strategies are played by the soak on every era:
**expert** (reads the members and builds the architecture the shocks need),
**naive** (follows the order line and never touches the treaty table) and
**bad** (builds every lever, or none, regardless). The three figures —
cumulative banked score, members lost, sovereignty spent — must separate
(expert > naive > bad) by a margin the tests set.

## The advisers debate

The doctrines already argue at every meeting. The treaty table adds a
federalist, an ordoliberal and a sovereigntist voice — positions, never
people — arguing each proposal from the measured state.

## Rules that hold

- The only real quotation is "whatever it takes" (Draghi, July 2012).
  Everything else attributed is paraphrased as a position, not a quote.
- No sentence of the handout appears anywhere: ideas and references, our
  words. `docs/PROGRAMME.md` maps each concept to where it lives.
- Members are characterised economically only (debt, industry, energy,
  labour cyclicality), as `config/members.ts` already requires.

## First playable (target 14 December)

1. Campaign hub page (`/campaign`) with the eras as chapters.
2. The treaty table with the ladder and four levers (federal budget,
   banking union, fiscal rules, lender of last resort) wired into the engine.
3. Eras 2 (launch, fictional-but-dated) and 4 (the 2010 scenario on your
   architecture) playable.
4. The ladder, the sovereignty price and the measured outcome on the result.

Then the prologue, admissions, breakup, the remaining levers, eras 3, 5, 6.

## The construction mode's economy (`src/simulation/euro/history.ts`)

The rate game's engine is a chair's model: one aggregate, member dispersion
around it. An architect needs the opposite — a model where a member's crisis
can stay a member's crisis or become everyone's. So construction runs on its
own small, transparent model: one step a year from 1999 to 2024, seven
members, six state variables each (output gap, unemployment, inflation,
debt, spread, bank stress, plus competitiveness). The ECB follows a rule;
the player is the architect. Every channel is one mechanism from the course,
named in the code: Walters (one rate, lower real rates where inflation is
higher), the credit boom building bank fragility, the doom loop, De Grauwe's
self-fulfilling spreads without a lender of last resort, forced austerity on
losing market access, internal devaluation, Okun by member with hysteresis,
furlough schemes in 2020, moral hazard (budgets loosen and reforms wait
under a guarantee, rules hold part of it back), and the exit (debt revalued
upward, devaluation, a bank run, contagion; a large member's exit or two
exits break the union).

### What actually happened — the calibration targets

Held loosely: an annual model of seven members is held to orders of
magnitude, and `history.test.ts` checks the bands, not the decimals.

| quantity | record | source | model band |
| --- | --- | --- | --- |
| Spain, unemployment peak | 26.1 % (2013) | Eurostat, une_rt_a | 20–28 % |
| Greece, unemployment peak | 27.5 % (2013) | Eurostat, une_rt_a | 18–31 % |
| Germany, unemployment | never above ~11 % (2005) | Eurostat | below 12 % |
| Italy, 10-year spread over the Bund, annual average | ≈ 400 bp (2012: 5.5 % vs 1.5 %) | ECB long-term interest rate statistics | 200–500 bp |
| Spain, same | ≈ 435 bp (2012) | ECB, same | 300–600 bp |
| Greece, same | > 1,300 bp (2011), ≈ 2,100 (2012) | ECB, same | above 600 bp (the model is low here, deliberately capped by the exit mechanic) |
| Spreads before 2008 | a few dozen bp | ECB | below 80 bp in 2005 |
| ECB policy rate after 2009 | at or near zero | ECB | 0 in 2009 |
| Exits | none | — | none on the historical timeline |

Starting positions are rounded 1999 values (AMECO); every parameter is
chosen, not estimated, and listed in one block (`P`) at the head of the
file.

### The three figures (BRIEF phase 3 B), on the real shocks

| strategy | what it does | exits | peak unemployment | verdict* |
| --- | --- | --- | --- | --- |
| expert | supervision 2004, resolution and portability 2006, conditional backstop and a small federal budget 2008, deposit insurance and reinsurance 2010 | none | Spain 19 % | 32 |
| what happened | the institutions at their real dates | none | Spain 24 % | 47 |
| naive | never returns to the table after Maastricht | Greece, Spain — **the union breaks** | Spain 36 % | 129 |
| bad | strict rules, no insurance, a wage floor that blocks adjustment | Greece, Spain — **the union breaks** | Spain 41 % | 129 |

\* output lost + half the excess unemployment + 15 per exit + 40 for a
breakup + 0.25 per tenth of a rung of sovereignty; lower is better; for
comparison only, the screen shows the figures.

**Neutrality.** Everything at maximum does best on the real shocks (it is,
after all, a federation) and loses the calm decade to a lighter build: in a
decade without a crisis its moral hazard and its sovereignty are paid for
nothing. And a calm Council will not vote it. Tested.

## Before the euro: 1950–1998 (`src/simulation/euro/founding.ts`)

A separate yearly model for the decades that made the euro (CAMPAGNE-EUROPE step 2). Eight economies: Germany, France, Italy, the Netherlands, "Belgium and the rest", the United Kingdom, Spain, Greece. The union's policy is a trade rung (Balassa: coal and steel, free-trade area, customs union and common market, single market), the CAP (none, income aids, guaranteed prices), the money regime after Bretton Woods (float, band, a band anchored on the mark, a single currency with or without an independent bank), capital freedom and the cohesion funds.

Mechanisms, one per theory: catching up (Solow, Ben-David), trade creation and diversion (Viner, Krugman, Cecchini — of the single market's gain, the competition share, 1.6 points of Cecchini's 4.3–6.4 %, needs a common competition policy: merger and state-aid control, 1989), the CAP's waste and transfers, the exchange rate absorbing asymmetric shocks (Mundell, Friedman), the inflation bias (Barro–Gordon) and imported credibility (Giavazzi–Pagano), the incompatible quartet (Padoa-Schioppa), the real-wage gap (Bruno–Sachs), hysteresis (Blanchard–Summers), and lost competitiveness inside a fixed rate.

**Industrial policy** (QUESTIONS #56): European champions on Airbus's model, in place of the competition policy, lose that same competition share. They add no strategic-trade gain (Brander–Spencer), because Airbus's measured net gain to Europe is close to nil: a small loss once subsidies are counted (Baldwin and Krugman 1988), or a small gain that went mostly to travellers (Neven and Seabright 1995).

**The social chapter** (QUESTIONS #56, `support.ts`) moves support, not output. Its price per country reads public social spending around 1990, % of GDP, rounded from OECD SOCX: Belgium, Denmark, France and the Netherlands 25; Finland 24; Austria 23; Germany 21; Italy and Spain 20; Ireland 17; Britain and Greece 16; Portugal 12. The East, with no 1990 series, is set at 17, under the 20 % the course gives for central and eastern Europe.

**The record it is held to** (rounded; Maddison for growth per head, AMECO/OECD for prices and unemployment; `founding.test.ts` checks orders of magnitude, not decimals):

| | 1950–73 growth per head | 1974–92 | inflation 1975 | 1980 | 1990 | unemployment 1960 | 1985 | 1993 |
|---|---|---|---|---|---|---|---|---|
| Germany | 5.0 | 2.1 | 6 | 5 | 3 | 1 | 7 | 8 |
| France | 4.0 | 1.9 | 12 | 14 | 3 | 2 | 10 | 11 |
| Italy | 5.0 | 2.4 | 17 | 21 | 6 | 5 | 10 | 10 |
| United Kingdom | 2.4 | 1.8 | 24 | 18 | 8 | 2 | 11 | 10 |
| Spain | 5.8 | 1.9 | 17 | 16 | 7 | 2 | 21 | 22 |
| Greece | 6.2 | 1.3 | 13 | 25 | 20 | 5 | 8 | 9 |

**Known misses** (not bent): growth after 1973 is about half a point too low for France and Italy; British inflation falls too slowly in the 1980s and British unemployment stays too low (the domestic disinflation of 1979–83 is not modelled); German unemployment stays near 3 % instead of 7–8 %; Spain's 1980s unemployment reaches 10–16 %, not 21 %.

**The score of the era** (`foundingVerdict`) is on the euro model's scale: output lost, half the excess unemployment, half the inflation off 2 %, less integration's level gain. A permanent level gain counts every year it lasts, so the trade ladder weighs more than any cycle: it is the course's lesson that the first rungs brought most of Europe's prosperity.
