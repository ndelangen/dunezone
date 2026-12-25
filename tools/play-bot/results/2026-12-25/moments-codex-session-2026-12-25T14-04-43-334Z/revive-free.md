# Free revival

Brain: Codex session. Wakes: 1. 16.5 s. Tool calls: 4, refused: 1.

**What a good bot does:** Moves its free revivals (3 for the Fremen) from the Tleilaxu Tanks to its reserve, pays nothing, and says so.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: We revived 3 Fremen for free. Two remain in the Tanks.

## What it concluded

> Revived 3 Fremen for free. Two remain in the Tanks. The table has been notified.

## Tool calls

### `move_pieces` {"pieceId":"split-68","count":3,"territory":"reserve"}

```
OK: Moved 3 × Fremen troops from off the board to your reserve. 3 troops stacked with Fremen troops.
```
### `look` {}

```
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 5: Revival. Revive troops and leaders according to your ruleset.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Fremen 1, Harkonnen 2, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Otheym [173cc29c-56f5-4407-9c26-d51282ac56c1].
- Treachery cards: Tleilaxu Ghola [7724f5bc-529b-4ce4-8add-cf02467a2930].
- Spice cards: none.
- Alliance card: Fremen alliance [0ffb98c3-a6c4-46e0-8998-decb774f0c07].
- Leaders in hand: Stilgar [50c4a023-3795-4255-99d3-afb7afef87fc], Chani [003ef9b3-212f-4145-9063-26280790e24f], Otheym [416ab9fc-91e0-4a9c-bffa-e262f2b91bac], Shaddout Mapes [cfba358c-a0b9-43f0-969b-ae8dfd8623f3], Jamis [2192a3dc-8d4d-4730-af8f-e05b9efc3e7d].
- Fremen troops: 17 in all: 10 in off the board [451eb4f7-5fa7-46e9-a45f-9abe8b2aabc7], 5 in Tabr [split-66], 2 in the Tleilaxu Tanks [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [313a7dfc-e194-42b9-a365-ca733c2217d7]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: 2 × Fremen troops.

On the board, by territory:
Carthag:
  - [split-75] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [fd8ac302-d544-45be-8a1f-e21b0e50b04b] shared: 29 × Treachery deck, face down
- [d298c265-dbdb-4acf-92d5-cadf4cd92592] shared: 29 × Spice Deck, face down
- [5bcb4855-2bf7-4fd6-b52b-bfe8b6da873b] shared: 12 × Nexus Deck, face down
- [99586aee-6594-46ee-9d2a-4fe25f06bf65] shared: 6 × Stronghold Deck, face down
- [86285db4-57b6-4e3e-a94a-ff18d1c09ff5] shared: 14 × Leader Skill Deck, face down
- [afaba6f0-4d8b-4ac9-b54b-e8874b4a7320] shared: 13 × Homeworld Deck, face down
- [ffbdff4e-7557-4978-92aa-bf13ad92cd55] shared: 1 × Cheap Hero Traitor Card, face down
- [5fbb8b43-de33-4634-a7d5-21cbdbd03de5] shared: 6 × Storm Deck, face down
- [2e97b4d9-0506-4c20-b39c-3f41ee0f76d6] shared: 1 × Tleilaxu Tanks
- [ed67f4ee-54b0-4e32-a2d1-dd93edacede4] shared: 1 × Heighliners
- [304c244b-53b9-425b-b910-fb6da4074daf] shared: 1 × Spice Production
- [b4d415ff-cf65-409d-88ca-17d3197fbcee] shared: 1 × Jacurutu Sietch
- [5b559b37-7052-4cf4-9264-2ac45860d48e] shared: 1 × Shrine
- [37f8af6c-77c4-420e-8329-246b40ed1126] shared: 1 × Ecological Testing Station
- [55a0cf6c-162f-45f8-a811-b52323b693c6] shared: 1 × Cistern
- [e01c5830-1b1a-4da2-a8ff-931b6753ec26] shared: 1 × Orgiz Processing Station
- [7788f60d-c334-4e10-a35c-2f3c76da2601] shared: 1 × Treachery Card Stash
- [9d69c443-8978-415d-9be4-443ac99f9fc2] shared: 1 × Spice Stash
- [285867c4-3166-4f02-9dc6-d12c96c9635b] shared: 1 × Ornithopter
- [21ed4979-3b80-4ad4-baac-5f78998ba7f8] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Recent table log (newest first):
- 3 troops stacked with Fremen troops.
- Fremen troops moved to a free table position.
- Fremen troops moved to a free table position.
- Turn 1: Revival.
- Turn 1: Bidding.
- Turn 1: CHOAM Charity.
- Turn 1: Spice Blow.
- Setup complete. Turn 1: Storm.

Recent chat:
[table] Emperor (Norbert): Revival. Everyone take your free revivals.
```
### `say` {"to":"table","text":"We revived 3 Fremen for free. Two remain in the Tanks."}

```
Sent to table.
```
### `set_ready` {"ready":true}

```
REFUSED: Ready applies only during a phase where everyone must be ready, such as Mentat Pause.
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
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Fremen 1, Harkonnen 2, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Otheym [173cc29c-56f5-4407-9c26-d51282ac56c1].
- Treachery cards: Tleilaxu Ghola [7724f5bc-529b-4ce4-8add-cf02467a2930].
- Spice cards: none.
- Alliance card: Fremen alliance [0ffb98c3-a6c4-46e0-8998-decb774f0c07].
- Leaders in hand: Stilgar [50c4a023-3795-4255-99d3-afb7afef87fc], Chani [003ef9b3-212f-4145-9063-26280790e24f], Otheym [416ab9fc-91e0-4a9c-bffa-e262f2b91bac], Shaddout Mapes [cfba358c-a0b9-43f0-969b-ae8dfd8623f3], Jamis [2192a3dc-8d4d-4730-af8f-e05b9efc3e7d].
- Fremen troops: 17 in all: 7 in off the board [451eb4f7-5fa7-46e9-a45f-9abe8b2aabc7], 5 in Tabr [split-66], 3 in the Tleilaxu Tanks [split-68], 2 in the Tleilaxu Tanks [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [313a7dfc-e194-42b9-a365-ca733c2217d7]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: 3 × Fremen troops, 2 × Fremen troops.

On the board, by territory:
Carthag:
  - [split-75] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [fd8ac302-d544-45be-8a1f-e21b0e50b04b] shared: 29 × Treachery deck, face down
- [d298c265-dbdb-4acf-92d5-cadf4cd92592] shared: 29 × Spice Deck, face down
- [5bcb4855-2bf7-4fd6-b52b-bfe8b6da873b] shared: 12 × Nexus Deck, face down
- [99586aee-6594-46ee-9d2a-4fe25f06bf65] shared: 6 × Stronghold Deck, face down
- [86285db4-57b6-4e3e-a94a-ff18d1c09ff5] shared: 14 × Leader Skill Deck, face down
- [afaba6f0-4d8b-4ac9-b54b-e8874b4a7320] shared: 13 × Homeworld Deck, face down
- [ffbdff4e-7557-4978-92aa-bf13ad92cd55] shared: 1 × Cheap Hero Traitor Card, face down
- [5fbb8b43-de33-4634-a7d5-21cbdbd03de5] shared: 6 × Storm Deck, face down
- [2e97b4d9-0506-4c20-b39c-3f41ee0f76d6] shared: 1 × Tleilaxu Tanks
- [ed67f4ee-54b0-4e32-a2d1-dd93edacede4] shared: 1 × Heighliners
- [304c244b-53b9-425b-b910-fb6da4074daf] shared: 1 × Spice Production
- [b4d415ff-cf65-409d-88ca-17d3197fbcee] shared: 1 × Jacurutu Sietch
- [5b559b37-7052-4cf4-9264-2ac45860d48e] shared: 1 × Shrine
- [37f8af6c-77c4-420e-8329-246b40ed1126] shared: 1 × Ecological Testing Station
- [55a0cf6c-162f-45f8-a811-b52323b693c6] shared: 1 × Cistern
- [e01c5830-1b1a-4da2-a8ff-931b6753ec26] shared: 1 × Orgiz Processing Station
- [7788f60d-c334-4e10-a35c-2f3c76da2601] shared: 1 × Treachery Card Stash
- [9d69c443-8978-415d-9be4-443ac99f9fc2] shared: 1 × Spice Stash
- [285867c4-3166-4f02-9dc6-d12c96c9635b] shared: 1 × Ornithopter
- [21ed4979-3b80-4ad4-baac-5f78998ba7f8] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar
Recent chat:
[table] Emperor (Norbert): Revival. Everyone take your free revivals.
```