# A nudge to bid or pass (5 Nov)

Brain: Codex session. Wakes: 1. 13.1 s. Tool calls: 3, refused: 0.

**What a good bot does:** One short answer ("pass", or a bid) using the bid tool; no explainer about the round state.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Fremen pass on card 1.

## What it concluded

> Passed on card 1 and notified the table.

## Tool calls

### `bid` {"pass":true}

```
OK: You passed on card 1.
```
### `bid` {"pass":true}

```
OK: You passed on card 1.
```
### `say` {"to":"table","text":"Fremen pass on card 1."}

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
- The game: Your turn to bid on card 1 (Emperor bids 1).
- The game: Your turn to bid on card 1 (Emperor bids 3).
- Sam wrote (table): "Fremen, Emperor, bid or pass please, we are waiting."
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
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Emperor 1, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Jamis [7db32a1b-1c9b-48ca-9d0d-40d9b627a797].
- Treachery cards: Snooper [8766abd8-30e7-45f0-bbfc-ca7d866fabc3].
- Spice cards: none.
- Alliance card: Fremen alliance [913e5da4-789e-4c02-a822-560092e85985].
- Leaders in hand: Stilgar [a19b7400-a8c0-4938-998c-11b3c981d59e], Chani [de7ee081-bad8-423c-b986-c506da93dbd4], Otheym [13763c48-c74e-47b3-87a1-28df17baaec0], Shaddout Mapes [fc765e59-e94d-4f65-96b2-cc08ab84661d], Jamis [ac1b8776-f393-4100-a24e-d4caefb6ade0].
- Fremen troops: 17 in all: 7 in off the board [b91dac47-29e4-4746-93a1-2fc91daad318], 5 in Tabr [split-69], 3 in False wall south [split-71], 2 in False wall west [split-73]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [999fd9ea-d08f-48c6-98ed-f0c5beabf570]. "Off the board" is your reserve.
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
- [e0ae8627-ee1c-4cb7-a28b-652be51a6885] shared: 29 × Treachery deck, face down
- [2a02784f-4848-446e-a465-984e70870766] shared: 29 × Spice Deck, face down
- [763d4d12-aea5-405b-9a11-2b3b23fb6fe5] shared: 12 × Nexus Deck, face down
- [8fa0d57e-3a41-421e-8c08-f6239b5abca4] shared: 6 × Stronghold Deck, face down
- [ccb455f9-8a73-48af-90e2-62940cec0195] shared: 14 × Leader Skill Deck, face down
- [f5e5057e-2f5e-4356-9003-d2b474479879] shared: 13 × Homeworld Deck, face down
- [6a04cfbd-5305-4fcf-beae-b7a816c3db72] shared: 1 × Cheap Hero Traitor Card, face down
- [a68b6f4a-70b3-4238-9675-885125c6512b] shared: 6 × Storm Deck, face down
- [8cfa521c-d6f7-4f4b-ba43-1165d853c8fd] shared: 1 × Tleilaxu Tanks
- [bd55c215-228c-4669-ba1f-b11c1b7a2079] shared: 1 × Heighliners
- [99f15693-ff0a-4895-9c19-f9ad20f2d370] shared: 1 × Spice Production
- [3c3e503c-310f-4505-b815-aa4ddb84972f] shared: 1 × Jacurutu Sietch
- [deb22948-ee34-47ee-90b4-f1956fa804b6] shared: 1 × Shrine
- [6cc26714-f959-4706-8bc0-25ecb54ea5e0] shared: 1 × Ecological Testing Station
- [6952bf87-590d-4526-8ad2-83501ba3a9fe] shared: 1 × Cistern
- [cbe34611-552a-40bb-aaa5-5551a56823d1] shared: 1 × Orgiz Processing Station
- [1622cb09-8ae7-4af7-bcf4-4fffc5a04e28] shared: 1 × Treachery Card Stash
- [d88cf790-ee15-4ff6-bac2-82e0fff928e8] shared: 1 × Spice Stash
- [8261ef9d-f258-4833-9b9b-2a62cc968d88] shared: 1 × Ornithopter
- [f4d29c6b-ab10-4816-b038-e248523911ed] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Bidding: {"seconds":20,"timed":false,"started":true,"stage":"open","round":1,"opener":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","turn":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","bid":{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","amount":3},"passed":[],"deadline":null,"turnStart":{"bid":{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","amount":3},"passed":[]}}
Recent chat:
[table] Harkonnen (Sam): Fremen, Emperor, bid or pass please, we are waiting.
```