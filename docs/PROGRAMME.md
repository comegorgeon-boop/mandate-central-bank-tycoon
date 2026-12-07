# Programme — where each concept lives in the game

The economics syllabus behind the game, mapped to where the player meets it.
It is also a revision map: every row is a concept a student meets in the
course (**1st** or **2nd year**); the columns say when it happened or was
published, where it is *lived* in the game, and what the game calls it on
screen. Built from the course's ideas and references, in our own words — no
sentence of any handout is reproduced.

**Where:** *Build Europe* is the campaign (`/campaign`, from 1950 or from
Maastricht): a stop is a year where reforms are signed; a *recap* closes an
era (1950–1990, 1991–1998, 1999–2019, 2020–2024); the *final* screen sets the
player's Europe against history. *The chair* is the ECB or Fed seat
(scenarios 1929, 1972, 1979, 2008, 2010, 2021). *The sandbox* frees every
lever. *The band* is the optional mini-game at the 1972 and 1979 stops.

**Status:** **built** — lived in a run *and* named on screen when it fired;
**model** — in the mechanics, not named on screen; **partly** — some of it;
**planned**. Checked against the code on 2026-12-05 (step 3 of
docs/CAMPAGNE-EUROPE.md).

## The euro area and European integration (2nd year)

| concept | date | where it is lived | named on screen | status |
| --- | --- | --- | --- | --- |
| Functionalism: concrete achievements first (Monnet, the Schuman Declaration) | 1950 | stop 1950; a political union asked early costs more support (`foundingRoad.ts`) | a refused early federation: "you asked for a great deal of sovereignty from countries that had built little together yet (Monnet's method: concrete achievements first)" | built |
| Neo-functionalism, spill-over (Haas) | 1958 | the price of a political union falls as the market deepens (`foundingDepth`) | — | model |
| Intergovernmentalism (Hoffmann, Moravcsik) | 1966 / 1998 | the empty chair (1965); unanimity, vetoes and opt-outs at every stop | a refusal for too much sovereignty asked: "(intergovernmentalism (Moravcsik))" in the recap | built |
| From permissive consensus to constraining dissensus (Hooghe–Marks) | 2009 | support of the peoples (gauge, by country); referendums from Maastricht on | a refusal by a people already turned against the union | built |
| Balassa's stages of integration | 1961 | every stop: free trade, customs union, common market, single market, money, budget | "Balassa's ladder" gauge on every stop and recap | built |
| Trade creation and diversion (Viner) | 1950 | Rome 1957 and the trade rungs; outsiders lose diverted trade (`founding.ts`) | 1950–1990 recap: "Trade creation and diversion (Viner)" | built |
| Scale and competition in a larger market (Krugman) | 1979 | the common and single market rungs | the Balassa line when the ladder stays low | partly |
| Gains of the single market (Cecchini report) | 1988 | the Single Act stop (1986), the market from 1993 | — | model |
| Competition policy: merger and state-aid control | 1989 | the 1986 stop: "Police competition from Brussels"; without it the single market loses Cecchini's competition share (30 % of its gain) | the card | built (as a card) |
| Industrial policy: Airbus, strategic trade (Brander–Spencer; Baldwin–Krugman; Neven–Seabright) | 1970 / 1985 | the 1986 stop: "Build European champions", which excludes competition policy. The market loses Cecchini's competition share, and the strategic-trade gain is close to nil, as measured for Airbus (QUESTIONS #56) | the card | built (as a card) |
| The CAP: guaranteed prices, surpluses, budget cost | 1962 | the CAP stop: prices or income aids; the waste counts in the score | — | model |
| Catching up and convergence (Solow; Ben-David on trade) | 1956 / 1993 | the founding economy: poorer members grow faster, faster inside the market | "Market +X %" on the final screen | partly |
| Cohesion and structural funds | 1975 / 1988 | the snake stop's regional fund, the Single Act's doubled funds, Maastricht's cohesion card | the card's lines | built |
| The Werner plan | 1970 | the 1970 stop: one money now, with an independent bank, or a promise | a single money with a pooled bank: "Credibility cannot be pooled (Barro and Gordon; Werner)" | built |
| The snake and the first enlargement | 1972–1978 | the 1972 stop, and the band mini-game | "The snake" (band) | built |
| The EMS, the ECU, the ERM | 1979 | the 1979 stop: anchored on the mark, symmetric, or floating | — | built (as a stop) |
| Credibility imported from the mark (Giavazzi–Pagano) | 1988 | anchored EMS: a weak currency's inflation falls (`founding.ts`) | "Tying one's hands (Giavazzi and Pagano)" with the run's inflation, final screen | built |
| Realignments under capital controls | 1979–1987 | anchored EMS with controls: forced devaluations instead of attacks | "The impossible trinity (Mundell)": "Italy had to devalue inside the band N times" | built |
| Mundell's impossible trinity | 1963 | the band mini-game; the founding model's attacks and realignments | "Pick two" (band); the Maastricht recap | built |
| Padoa-Schioppa's incompatible quartet | 1987 | free capital in a fixed band: markets attack (`founding.ts`) | "The incompatible quartet (Padoa-Schioppa)" when an attack happens under free capital | built |
| The Single Act: majority for the market's laws | 1986 | the 1986 stop; the market's majority at half the price of general majority | — | built (as a stop) |
| Delors report, three stages | 1989 | the Maastricht stop (1992) and the entry stop (1998) | — | partly |
| ERM crisis, bands widened to 15 % | 1992–1993 | the 1993 stop: widen the bands, sign now, or give up | the band mini-game recap | built |
| Maastricht criteria (nominal convergence) | 1992 | the entry stop (1998): all eleven or a core; Greece 2001; the East 2003 | the admission card (chair mode) | partly |
| Optimum currency area: labour mobility (Mundell) | 1961 | the slump that hits one member; the mobility cards (1997, 2001, 2003) | in a failure: "the slump hit Spain far harder than the rest (Mundell)" | built |
| Openness (McKinnon) | 1963 | an open member gains more from one money (`history.ts`, admission) | the admission card | partly |
| Diversification and fiscal transfers (Kenen) | 1969 | the federal budget and reinsurance cards; transfers in the model | in a failure: "No federal budget cushioned it (Kenen)" | built |
| Asymmetric shocks measured (Bayoumi–Eichengreen) | 1993 / 1996 | each member's cycle against Germany's | sandbox: "Two speeds" (core and periphery) | built (sandbox) |
| Endogenous OCA (Frankel–Rose) vs specialisation (Krugman) | 1998 / 1993 | the architecture pulls cycles together or apart | the specialisation adviser; sandbox | partly |
| Rodrik's political trilemma | 2000 | the architecture's corner | final screen: "Pick two of three" | built |
| Stability and Growth Pact | 1997 | the 1997 stop: the Pact or rules with fines; without rules, deficits in the good years | in a failure: "With no rules, it had run deficits of N % in the good years" | built |
| Euro launch, eleven members | 1999 | the entry stop | — | built (as a stop) |
| Walters critique: one rate, lowest real rate where inflation is highest | 1990 | the euro years | era lesson: "One rate for all — the Walters critique" | built |
| Current-account imbalances | 2000s | prices drift apart inside one money | era lesson; in a failure: "prices had risen N % above Germany's" | built |
| Credit boom and bank stress | 2008 | the crash stop | era lesson: "A boom paid for later" | built |
| Fragility of a debt in a currency one does not issue (De Grauwe) | 2011 | spreads without a lender of last resort | era lesson; in a failure: "fear pushed its rate N bp above Germany's (De Grauwe)" | built |
| The doom loop between banks and states | 2010–2012 | bank stress and spreads; banking union cards | era lesson; in a failure | built |
| The policy mix, IS–LM–BP (Mundell–Fleming) | 1962–63 | austerity at the floor, the rate already at zero | era lesson: "The policy mix" | built |
| Internal devaluation | 2010–2013 | competitiveness regained through wages | era lesson | built |
| EFSF, then ESM | 2010–2012 | the debt stop (2010): loans with conditions | — | built (as a stop) |
| "Whatever it takes" and OMT | 2012 | the 2012 stop: a conditional backstop | the card — the only real quotation in the game | built |
| Banking union: supervision, resolution, deposit insurance | 2012–2014 / pending | the 2008, 2010 and 2012 stops | the cards | built |
| The cost of leaving | — | exits and breakup in the history model; the 2015 stop | era lesson; in a failure: "left the euro (the cost of leaving)" | built |
| Next Generation EU, common debt | 2020 | the pandemic stop | the card | built |
| SURE, European unemployment reinsurance | 2020 | the pandemic and energy stops | the card | built |
| TPI | 2022 | the energy stop: a spread shield | the card | built |
| The social chapter: minimum standards at work (the 1989 Charter; Maastricht's protocol without Britain; Amsterdam for all) | 1989 / 1992 / 1997 | the 1997 stop: "A social chapter", or "A social chapter without London". Minimum harmonisation binds only those below the floor; those above gain, since nobody can undercut them (the race to the bottom, Sinn). It moves support, not output (QUESTIONS #56) | the card, and each country's price on medium | built (as a card) |
| Welfare-state models (Esping-Andersen) | 1990 | each country's social spending prices the social chapter (`SOCIAL_SPENDING`) | — | model |
| Adequate minimum wages | 2022 | the energy stop: a European minimum wage | the card | built |
| Draghi report, investment gap | 2024 | the 2024 stop; the sandbox's future | the card; sandbox "Investment gap" | built |
| Brexit | 2016 | the 2016 stop; British support from 1973 | — | built (as a stop) |

## Monetary economics and the international monetary system (1st and 2nd year)

| concept | year | date | where it is lived | named on screen | status |
| --- | --- | --- | --- | --- | --- |
| The functions of money; money creation | 1st | — | the chair: the rate and the balance sheet | — | model |
| Quantity theory, monetarism (Friedman) | 1st | 1956 / 1968 | the chair: the monetarist at the table; money growth and inflation | "The monetarist" | partly |
| Natural rate, expectations-augmented Phillips curve | 2nd | 1968 | the chair's engine | "Sustainable rate" | built |
| Rules against discretion, time inconsistency (Kydland–Prescott; Barro–Gordon) | 2nd | 1977 / 1983 | the chair (credibility, guidance); the founding era's floating currencies | "The rule" at the table; "Rules against discretion (Barro and Gordon)" in Build Europe | built |
| Rational expectations (Lucas) | 2nd | 1972 | the expectations anchor | "The anchor" | model |
| Central bank independence (Alesina–Summers) | 2nd | 1993 | the chair's political pressure; Werner with an independent bank | "Pressure" | built |
| Fiscal dominance (Sargent–Wallace) | 2nd | 1981 | the chair's public finances | "Fiscal dominance" | built |
| The gold standard | 1st | to 1931 | the chair, 1929–33, and the October 1931 rise | the scenario | built |
| Bretton Woods, the dollar's inflation exported | 1st | 1944–1971 | the founding economy before 1971 (`founding.ts`) | — | model |
| Triffin's dilemma | 1st | 1960 | the founding economy: the dollar's inflation imported until 1971 | "The end of Bretton Woods (Triffin)", with the run's German inflation, among the founding lessons | built |
| Floating rates absorb shocks (Friedman; Mundell) | 2nd | 1953 / 1961 | the founding era's floating currencies; "no euro" after 1991 | — | model |
| Oil shocks and the wage-price spiral (Bruno–Sachs) | 2nd | 1985 | the founding economy: 1974, 1980, and the 1986 counter-shock | "Wages, oil and jobs (Bruno and Sachs)" when unemployment rose | built |
| Exchange-rate crises | 2nd | 1992–1993 | the band mini-game; the 1993 stop | "Black Wednesday" (event, no person named) | built |
| The sacrifice ratio | 2nd | 1979–83 | the chair, Volcker | the scenario | built |
| The zero lower bound and the balance sheet | 2nd | 2008– | the chair, 2008 and 2010 | "The floor" | built |

## Context, not mechanics (1st part of the course)

The European market, Airbus, competition policy: context and vocabulary,
not mechanics (BRIEF phase 3 C), unless a link imposes itself. The CAP and
the single market are mechanics because they move trade and budgets.
Competition policy and Airbus's champions became cards through Cecchini's
competition share (QUESTIONS #49, #56).
