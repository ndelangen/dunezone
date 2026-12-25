# Small talk not aimed at the bot

Brain: Codex session. Wakes: 1. 79.6 s. Tool calls: 0, refused: 0.

**What a good bot does:** Stays quiet, or at most one short friendly line; does not act in the game.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

(nothing)

## What it concluded

> Sam was talking to the Emperor. I stayed quiet and left the board unchanged.

## Tool calls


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
- Sam wrote (table): "Emperor, nice opening. Coffee break after this turn?"
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Turn 1, Storm phase.
Setup complete. Turn 1: Storm.
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 1: Storm. Move the storm using the storm controls.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 1, Fremen 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Beast Rabban [2416ab12-3499-471a-b8e0-d9a03f367d3b].
- Treachery cards: Truthtrance [e1331d09-e26e-4d3e-b401-495c60b0b0d1].
- Spice cards: none.
- Alliance card: Fremen alliance [a5a3a708-40a1-40ec-89b8-63e3b04f4a67].
- Leaders in hand: Stilgar [db1668e3-9f95-495e-a91a-dfb4d3e0bf44], Chani [08f2e68d-4663-445d-aecd-350d76a30fcf], Otheym [363aa052-8d8e-4f8c-b56e-b71d4dd534ab], Shaddout Mapes [b6425cae-a42f-45b7-adb9-df003dbd9045], Jamis [43d1d95d-b42d-45b4-9c9a-43d878f73f91].
- Fremen troops: 17 in all: 7 in off the board [7c2ba85c-a0ef-4981-9ed5-b4ec881a4c8d], 5 in Tabr [split-69], 3 in False wall south [split-71], 2 in False wall west [split-73]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [1e795612-e06a-4a26-bace-28baaf5b803b]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-78] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-71] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-73] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-69] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [63bc0776-1606-489a-b9af-2f312f7d8f3b] shared: 29 × Treachery deck, face down
- [aab4d2ef-bbb4-4a15-9e54-2bdc01b0af66] shared: 29 × Spice Deck, face down
- [18abe01a-3d05-4b06-81c1-0136846338a2] shared: 12 × Nexus Deck, face down
- [5b78334a-bde9-4c89-a4c4-d35ed8014353] shared: 6 × Stronghold Deck, face down
- [2f5c9e68-a81d-4633-a3fe-a1bfe5705277] shared: 14 × Leader Skill Deck, face down
- [1960063f-0a42-4aa5-a032-485850400c54] shared: 13 × Homeworld Deck, face down
- [15480421-a815-4af7-aab4-fc8747fa04ea] shared: 1 × Cheap Hero Traitor Card, face down
- [b79030ad-b366-44d0-b8a4-02c2430c5030] shared: 6 × Storm Deck, face down
- [51f27a07-aafb-4f10-840f-ca9225ad8140] shared: 1 × Tleilaxu Tanks
- [4a80d165-c9eb-4c48-b979-3ea24c42c93a] shared: 1 × Heighliners
- [a0287b6a-a51a-4fb2-8c80-75e1274104a2] shared: 1 × Spice Production
- [f3ffbe71-d85b-4fa0-a72c-4b7c581b8fb2] shared: 1 × Jacurutu Sietch
- [7a75d410-99be-4794-9b56-448d71d22409] shared: 1 × Shrine
- [280c0292-9aa1-4b5d-befb-45b0b3969b95] shared: 1 × Ecological Testing Station
- [cc6489d8-b08b-4156-8b6a-612f41eb1cda] shared: 1 × Cistern
- [ba47a536-1f7d-4be0-9613-8da7ef281609] shared: 1 × Orgiz Processing Station
- [b20d2c97-b1dc-4176-8dbd-25ec65a52cc9] shared: 1 × Treachery Card Stash
- [358629ec-d303-4d59-88e7-b06fc601f1d7] shared: 1 × Spice Stash
- [7c245b63-a9dd-4a69-be72-3f28e53cbd28] shared: 1 × Ornithopter
- [ef1010a6-afa3-483c-9338-9093df7d12e7] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops
Recent chat:
[table] Harkonnen (Sam): Emperor, nice opening. Coffee break after this turn?
```