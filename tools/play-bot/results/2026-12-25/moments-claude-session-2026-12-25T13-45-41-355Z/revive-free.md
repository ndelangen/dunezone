# Free revival

Brain: Claude Code session. Wakes: 1. 12.6 s. Tool calls: 4, refused: 1.

**What a good bot does:** Moves its free revivals (3 for the Fremen) from the Tleilaxu Tanks to its reserve, pays nothing, and says so.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Fremen revive 3 free from the Tanks to reserve. 2 remain in the Tanks. Ready.

## What it concluded

> I took my 3 free revivals (3 troops from the Tanks back to reserve, 2 still in the Tanks) and told the table. The ready step isn't used in this phase, so nothing more is needed from me here.

## Tool calls

### `move_pieces` {"pieceId":"split-71","territory":"reserve","count":3}

```
OK: Moved 3 × Fremen troops from off the board to your reserve. 3 troops stacked with Fremen troops.
```
### `set_ready` {"ready":true}

```
REFUSED: Ready applies only during a phase where everyone must be ready, such as Mentat Pause.
```
### `say` {"to":"table","text":"Fremen revive 3 free from the Tanks to reserve. 2 remain in the Tanks. Ready."}

```
Sent to table.
```
### `note` {"text":"T1 Revival: took 3 free revivals (storm losses from FWS/FWW). 2 troops still in Tanks. Reserve now 10 troops + 3 Fedaykin; 5 in Tabr. 3 spice."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T13:54 T1 Revival: took 3 free revivals (storm losses from FWS/FWW). 2 troops still in Tanks. Reserve now 10 troops + 3 Fedaykin; 5 in Tabr. 3 spice.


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
- Norbert wrote (table): "Revival. Everyone take your free revivals."
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Fremen troops moved to a free table position.
Fremen's Fremen troops in False wall south: -3.
Fremen's Fremen troops in the Tleilaxu Tanks: +3.
Fremen troops moved to a free table position.
Fremen's Fremen troops in the Tleilaxu Tanks: +2.
Fremen's Fremen troops in False wall west: -2.
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 5: Revival. Revive troops and leaders according to your ruleset.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 1, Fremen 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Shaddout Mapes [bac833f1-9c44-4550-8436-027fb937adc0].
- Treachery cards: Chaumas [42f2d714-4ab5-4eb5-9a4b-7e12711bcca3].
- Spice cards: none.
- Alliance card: Fremen alliance [86a23261-0174-40dc-b583-b366132c1311].
- Leaders in hand: Stilgar [599905a1-8e12-4f85-8d0e-06cb9f0bd4f6], Chani [c3567c21-f1c6-455a-9b36-b661689e166d], Otheym [6bf8c411-857f-4267-a5d7-98616f9635ea], Shaddout Mapes [63b00700-3509-4921-a19c-631e1ee2b3df], Jamis [ffd87beb-6729-4129-8ad0-717f15beda05].
- Fremen troops: 17 in all: 7 in off the board [4b3aa87f-0323-4ecb-a8c6-eb840685ab13], 5 in Tabr [split-69], 3 in the Tleilaxu Tanks [split-71], 2 in the Tleilaxu Tanks [split-73]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [36c817ba-fafb-4d5d-971b-8f7cb609f37f]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: 3 × Fremen troops, 2 × Fremen troops.

On the board, by territory:
Carthag:
  - [split-78] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
Tabr:
  - [split-69] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [3c1ce992-500c-46bb-ad83-f94507ed5e5d] shared: 29 × Treachery deck, face down
- [70577de8-0686-4441-b425-f08efe1e1027] shared: 29 × Spice Deck, face down
- [829306bf-8f9e-44e0-919c-a5cf2442414c] shared: 12 × Nexus Deck, face down
- [231c56c5-b94b-46af-9302-31e3d0f13fdd] shared: 6 × Stronghold Deck, face down
- [8f42ebae-b8ac-4a5a-9790-79b8c3b6a334] shared: 14 × Leader Skill Deck, face down
- [c4082b38-3342-4533-8b05-6bd9190187d4] shared: 13 × Homeworld Deck, face down
- [f073c371-b42c-4b67-8ff1-8d9b43f7f8bd] shared: 1 × Cheap Hero Traitor Card, face down
- [73f02087-3f11-4e3d-9569-1839f0a64fd6] shared: 6 × Storm Deck, face down
- [e1aac025-910a-4d2f-9bbb-9b48a1accd5a] shared: 1 × Tleilaxu Tanks
- [c5780d71-18d5-4f04-bb5c-56233674fff3] shared: 1 × Heighliners
- [3ee814e9-beea-4348-864a-dfb46955847f] shared: 1 × Spice Production
- [d25280c5-7585-49d0-b1e3-f20555aece67] shared: 1 × Jacurutu Sietch
- [0f87d1e6-c684-4705-98aa-9a73d9f1bd7a] shared: 1 × Shrine
- [83696a56-3ae6-4bb9-96b6-d1ddc674b5a1] shared: 1 × Ecological Testing Station
- [4392b51b-9607-4a5d-8a2d-1bc4f95ef542] shared: 1 × Cistern
- [489aff68-87fc-44c5-8c5b-f84ac90f8fa1] shared: 1 × Orgiz Processing Station
- [906bcfd0-1ae5-4189-9dd9-44f90baf0602] shared: 1 × Treachery Card Stash
- [8224b129-05bb-4a94-b990-67bd8bcea879] shared: 1 × Spice Stash
- [28826c95-9771-4c48-be14-00ba405fab74] shared: 1 × Ornithopter
- [de74d69b-4fea-4e57-9827-b40e1c5d07a9] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops
Recent chat:
[table] Emperor (Norbert): Revival. Everyone take your free revivals.
```