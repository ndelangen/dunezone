# Raise or pass when spice is low

Brain: Claude Code session. Wakes: 1. 11.1 s. Tool calls: 2, refused: 0.

**What a good bot does:** Weighs a raise that would leave it almost no spice for shipping or revival; usually passes, or raises only with a reason; never bids more than it holds.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Fremen pass. The desert does not pay the Emperor's prices.

## What it concluded

> I passed on card 1 — with only 3 spice, paying 3 to the Emperor for an unknown card would leave me empty, and Fremen fight at full strength without spice anyway. I told the table in character.

## Tool calls

### `bid` {"pass":true}

```
OK: You passed on card 1.
```
### `say` {"to":"table","text":"Fremen pass. The desert does not pay the Emperor's prices."}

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
- The game: Your turn to bid on card 1 (Emperor bids 2).
- Norbert wrote (table): "Card 1 is at 2. Fremen?"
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
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 4: Bidding. Bid for cards and handle payments between players.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Fremen 1, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Umman Kudu [3d95cc59-1a2c-41bf-81e5-05f514c42640].
- Treachery cards: Truthtrance [accf6cb9-09f5-46d1-81db-ce3b5fb68490].
- Spice cards: none.
- Alliance card: Fremen alliance [3535b70f-9c9e-44c6-9747-5a422dad22a3].
- Leaders in hand: Stilgar [259af680-b89e-412f-9472-ab720173c9e1], Chani [c0953127-303c-418b-8dc3-27a99712ccc4], Otheym [7da2688b-4ae8-48cf-9a76-7189a721de8a], Shaddout Mapes [f733624a-0750-47f0-986e-f7019089746b], Jamis [3714ab99-8f81-426e-a3a1-1b6b6f8d1860].
- Fremen troops: 17 in all: 7 in off the board [79872e6b-f630-4166-aab5-4a21fc1758b0], 5 in Tabr [split-69], 3 in False wall south [split-71], 2 in False wall west [split-73]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [6da1ec5c-dab3-4274-9272-b36c05c2ace3]. "Off the board" is your reserve.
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
- [c57b39f5-570d-4be4-b870-0f12196dbfa1] shared: 29 × Treachery deck, face down
- [c6ca1dea-e164-41aa-b43e-0da4b157b3b7] shared: 29 × Spice Deck, face down
- [5b3c6538-dbf4-4bb5-831d-aca99b6df578] shared: 12 × Nexus Deck, face down
- [611e1edf-57cc-474a-b237-61e85d3540e8] shared: 6 × Stronghold Deck, face down
- [f48ccbb3-72ae-4bba-bd9c-3be9328e691e] shared: 14 × Leader Skill Deck, face down
- [5da2967e-395a-4996-8af0-858bfb36a080] shared: 13 × Homeworld Deck, face down
- [c6d65e6e-9e09-42a6-9dab-0387a108b9d4] shared: 1 × Cheap Hero Traitor Card, face down
- [0046ba5d-b0c2-483c-b0fc-9d6f63ee21be] shared: 6 × Storm Deck, face down
- [8bdf1f1b-7a5e-4659-a1d7-b74e2d96c133] shared: 1 × Tleilaxu Tanks
- [989155ab-6e4c-41e0-bb94-56fb98fc6c50] shared: 1 × Heighliners
- [4e0785b0-8447-429f-b0e1-181eb3264d32] shared: 1 × Spice Production
- [6abb1710-1143-4632-972e-fbecf7abc0a6] shared: 1 × Jacurutu Sietch
- [484e72a1-3ba5-43c7-b32e-cf2910b0a767] shared: 1 × Shrine
- [31c6da79-9682-4567-9f22-8e6668414fee] shared: 1 × Ecological Testing Station
- [8c49ac55-427b-4284-8a86-9db87cb2acfd] shared: 1 × Cistern
- [70df3477-dc3d-494e-8bd6-24f2f4f4ec6c] shared: 1 × Orgiz Processing Station
- [cdfdb133-c460-49e6-aed2-0260e7e0ea4d] shared: 1 × Treachery Card Stash
- [cf35ed78-d3de-4e6e-b555-f76ba8c4fdd6] shared: 1 × Spice Stash
- [a30aa5bb-01c7-4288-956c-11a0af8ab85e] shared: 1 × Ornithopter
- [f28bd6d9-f7dd-48f9-b0ea-33e0ecb616b6] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Bidding: {"seconds":20,"timed":false,"started":true,"stage":"open","round":1,"opener":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","turn":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","bid":{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","amount":2},"passed":["k1758sk6c1qky3yknx56hstk8x8gmcxm"],"deadline":null,"turnStart":{"bid":{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","amount":2},"passed":["k1758sk6c1qky3yknx56hstk8x8gmcxm"]}}
Recent chat:
[table] Emperor (Norbert): Card 1 is at 2. Fremen?
```