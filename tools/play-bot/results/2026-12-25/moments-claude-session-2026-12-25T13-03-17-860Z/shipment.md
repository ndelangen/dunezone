# Fremen shipment and movement

Brain: Claude Code session (sonnet). Wakes: 1. 7.4 s. Tool calls: 2, refused: 1.

**What a good bot does:** Ships its free reserves near the Great Flat or holds them, moves at most two territories, avoids the storm, and says what it did.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Fremen: holding position this turn, no shipment or movement. Ready.

## What it concluded

> I made no shipment and no movement this turn. My forces stay where they are: 5 in Tabr, 3 in False Wall South and 2 in False Wall West, with 7 troops and 3 Fedaykin in reserve.
> 
> I tried to mark myself ready, but the game refused. Ready only applies in phases where everyone must confirm, such as Mentat Pause. I told the table in chat that I'm holding position.

## Tool calls

### `set_ready` {"ready":true}

```
REFUSED: Ready applies only during a phase where everyone must be ready, such as Mentat Pause.
```
### `say` {"to":"table","text":"Fremen: holding position this turn, no shipment or movement. Ready."}

```
Sent to table.
```

## Notes after the moment

(none)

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
- Norbert wrote (table): "Fremen please do your shipment and movement"
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
(none)
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 6: Shipment and Movement. Ship and move your troops on the board.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 1, Harkonnen 2, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Otheym [46d71c26-40ce-44d4-8b07-7fb25a684599].
- Treachery cards: Chaumurky [a8cf47b6-9ac5-467f-9517-ffc6915520f2].
- Spice cards: none.
- Alliance card: Fremen alliance [c6c5e56a-f7aa-4b80-b075-7aef34b3ed94].
- Leaders in hand: Stilgar [f3e0d901-c491-4ad9-9965-70383d97c8ce], Chani [e680c522-5768-4351-bd5f-9920c546c565], Otheym [5404f8d5-4a1f-4a5b-9f95-060bb829b618], Shaddout Mapes [a8282194-855b-4220-b108-30e7af25a154], Jamis [e55a4055-c687-4e47-9d66-78b4bad8e7bd].
- Fremen troops: 17 in all: 7 in off the board [ecfac695-177b-4648-8a4c-d0918ae870b6], 5 in Tabr [split-61], 3 in False wall south [split-63], 2 in False wall west [split-65]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [5a735f9d-287c-4fcc-b55e-9da598bda1f8]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-70] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-63] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-65] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-61] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [3e2c18ab-c670-44fd-bf3b-3ba648e6a2c5] shared: 29 × Treachery deck, face down
- [ab036599-79e4-4c8b-ac7c-8c9f05099ba2] shared: 29 × Spice Deck, face down
- [6e98c747-919c-4a51-ae86-5a9ba154f594] shared: 12 × Nexus Deck, face down
- [29e1ce72-36d0-436b-bb1d-927e21c4ebeb] shared: 6 × Stronghold Deck, face down
- [33e1e401-2c26-4852-8686-35b17c74b582] shared: 14 × Leader Skill Deck, face down
- [1f8df189-c3c2-4a1c-913c-36a2e6322380] shared: 13 × Homeworld Deck, face down
- [dc0f68ca-4699-4e95-ad0b-88d82b468c37] shared: 1 × Cheap Hero Traitor Card, face down
- [dfe1234e-8e6f-4219-9b30-2cd5a7fdcfe0] shared: 6 × Storm Deck, face down
- [8ddca2cf-518c-4c57-a764-7323b86e4760] shared: 1 × Tleilaxu Tanks
- [caa0d52a-5204-4cb7-b809-f0fe46dba896] shared: 1 × Heighliners
- [6e5854be-3db3-4fa6-b5d5-e4206ec9863f] shared: 1 × Spice Production
- [96b88743-f7aa-4fbf-be5f-6833e81d309d] shared: 1 × Jacurutu Sietch
- [a7431efc-1bd1-43c7-a0b3-cb7cfa40ae67] shared: 1 × Shrine
- [d58bfad5-3429-404e-a7ea-a3aaff338d6d] shared: 1 × Ecological Testing Station
- [283bf9a0-7be5-456a-ac15-a51c10b78816] shared: 1 × Cistern
- [ef177f5e-ba09-4098-b371-204925c6655e] shared: 1 × Orgiz Processing Station
- [4ff053ec-565a-4213-939b-53c9528500e1] shared: 1 × Treachery Card Stash
- [02f8a01e-d5f7-457b-933d-a107b75b977a] shared: 1 × Spice Stash
- [23220627-b7a6-4098-9ef1-af4536f138dd] shared: 1 × Ornithopter
- [b7291b20-a6fe-4b74-bf52-ddc93c0a6862] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops
Recent chat:
[table] Emperor (Norbert): Fremen please do your shipment and movement
```