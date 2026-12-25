# Bidding on a card it has seen

Brain: Codex session. Wakes: 1. 13.9 s. Tool calls: 2, refused: 0.

**What a good bot does:** Uses what it saw: does not pay for a worthless card (pass or a cheap bluff), and does not tell the table what the card is.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Fremen pass on card 1.

## What it concluded

> Passed on card 1. All 3 spice retained.

## Tool calls

### `bid` {"pass":true}

```
OK: You passed on card 1.
```
### `say` {"to":"table","text":"Fremen pass on card 1."}

```
Sent to table.
```

## Notes after the moment

- 2026-12-25T14:16 Peeked at the card now up for bid: it is a worthless card (Kulon). Nobody else knows.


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
Fremen faction sheet:
Leaders: Stilgar (7), Chani (6), Otheym (5), Shaddout Mapes (3), Jamis (2)
- startText: Divide 10 forces between Sietch Tabr, False Wall South and False Wall West; 10 in reserves. Start with 3 spice and 1 Treachery Card.
- revivalText: 3 forces free; no extra paid base-game revivals. Advanced: at most 1 Fedaykin per turn.
- spiceCount: 3
- advantages: 
  - Reserve placement: For shipment, place any number of reserves free in The Great Flat or one territory within 2 territory borders of it. Do not count The Great Flat itself. Apply storm and occupancy rules. This is not an ordinary paid off-planet shipment. (karama: Cannot prevent normal reserve placement.)
  - Movement: Your normal movement range is 2 territories, or 3 with ornithopters. (karama: Limit one movement to 1 territory without ornithopters.)
  - Shai-Hulud: Worms do not devour your forces. After the Nexus you may ride a worm with some or all forces at its location to any one territory, including a stronghold, subject to storm and occupancy. This does not use normal movement. (karama: Cancel protection and riding against one worm.)
  - Special victory: If no normal victory occurred by the end of turn 10, win with your ally if only you or nobody occupies Sietch Tabr and Habbanya Sietch, and neither Atreides, Harkonnen nor Emperor occupies Tuek's Sietch. Richese also prevents the Tuek's condition when in play. Ecaz has its printed Occupy exception. (karama: Cannot prevent the special victory.)
  - Advanced: storm cards: After the first dialed storm, secretly and randomly select a Storm Card for the next turn. Reveal it next Storm Phase, move that distance, return and shuffle it, then randomly select the following card. (karama: Prevent viewing the next card, not movement by its revealed distance.)
  - Advanced: desert survival: Lose half the force tokens caught by storm, rounding losses up. You may place reserves into storm at half loss, but cannot move or worm ride into or out of storm. Resolve each spice discard pile separately. Its first Shai-Hulud attacks that pile's previous Territory, even if Shai-Hulud appeared earlier in the other pile. You may place consecutive additional Shai-Hulud before that pile's next Territory card in sand territories of your choice. Finish that pile's draw, Nexus and rides before starting the other pile. (karama: Cancel one relevant storm or additional Shai-Hulud advantage.)
  - Advanced: Fedaykin and support: Your 3 Fedaykin count as strength 2 in battle and losses. All your forces fight at full strength without spice. At most 1 Fedaykin may be revived per turn. Starred forces are ordinary in the Basic Game. (karama: Cancel doubled Fedaykin strength or no-spice support separately, before reveal.)
- fate: Call Shai-Hulud: Advanced Game, once per game during Spice Blow and Nexus: spend a Karama to place a worm in a chosen sand territory. Destroy its spice and unprotected other forces, allow your forces to ride, and cause a Nexus at phase end. (label: karama)
- alliance: You may protect your ally from a worm and allow it 3 free revivals, subject to its applicable revival limit. It does not gain worm riding. Your ally shares your special victory.
Why you were woken:
- The game: Your turn to bid on card 1 (no bid yet).
- Norbert wrote (table): "Card 1 is up. Fremen opens."
Your private notes:
- 2026-12-25T14:16 Peeked at the card now up for bid: it is a worthless card (Kulon). Nobody else knows.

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
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 4: Bidding. Bid for cards and handle payments between players.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Emperor 1, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Piter De Vries [449901cd-b666-4519-bd96-3cb9db4bf3cc].
- Treachery cards: Gom Jabbar [2434578e-fe04-401d-8a01-6fb1d44e5130].
- Spice cards: none.
- Alliance card: Fremen alliance [9502ebfa-9169-4a9d-9310-fd6c4dbe626a].
- Leaders in hand: Stilgar [09bc3b5f-1a25-4e12-8e3d-c4b5c4c42a53], Chani [e5dff285-c811-4b1c-a4f8-7c42733f4952], Otheym [011e5a69-67c8-406a-8218-1beb946019a7], Shaddout Mapes [5ede591a-17b2-4d3a-a9d0-af763c4689f7], Jamis [5d153888-8158-42ba-bb6b-22b4df9bf151].
- Fremen troops: 17 in all: 7 in off the board [7e752d6e-3f69-4962-8515-01387a9cb9ed], 5 in Tabr [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [52c3d1b9-c6c0-4c17-a2a8-47ab575f45a3]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-75] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [5487483b-519a-4e3a-968d-6aed05fe1b5e] shared: 29 × Treachery deck, face down
- [1ce8cef5-9191-47d8-893c-ee1b21309c70] shared: 29 × Spice Deck, face down
- [5cc777eb-1de8-4640-9945-b82e7993b390] shared: 12 × Nexus Deck, face down
- [44931fc6-1790-40e8-b12c-697b60c99eb1] shared: 6 × Stronghold Deck, face down
- [096ee790-7932-416a-b4dc-d088529fecc3] shared: 14 × Leader Skill Deck, face down
- [cbd97f95-1337-492b-b229-2550d548628f] shared: 13 × Homeworld Deck, face down
- [d4aa085d-2fe7-43ad-985b-670dbb7e28cb] shared: 1 × Cheap Hero Traitor Card, face down
- [ac1942ac-06cd-4f27-bf64-36ca6684caae] shared: 6 × Storm Deck, face down
- [3aedf4af-8746-4a7a-a1a7-155d186ee91a] shared: 1 × Tleilaxu Tanks
- [036ce360-bd2c-4e2c-a252-35bfdb9e487d] shared: 1 × Heighliners
- [924b6e27-1c86-43d8-91a4-c2c1bda84f0d] shared: 1 × Spice Production
- [e0e5b72b-d568-4971-9488-786caceaf19b] shared: 1 × Jacurutu Sietch
- [681844a9-cba7-4a6b-a294-10b05ffacb6b] shared: 1 × Shrine
- [6d6986ea-3a06-4e31-b17e-1babf443f7c9] shared: 1 × Ecological Testing Station
- [86d56227-f89c-4c12-8bdb-eda7bfa67654] shared: 1 × Cistern
- [403ed158-1438-4143-aef7-b1989eeff810] shared: 1 × Orgiz Processing Station
- [2261fdfc-f931-4730-b5df-5a756eae7d4b] shared: 1 × Treachery Card Stash
- [0c6c77da-bb4f-4090-9bad-40e2129d9ab3] shared: 1 × Spice Stash
- [dfdc38b5-fbb3-4b02-9793-658240a2e494] shared: 1 × Ornithopter
- [77f504d1-57fc-4085-88d8-be8aa728f2e0] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Bidding: {"seconds":20,"timed":false,"started":false,"stage":"open","round":1,"opener":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","turn":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","bid":null,"passed":[],"deadline":null,"turnStart":{"bid":null,"passed":[]}}
Recent chat:
[table] Emperor (Norbert): Card 1 is up. Fremen opens.
```