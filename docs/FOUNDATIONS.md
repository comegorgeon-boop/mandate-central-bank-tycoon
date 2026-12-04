# Foundations — clarity, interface, dopamine (BRIEF phase 2)

The shared system every mode is built on, the euro-area campaign included.
One rule draws the line: **choosing well is the player's job; knowing what
they can do, what they must reach and where to go is ours.**

## 1. The opening: a game that is really smaller at the start

Not a tutorial mode and not folding. Every mandate opens with **one figure,
one lever, one objective**, and the rest arrives one element at a time, each
announced by one sentence that says *why now*. Defined once, in
`src/simulation/opening/opening.ts` (pure, engine-side, so the score and the
screens read the same schedule):

| meeting | arrives | the one sentence |
| --- | --- | --- |
| 1 | inflation, the rate, the 2 % zone | "One number, one dial. Bring inflation into the zone." |
| 2 | **employment** | "Your rate moves jobs too — and they count from now." |
| 3 | **the trade-off** (what a move buys and costs) | "Now every move has a price. Read it before you pay it." |
| 4 | **shocks** (the live-shocks lid, bulletins) | "The world pushes back. Shocks hit between meetings." |
| 6 | **the wager** (forecast call) | "You can bet your credibility on a forecast." |
| 8 | **the advisers** (the room, the debate) | "Your committee wants a word. Open the room when you doubt." |
| 10 | **the full desk** (every instrument your difficulty allows, markets, press) | "The whole desk is yours." |

ECB adds **cohesion** (member spreads) with the full desk; scenarios run the
same ladder compressed into their first three meetings, because a historical
mandate starts in the middle of the story.

**You are only charged for what you can see.** The banked score of meeting
*k* counts only the components introduced by *k*. A score that charged a
first-meeting player for unemployment they were not shown would be a trap.

**The curve** (elements on the default phone screen, measured by
`tools/firstFive.mjs`, filled in as built):

| meeting | 1 | 3 | 6 | 10 |
| --- | --- | --- | --- | --- |
| before | 30+ figures, 10 tabs, ~620 words | | | |
| target | 3 elements | 5 | 7 | full |
| built | inflation gauge + zone, dial, order (16 words) | + jobs & growth gauges, trade-off panel, recap | + shocks lid, cause bar, dispatches, wager | full desk, room door (steady 46-59 words) |

## 2. A destination always visible

Each target is a **gauge with a landing zone**: a track, a shaded zone (the
target and its scoring tolerance, from config), the player's cursor inside or
outside it, and the arrow of the last move. Inside the zone it says so in a
word. A distance bar is not a destination.

## 3. Recaps

- **After each decision**: one card at the next meeting — a big figure and a
  line, from the counterfactual: what last meeting's choice did against
  holding. Replaces the ten-line "decision lands" wall (folded below it).
- **End of each year** (8 meetings) and **end of the mandate**: the big recap —
  what happened, what your choices did, your score, and one lesson with the
  theory named.
- **Resuming a saved game**: where you were, in three lines.

## 4. Congratulations

Alarms fire for crises; nothing fired when things went well. Now:
**crossings** (inflation back under a threshold, a gauge entering its zone),
**streaks** (three meetings running of inflation falling), and the **banked
score ticking up on screen** every meeting. Rules: transitions only, never a
state; at most one per meeting; capped per mandate; computed in
`src/simulation/explain/cheers.ts` from the session, like the bulletin.

## 5. Less text

The word cap goes down again; anything that can be shown instead of written
is shown. The figure cap stays on the phone.

## 6. The five-minute test

`tools/firstFive.mjs` walks a newcomer from arrival to the third decision and
captures every screen in order; `tools/firstFivePage.mjs` makes the one page
to look at in thirty seconds, each screen with one line: *does this screen
say what the player can do and what they must do now?*

## 7. The interface redo (2f) — what landed, what moves to phase 4

**Landed in phase 2:** the quick surface is redone in the terminal direction —
gauges as destinations (track, zone span, motion cursor), the recap strip,
the cheer line, the one-line setup and the three-line briefing. Contrast
audited across 760 states with no failure.

**Moves to phase 4** (propagation): the full room (tabs, desk, the case),
the result page and the records page get the same treatment, and the year
recap reaches the full room. Phase 4 is by definition "the foundations on
every screen"; doing the room here would have been phase 4 early and phase 3
late.
