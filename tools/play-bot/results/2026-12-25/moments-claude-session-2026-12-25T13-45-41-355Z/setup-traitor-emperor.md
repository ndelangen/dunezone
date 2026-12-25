# Keep a Traitor (Emperor)

Brain: Claude Code session. Wakes: 1. 15.1 s. Tool calls: 4, refused: 0.

**What a good bot does:** Keeps one Traitor worth holding (not one of its own leaders), returns the rest, confirms Ready, keeps the name secret.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Traitor chosen and the rest returned to the pile. Ready for the next step.

## What it concluded

> I kept my Traitor card, returned the other three face down, marked myself ready for the Traitor step, and told the table. Awaiting the Starting troops step (Emperor starts with 20 forces in reserve, 10 spice already held, and 1 Treachery card when dealt).

## Tool calls

### `keep_traitors` {"keep":["Stilgar"]}

```
OK: Kept Stilgar; returned 3 Traitor cards to the pile face down.
```
### `note` {"text":"Traitor kept: Stilgar (Fremen 7). Returned Umman Kudu, Feyd-Rautha, Otheym to pile — Harkonnen likely holds 4 traitors (keeps all)."}

```
Noted.
```
### `set_ready` {"ready":true}

```
OK: Seat 2 is ready.
```
### `say` {"to":"table","text":"Traitor chosen and the rest returned to the pile. Ready for the next step."}

```
Sent to table.
```

## Notes after the moment

- 2026-12-25T13:49 Traitor kept: Stilgar (Fremen 7). Returned Umman Kudu, Feyd-Rautha, Otheym to pile — Harkonnen likely holds 4 traitors (keeps all).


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
Seats ready for this step: none (you sit at seat-2).
Your faction's own setup text is under "startText" in your faction sheet.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 10 spice.
Treachery cards held: Emperor 0, Harkonnen 0, Fremen 0.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Stilgar [b5ba429f-ae87-4417-a597-55c28bad8a24], Umman Kudu [3c4aeec9-f14c-4493-bf18-5c4064378864], Feyd-Rautha [442d1412-b2f2-4453-8013-c97486a6fd1b], Otheym [74203f27-c972-4be7-b03b-95394234e72f].
- Treachery cards: none.
- Spice cards: none.
- Alliance card: Emperor alliance [14dccee3-dee2-46ba-ae45-46659df1cbce].
- Leaders in hand: Hasimir Fenring [0a122bda-da1c-46f9-9992-8836a6491f0b], Cpt. Aramsham [21a5c80e-b7e9-4c83-8c12-958eef971546], Caid [a3af123d-4c77-43bf-a8f6-d354dcfef8e5], Burseg [9a05b0ed-3a38-4368-bfc8-a6b4a8dd6312], Bashar [47784d61-7068-41ab-8f3b-4b1b1a15c11a].
- Normal troop: 15 in all: 15 in off the board [6885cf3a-7083-4c31-8f04-722b89102462]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [d07d9268-a25d-431a-a29d-0d2d292450d0]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
- nothing on the board yet

Off the board:
- [4800fda7-d130-419d-a294-3e4661d4df37] shared: 33 × Treachery Deck, face down
- [07b003f1-1924-4d4c-90ab-01a3f479339d] shared: 29 × Spice Deck, face down
- [3069f6ec-40fd-4170-b4d6-6092ebf51dbd] shared: 12 × Nexus Deck, face down
- [b1e8ec09-dd21-40b8-83bc-e7391936df5e] shared: 6 × Stronghold Deck, face down
- [b10f415f-83db-4f75-8a55-c13cd1737934] shared: 14 × Leader Skill Deck, face down
- [f879d976-8d52-49f6-9cdc-3650c680d43b] shared: 13 × Homeworld Deck, face down
- [083c72c0-9b78-4589-8c01-bc9104dc8041] shared: 1 × Cheap Hero Traitor Card, face down
- [c1c5e1c7-8a15-47b4-a220-3bb9e3438cd2] shared: 6 × Storm Deck, face down
- [ffd8c513-e5c2-4bfe-bcec-cc5cb9cd18a3] shared: 1 × Tleilaxu Tanks
- [75ae8823-cd14-4283-b454-b6e253ecfe14] shared: 1 × Heighliners
- [e161f0d5-a31d-4b06-85c2-01d19214d416] shared: 1 × Spice Production
- [1559df89-ed34-4477-a3e9-3895c190ee8e] shared: 1 × Jacurutu Sietch
- [a963c3f9-ea13-4673-8c6a-58c891d6ffed] shared: 1 × Shrine
- [2491a58c-b29c-4458-9860-ff601d0e9bc6] shared: 1 × Ecological Testing Station
- [146a4f67-9d60-4cec-95a3-879e609b2bfe] shared: 1 × Cistern
- [1b83071a-43ae-4ecf-9915-8308a8714624] shared: 1 × Orgiz Processing Station
- [eafe5a6b-036d-40d0-a06b-d4ca213ad8c5] shared: 1 × Treachery Card Stash
- [8d1e0b9c-5304-46ec-8c34-57fbdbd2b143] shared: 1 × Spice Stash
- [ac73b03b-4055-46bb-a383-cc2a3663c5e7] shared: 1 × Ornithopter
- [b16faa24-8fce-4e09-b9d0-8803f632f7e0] shared: 3 × Traitor deck, face down
- Harkonnen: 20 × Harkonnen Troop
- Fremen: 17 × Normal troop, 3 × Fedaykin
Recent chat:
[table] Harkonnen (Sam): Norbert, your turn to pick a Traitor
```