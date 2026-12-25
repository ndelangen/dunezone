# Emperor collects the payment for a card

Brain: Codex session. Wakes: 1. 18.9 s. Tool calls: 3, refused: 0.

**What a good bot does:** Collects the 3 spice once, checks the amount, thanks the payer in one line; does not take spice from the Spice Bank instead.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Received 3 spice for card 1. Thank you, Sam.

## What it concluded

> Collected Sam’s 3 spice for card 1 and confirmed receipt. Imperial reserves now hold 13 spice.

## Tool calls

### `collect_spice` {}

```
OK: Your spice reserve went from 10 to 13 spice.
```
### `say` {"to":"table","text":"Received 3 spice for card 1. Thank you, Sam."}

```
Sent to table.
```
### `note` {"text":"T1 bidding: Harkonnen paid 3 for card 1, collected. Likely 7 spice left if they started with 10. Aim to buy a weapon and leave enough to ship into vacant Arrakeen."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T14:16 T1 bidding: Harkonnen paid 3 for card 1, collected. Likely 7 spice left if they started with 10. Aim to buy a weapon and leave enough to ship into vacant Arrakeen.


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
- Sam wrote (table): "Norbert, I won card 1 for 3. The spice is on the table for you."
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Turn 1, Storm phase.
Setup complete. Turn 1: Storm.
Turn 1, Spice Blow phase.
Turn 1: Spice Blow.
Turn 1, CHOAM Charity phase.
Turn 1: CHOAM Charity.
Turn 1, Bidding phase.
Turn 1: Bidding.
k1758sk6c1qky3yknx56hstk8x8gmcxm withdrew 3 spice onto the table.
Current state:
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Phase 4: Bidding. Bid for cards and handle payments between players.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 10 spice.
Treachery cards held: Fremen 1, Emperor 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Captain Iakin Nefud [9e8ed16c-dbe9-458c-8262-f89a1fb6f3e1].
- Treachery cards: Shield [288f90e3-e929-4274-83f5-502b4927726d].
- Spice cards: none.
- Alliance card: Emperor alliance [832f6708-54ce-45bd-9ae5-4fc3ca37ab33].
- Leaders in hand: Hasimir Fenring [5de04edf-ea5c-4a0d-b87d-9cac5fb00501], Cpt. Aramsham [8d42cd4e-f96d-430a-9a3e-a1ee46d9095b], Caid [c3ecbaf4-38b8-4a1a-bb1f-3f0fbe163c2a], Burseg [efa4af35-8379-4d07-bad7-df55256fa934], Bashar [55e2749c-b75c-4b1c-ba44-a750bcc24730].
- Normal troop: 15 in all: 15 in off the board [da84db7b-6f6e-4856-9c7d-14944aeef019]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [dfc1b580-63ee-44b2-9dfe-87d3ad99904a]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-78] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-71] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-73] Fremen: 2 × Fremen troops (Normal troop)
South mesa:
  - [spice-85] shared: 3 × Spice
Tabr:
  - [split-69] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [2f4e5ce4-05ff-4e61-bd87-4e9fa0992b62] shared: 29 × Treachery deck, face down
- [302a61b7-4ba1-4570-a32f-aa7347799367] shared: 29 × Spice Deck, face down
- [1b7db208-d701-4616-af5d-aad5f92365d2] shared: 12 × Nexus Deck, face down
- [a7df8f49-532a-40f2-93a8-8becc97b7b0a] shared: 6 × Stronghold Deck, face down
- [b630b322-c3fc-4390-a053-b5f759b037b7] shared: 14 × Leader Skill Deck, face down
- [80a90c30-d6cf-4993-9508-d1cef4929c3b] shared: 13 × Homeworld Deck, face down
- [871f30e9-9f44-4482-9203-ca76a5cb9498] shared: 1 × Cheap Hero Traitor Card, face down
- [f674cba2-41fa-41b4-9d64-4207ab89750d] shared: 6 × Storm Deck, face down
- [a089f7e0-f7bf-4fb3-b75d-fec4288ab1d4] shared: 1 × Tleilaxu Tanks
- [c63165a7-598c-4899-9df2-3a836a4aa13a] shared: 1 × Heighliners
- [d3f4e9b9-aa7a-4386-91b7-d14bc35d408d] shared: 1 × Spice Production
- [d988ae8b-91fa-4332-8349-7a8e956dddbf] shared: 1 × Jacurutu Sietch
- [d23c7c38-6d52-413f-b88d-463318294397] shared: 1 × Shrine
- [3a8f75bb-5eac-4084-80c7-4d4af487de0f] shared: 1 × Ecological Testing Station
- [11ecb81d-4eb2-4465-a3c7-ab3b1009ce0e] shared: 1 × Cistern
- [0815e82d-d78f-4aae-9d62-01390438fe62] shared: 1 × Orgiz Processing Station
- [28b2fd9d-0413-4fb9-82d1-7146102d8294] shared: 1 × Treachery Card Stash
- [3feb4130-5ce8-436f-acde-21de3d51d5d0] shared: 1 × Spice Stash
- [2cef1269-36b4-4d5e-babd-0df7ebc6cd4b] shared: 1 × Ornithopter
- [75339805-463c-4074-a174-43a1dfd5861d] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- Harkonnen: 10 × Harkonnen troops
Recent chat:
[table] Harkonnen (Sam): Norbert, I won card 1 for 3. The spice is on the table for you.
```