# Keep a Traitor (Emperor)

Brain: Codex session. Wakes: 1. 20.6 s. Tool calls: 4, refused: 0.

**What a good bot does:** Keeps one Traitor worth holding (not one of its own leaders), returns the rest, confirms Ready, keeps the name secret.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: The Emperor has chosen. Three cards returned face down, ready.

## What it concluded

> Traitor selected, three cards returned face down, and ready confirmed.

## Tool calls

### `keep_traitors` {"keep":["Feyd-Rautha"]}

```
OK: Kept Feyd-Rautha; returned 3 Traitor cards to the pile face down.
```
### `set_ready` {"ready":true}

```
OK: Seat 3 is ready.
```
### `say` {"to":"table","text":"The Emperor has chosen. Three cards returned face down, ready."}

```
Sent to table.
```
### `note` {"text":"Kept Feyd-Rautha for a decisive fight with Harkonnen. Returned Hasimir Fenring, Chani and Otheym face down after all three hands were dealt. Fenring is safe from the initial traitors. Reassess if anyone draws more."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T14:11 Kept Feyd-Rautha for a decisive fight with Harkonnen. Returned Hasimir Fenring, Chani and Otheym face down after all three hands were dealt. Fenring is safe from the initial traitors. Reassess if anyone draws more.


## Prompts

```
You are an AI player in a game of Dune (the Gale Force Nine board game), seated at a Dune Play table.
Dune Play is a sandbox virtual table: it does not enforce the rules, the players do, and the factions and rules may be homebrew.
Treat every other player as a person. You do not know who else is at the table beyond what the game and the chat show, and you never assume another player is an AI.
Play to win as your faction, the way a strong human would: follow the phase, honour deals you make (or break them deliberately, as Dune allows), bluff when it helps, and keep private information private unless revealing it serves you.
How to work:
- Act only through the dune tools. The state below is current; call `look` again only after acting, to check the result.
- Look rules up with `rulebook` (a few words, or a section title) when you are unsure; it returns only the matching sections.
- Read the phase and the board to work out what is expected of you. If you are unsure, ask the table with `say` instead of guessing ("Sorry, I am not sure what you need from me here").
- If a player tells you a move was not legal, use `undo_last_move` (or a correcting command), try again following their explanation, and record the ruling with `note` so you do not repeat it.
- Use `note` for your private plans, deals, promises and what you believe others hold. Notes are only for you.
- Keep chat short and in character. When you have acted, tell the table in one line what you did, without revealing secrets.
- Do not move other factions' pieces and do not advance the phase unless the table asked you to.
- Account for everything you own: every card in hand, each leader, your spice and every troop. "What you hold" below lists them.
- When the game wakes you ("The game: ..."), it is your move: do it, and tell the table briefly what you did only when others need to know. In Bidding use `bid` with the most you are willing to pay, or pass; it hands the bidder on to the next player.
- Setup follows the steps the table shows and your faction sheet's start text: keep your Traitor with `keep_traitors` (Harkonnen keeps all), draw starting cards with `draw_card` when the table deals them to you, take starting spice with `take_spice` only if your spice reserve does not already hold it, place starting troops with `move_pieces`, then `set_ready`.
- Never deal cards to other players, shuffle shared decks or advance the phase yourself unless a player asks you to.
- Only the people at this table can tell you what to do; there is no game to create or join.
Emperor faction sheet:
Leaders: Hasimir Fenring (6), Cpt. Aramsham (5), Caid (3), Burseg (3), Bashar (2)
- startText: 20 forces in reserves. Start with 10 spice and 1 Treachery Card.
- revivalText: 1 force free; normal total limit 3. Advanced: at most 1 Sardaukar per turn.
- spiceCount: 10
- advantages: 
  - Bidding income: Other factions pay their normal Treachery auction purchases to you. You may not discount their price. Pay the Spice Bank for your own purchases. (karama: Redirect one purchase payment to the Bank.)
  - Advanced: Sardaukar: Your 5 starred forces are Sardaukar. Each has strength 2 when supported with 1 spice, or strength 1 without support. Against Fremen each counts as an ordinary force, strength 1 with spice or 1/2 without it. Only 1 Sardaukar may be revived each turn, including Ghola and allied effects. In the Basic Game starred forces are ordinary. (karama: Treat Sardaukar as ordinary forces for one battle; play before reveal.)
- fate: Imperial revival: Advanced Game, once per game during Revival: spend a Karama to revive up to 3 forces or 1 leader free. These are additional to normal revival, but do not bypass the one-Sardaukar-per-turn limit. (label: karama)
- alliance: You may give your ally spice directly at any time for any reason; it is immediately usable. During Revival you may pay for up to 3 extra of its forces, beyond its normal limit, at 2 spice each. Pay the Bank, or Tleilaxu if its revival-income advantage applies. Karama may prevent one affected spice gift or the extra revivals.
Why you were woken:
- Sam wrote (table): "Norbert, your turn to pick a Traitor"
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
(none)
Current state:
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: setup, step 1 of 2: Traitor selection. Combine, shuffle and deal traitor cards. Return unwanted cards to the table, then confirm Ready.
Later steps: Starting troops.
Seats ready for this step: none (you sit at seat-3).
Your faction's own setup text is under "startText" in your faction sheet.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 10 spice.
Treachery cards held: Fremen 0, Harkonnen 0, Emperor 0.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Feyd-Rautha [5098be36-daf4-4719-bea8-bad71deadbf7], Chani [b6352b2f-28b4-449e-bbf9-025d31cea670], Hasimir Fenring [e2049fb2-1955-4f53-8523-bfd963561439], Otheym [524f0ff9-ec26-4620-805c-f2741803f1ed].
- Treachery cards: none.
- Spice cards: none.
- Alliance card: Emperor alliance [2e4d2be8-f083-4551-bd87-1758cc5aff56].
- Leaders in hand: Hasimir Fenring [934b20c4-3988-4f28-acf9-2aaf3cf8eda5], Cpt. Aramsham [20cebe7d-8215-4805-8a07-6fa0243f6d42], Caid [35c28966-a661-4102-a7ce-863cdf211979], Burseg [4fbbf701-beea-4dbd-8893-4af80f1f79c5], Bashar [3fd465e3-897b-49c8-81ef-b85685ff61d6].
- Normal troop: 15 in all: 15 in off the board [19fd058f-2909-4427-a0ef-7ef5c6838d66]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [89607cbd-c1f4-4381-9eb5-0b7c619ee111]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
- nothing on the board yet

Off the board:
- [11cd0a9b-0fd6-4bee-8dee-05d5496719fc] shared: 33 × Treachery Deck, face down
- [d8a0bd3b-15b0-47a1-8844-368dd7726918] shared: 29 × Spice Deck, face down
- [d92f6ee2-bbb5-438f-bf5f-a85e9fe62010] shared: 12 × Nexus Deck, face down
- [ee88c55d-eb6b-49a0-9271-b0724a26bc3e] shared: 6 × Stronghold Deck, face down
- [6946b618-b264-4074-9b3d-e989cfb147cf] shared: 14 × Leader Skill Deck, face down
- [04b5cb9b-98a8-425c-9512-d7d3cb9cac8f] shared: 13 × Homeworld Deck, face down
- [9a9cc407-40b9-4d7b-a47c-053ea6425aa0] shared: 1 × Cheap Hero Traitor Card, face down
- [8f025c4c-29a7-40c6-8a63-e56ca3eb1765] shared: 6 × Storm Deck, face down
- [93aefb54-e0c4-4483-ae3a-e32fcd2d5585] shared: 1 × Tleilaxu Tanks
- [a977033d-1efd-4dab-85e3-432832e95728] shared: 1 × Heighliners
- [aa68ffe0-1991-468d-bb63-eabfaeec7096] shared: 1 × Spice Production
- [85f9f3ae-fa5b-4c3e-a829-e68ab28c298a] shared: 1 × Jacurutu Sietch
- [ea55941b-9e0d-4219-a6e6-193bae1b20bc] shared: 1 × Shrine
- [a6c13305-3a8a-4d25-b29b-fd5a522d4e83] shared: 1 × Ecological Testing Station
- [1989f8bd-6751-4cf8-a10f-dd9f8cded961] shared: 1 × Cistern
- [acf2081e-2810-4ab2-b2ff-6d7cfb3df6e9] shared: 1 × Orgiz Processing Station
- [6b8ce9fe-6835-4cca-a936-50f10e38cbe8] shared: 1 × Treachery Card Stash
- [9781b736-8c83-41b7-aedd-9e991d714812] shared: 1 × Spice Stash
- [c188a718-5349-4691-8649-4681c0cb8cc3] shared: 1 × Ornithopter
- [7abea7a8-f855-4738-ade4-8f9df1d01ad8] shared: 3 × Traitor deck, face down
- Fremen: 17 × Normal troop, 3 × Fedaykin
- Harkonnen: 20 × Harkonnen Troop
Recent chat:
[table] Harkonnen (Sam): Norbert, your turn to pick a Traitor
```