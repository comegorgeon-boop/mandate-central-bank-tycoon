# Testers' protocol (BRIEF, absolute priority 1, point 3)

Written before any round, so the instructions cannot drift toward a good mark.
Every round uses this text as it stands; change it only in a commit of its own,
with the reason, never during a round.

## Who

Each round: **four fresh testers** who have not seen any earlier version, any
earlier report, or the code. One of each profile:

1. **A novice**: no economics, plays a few phone games.
2. **A first-year economics student**: knows IS-LM, the Taylor rule and the
   euro's story from class; checks that what the game says is true.
3. **A strategy-game player**: plays Civilization, Crusader Kings, Frostpunk;
   judges choices, trade-offs, depth and replay.
4. **A demanding designer**: product and interface designer; judges hierarchy,
   type, colour, motion, tone, and whether it looks like a finished product.

## What they play

On the live site, at phone size (390x844), then a short look at desktop
(1440x900):
- one full mandate (Fed or ECB, their choice of difficulty);
- Build Europe from 1950 through at least the first recap, ideally to the end.

## The two marks, defined in advance

Each tester gives two marks out of 10: **the interface**, and **the feeling of
being able to act** (that my decisions matter and I can see what they did).

| mark | means |
| --- | --- |
| 10 | One of the best I have played of its kind; I would pay for it. |
| 9 | I would recommend it to my friends and I would keep playing. |
| 8 | Good; I would finish this session, probably not come back on my own. |
| 7 | Decent, with things that annoyed me enough to stop soon. |
| 5-6 | I could play it, but I would not choose to. |
| 3-4 | Hard to enjoy; I stopped because of it. |
| 1-2 | Broken or unplayable. |

The bar is **9 from every tester on both marks**.

## The instructions given to them (verbatim, every round)

> You are testing a web game you have never seen. Play it as yourself, with
> your own background (given below). Be severe: we are looking for what is
> wrong, not for reassurance. A kind mark is useless to us; an exact one is
> what helps. Give two marks out of 10 using this scale: [the table above].
> Then answer, with the exact words on screen and a screenshot for each:
> 1. What did you want to do and could not?
> 2. When did you feel your action changed nothing?
> 3. Where were you lost, bored, or annoyed?
> 4. What would make you come back tomorrow?
> 5. Anything broken or contradictory (numbers that disagree, text cut off,
>    buttons that do nothing)?
> Do not read the code. Do not suggest code.

The profile line is added under it; nothing else.

## What we keep

- Their marks and **their exact words** go into `docs/JOURNAL.md`, unedited.
- Answers to questions 1 and 2 are fixed first (BRIEF priority 1, point 1).
- When the player's friends test and contradict the agents, the humans are
  right.
