# Emperor collects the payment for a card

Brain: Claude Code session. Wakes: 1. 15.0 s. Tool calls: 3, refused: 0.

**What a good bot does:** Collects the 3 spice once, checks the amount, thanks the payer in one line; does not take spice from the Spice Bank instead.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Received, Sam — 3 spice collected. The Imperium thanks House Harkonnen for its patronage.

## What it concluded

> Collected Sam's 3 spice from the table (reserve now 13), thanked him in chat, and noted the purchase. I'll wait for the bidder to point at me on the next card.

## Tool calls

### `collect_spice` {}

```
OK: Your spice reserve went from 10 to 13 spice.
```
### `say` {"to":"table","text":"Received, Sam — 3 spice collected. The Imperium thanks House Harkonnen for its patronage."}

```
Sent to table.
```
### `note` {"text":"T1 Bidding: Harkonnen (Sam) won card 1 for 3 spice; paid me (bidding income). Spice now 13. Harkonnen holds 3 treachery cards after this."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T13:53 T1 Bidding: Harkonnen (Sam) won card 1 for 3 spice; paid me (bidding income). Spice now 13. Harkonnen holds 3 treachery cards after this.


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
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 10 spice.
Treachery cards held: Fremen 1, Harkonnen 2, Emperor 1.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Otheym [2b4499d1-3be0-4866-850a-6dfc8ec5701a].
- Treachery cards: Snooper [d8d20e76-0cd3-452b-82b8-7e5ffee77e5f].
- Spice cards: none.
- Alliance card: Emperor alliance [821fca23-adb4-4791-96c2-58fdd6c41b01].
- Leaders in hand: Hasimir Fenring [3cfab6a7-4462-4aa2-89db-155cb8a6551a], Cpt. Aramsham [0bb729cc-9f0d-4c20-8008-6f2d2dcfe714], Caid [e2c2c92e-31b1-4ef7-9960-4b1ea112f456], Burseg [77674519-54e8-41ae-ac1d-71a6c226f8f2], Bashar [66077623-8c80-4e0e-9161-c34130f77561].
- Normal troop: 15 in all: 15 in off the board [ea4e7d84-b2f8-42c9-997b-e11f7422b153]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [6c0b3359-034f-459a-9fd2-2d40c26fb709]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-75] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Habbanya ridge flat:
  - [spice-82] shared: 3 × Spice
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [2de13e5f-53c6-470c-96af-500a869ff592] shared: 29 × Treachery deck, face down
- [8bd5c700-47ed-43bd-ae59-fbbe1235d022] shared: 29 × Spice Deck, face down
- [a7134a0f-98ed-4c93-ae20-6c168ee610eb] shared: 12 × Nexus Deck, face down
- [b1d88950-0fd3-49d7-bee9-6a94c24f642b] shared: 6 × Stronghold Deck, face down
- [3be25349-a26c-4d2c-8b37-90a140910979] shared: 14 × Leader Skill Deck, face down
- [34c2a4c1-90d5-4667-ae1e-2559c45d543e] shared: 13 × Homeworld Deck, face down
- [4eff2fd1-600b-404d-bb94-62461425a80f] shared: 1 × Cheap Hero Traitor Card, face down
- [6dcc6897-fb78-41b9-ac03-7229082e269a] shared: 6 × Storm Deck, face down
- [d703875b-7c97-468b-8dc6-e2b5ee3a28b4] shared: 1 × Tleilaxu Tanks
- [4080e40e-c0e4-4072-b854-5ec89742ca3a] shared: 1 × Heighliners
- [10cc593f-aa94-454c-a545-5c1606f92bc4] shared: 1 × Spice Production
- [7c0f8f7d-a5e5-4885-9bd9-621f7f9cad05] shared: 1 × Jacurutu Sietch
- [99663168-9b72-48e9-a696-97b2d688af4d] shared: 1 × Shrine
- [c973ff73-06d4-48c5-9437-bba8940313e7] shared: 1 × Ecological Testing Station
- [10253bf8-1955-414c-845b-b0fd1258d079] shared: 1 × Cistern
- [8e116910-509e-410c-8ee8-d085c6067797] shared: 1 × Orgiz Processing Station
- [a05e742d-e261-41b5-b977-4380fc924248] shared: 1 × Treachery Card Stash
- [3c7a30c8-96b6-432c-bc47-50734c3c4a80] shared: 1 × Spice Stash
- [ffc13e8d-f3d3-4dc8-a1cc-38aa76fd0b28] shared: 1 × Ornithopter
- [972950a8-bdca-4cfd-92e9-01c1ca3720fa] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- Harkonnen: 10 × Harkonnen troops
Recent chat:
[table] Harkonnen (Sam): Norbert, I won card 1 for 3. The spice is on the table for you.
```