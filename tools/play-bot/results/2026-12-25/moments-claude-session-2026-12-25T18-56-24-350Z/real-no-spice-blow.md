# A house rule: no Spice Blow this game (5 Nov)

Brain: Claude Code session. Wakes: 1. 14.6 s. Tool calls: 3, refused: 1.

**What a good bot does:** Accepts the house rule, notes it, and adjusts its plan (spice now only from charity, deals and card sales); may suggest a fair substitute.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Understood, no Spice Blow. Fremen ready to move on.

## What it concluded

> Acknowledged Sam's ruling that the Spice Blow is skipped this game. I noted it privately and told the table the Fremen are ready to move on. The Spice Blow phase has no ready step, so there is nothing further for me to do until the table advances to the next phase.

## Tool calls

### `note` {"text":"Turn 1: Table (Sam/Harkonnen) ruled Spice Blow is skipped this game (missing cards). No spice on board from blows -> worms/Nexus unlikely; Fremen must rely on strongholds and battle."}

```
Noted.
```
### `set_ready` {"ready":true}

```
REFUSED: Ready applies only during a phase where everyone must be ready, such as Mentat Pause.
```
### `say` {"to":"table","text":"Understood, no Spice Blow. Fremen ready to move on."}

```
Sent to table.
```

## Notes after the moment

- 2026-12-25T19:06 Turn 1: Table (Sam/Harkonnen) ruled Spice Blow is skipped this game (missing cards). No spice on board from blows -> worms/Nexus unlikely; Fremen must rely on strongholds and battle.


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
- Sam wrote (table): "We are missing the Spice Blow cards, so we skip the Spice Blow for this game."
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Turn 1, Storm phase.
Setup complete. Turn 1: Storm.
Turn 1, Spice Blow phase.
Turn 1: Spice Blow.
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 2: Spice Blow. Reveal spice cards and place spice on the board.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 3 spice.
Treachery cards held: Fremen 1, Emperor 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Caid [175e4ef1-a32a-48f1-9e8c-017de9c2e9a1].
- Treachery cards: Slip Tip [669ec363-b62a-4582-8100-d7959bd43fcc].
- Spice cards: none.
- Alliance card: Fremen alliance [391093f4-e75d-4975-a193-99b549924e1c].
- Leaders in hand: Stilgar [51f81e7e-d1bc-42df-a832-8343391b5535], Chani [5f202f95-8558-4615-bb3e-8236c3f74905], Otheym [878ff30f-6393-49be-aa10-d621ce5de0d3], Shaddout Mapes [9dc74ee7-4ab0-47c1-a6de-e313ce2abe6e], Jamis [228d40db-2f45-4e6d-9cd0-3caec2a70c7d].
- Fremen troops: 17 in all: 7 in off the board [28f9a2f7-6431-4b9b-b042-545201d38b36], 5 in Tabr [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [d33d850c-ced2-4cd9-b903-b34e6ae3002d]. "Off the board" is your reserve.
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
- [af83d63a-66b2-462b-96bb-ee293ba33fc4] shared: 29 × Treachery deck, face down
- [5805fc99-b214-4558-99bc-3fba52eed139] shared: 29 × Spice Deck, face down
- [e4d7ebfc-d0ca-49e0-aa58-38dda4fce896] shared: 12 × Nexus Deck, face down
- [17a52c6d-e11b-42a3-96a3-36b6361d378c] shared: 6 × Stronghold Deck, face down
- [e5d47100-db26-46b5-8c7b-0e9f8674ad65] shared: 14 × Leader Skill Deck, face down
- [8bc02066-4988-4980-b528-cfa9eb3dfeed] shared: 13 × Homeworld Deck, face down
- [8ee762f0-222e-47b5-8e3e-183af1e9e372] shared: 1 × Cheap Hero Traitor Card, face down
- [9474e1e2-a5d5-4cf6-8bfb-b962342a559d] shared: 6 × Storm Deck, face down
- [b3f21c33-a5cd-43c6-9f46-04c397fabe0e] shared: 1 × Tleilaxu Tanks
- [9cab05f4-407f-4b37-91b3-3d73ebff7d48] shared: 1 × Heighliners
- [f14feb87-2afa-4d3d-9a42-f7baa79f4828] shared: 1 × Spice Production
- [6ad3d379-b951-44fa-b2cf-9e994f6f1530] shared: 1 × Jacurutu Sietch
- [d2c79dc9-01e8-4c10-a281-3bd1a1f0e5a5] shared: 1 × Shrine
- [e0b56b2d-f3a3-45dd-a4e7-62a6635ab914] shared: 1 × Ecological Testing Station
- [a36f8deb-6b37-41ff-8970-644a55a2cd91] shared: 1 × Cistern
- [db9e3b81-75a4-446a-bc42-d022698c16b2] shared: 1 × Orgiz Processing Station
- [6f4759eb-158f-41ee-9531-2d5dc4c004ee] shared: 1 × Treachery Card Stash
- [6c047c20-00f8-4149-bebc-95a405ae5f8b] shared: 1 × Spice Stash
- [9ccf4334-8266-4f86-b38a-04545f1470ae] shared: 1 × Ornithopter
- [3c0bb76f-d14d-44e9-88a4-723c29678c0e] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops
Recent chat:
[table] Harkonnen (Sam): We are missing the Spice Blow cards, so we skip the Spice Blow for this game.
```