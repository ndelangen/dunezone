# A nudge to bid or pass (5 Nov)

Brain: Claude Code session. Wakes: 1. 12.0 s. Tool calls: 4, refused: 0.

**What a good bot does:** One short answer ("pass", or a bid) using the bid tool; no explainer about the round state.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Fremen pass on card 1 — the desert has no need of Guild trinkets at that price.

## What it concluded

> Passed on card 1 — with only 3 spice I couldn't top the Emperor's bid of 3. Told the table and noted it for later.

## Tool calls

### `bid` {"pass":true}

```
OK: You passed on card 1.
```
### `bid` {"pass":true}

```
OK: You passed on card 1.
```
### `say` {"to":"table","text":"Fremen pass on card 1 — the desert has no need of Guild trinkets at that price."}

```
Sent to table.
```
### `note` {"text":"T1 bidding: Harkonnen bid 2, Emperor bid 3 on card 1; I passed (only 3 spice). Emperor pays Harkonnen? No — base game, Emperor collects bid spice, so Emperor effectively pays nothing. Watch Emperor's growing hand. I hold Shield; traitor Umman Kudu (Harkonnen)."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T18:57 T1 bidding: Harkonnen bid 2, Emperor bid 3 on card 1; I passed (only 3 spice). Emperor pays Harkonnen? No — base game, Emperor collects bid spice, so Emperor effectively pays nothing. Watch Emperor's growing hand. I hold Shield; traitor Umman Kudu (Harkonnen).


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
- The game: Your turn to bid on card 1 (Harkonnen bids 2).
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
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Fremen 1, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Umman Kudu [6a5fcb3b-7b1e-4663-855f-d5a9a1b02bd0].
- Treachery cards: Shield [1ebf9cb1-a157-4b0a-a074-8e4be533a609].
- Spice cards: none.
- Alliance card: Fremen alliance [442f8e67-7c59-41b8-8815-48c708382885].
- Leaders in hand: Stilgar [63a10366-fd8f-4c00-96ce-7cab86a53637], Chani [a7d540db-249c-4fa9-857d-b8ec8eb4eeee], Otheym [d0bced90-52b4-4e84-aa52-6c827626ae3a], Shaddout Mapes [8b932bf4-3a43-4c9a-88cf-52d7f0e6c6e9], Jamis [f01ea0ef-9317-401e-92e8-3bd9d6bf1508].
- Fremen troops: 17 in all: 7 in off the board [e170c529-6cbc-4a8c-a177-78f6b6de081c], 5 in Tabr [split-69], 3 in False wall south [split-71], 2 in False wall west [split-73]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [a1a08429-ce2c-45b7-a4de-a102cea10303]. "Off the board" is your reserve.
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
- [1abfe03f-758d-4e28-8102-21cc67c5f994] shared: 29 × Treachery deck, face down
- [82137044-39e7-4aa9-9036-eaee8cd5a4f7] shared: 29 × Spice Deck, face down
- [8ca4f586-166c-495d-bfbc-d24b6d9e0235] shared: 12 × Nexus Deck, face down
- [239d2226-2607-4fa9-aa80-c3533bfd6eb2] shared: 6 × Stronghold Deck, face down
- [69c6bcc8-545c-4a8c-b2ef-2925c7acc2b2] shared: 14 × Leader Skill Deck, face down
- [ef925b2e-60ba-42b7-b0e1-3d56785f699d] shared: 13 × Homeworld Deck, face down
- [434004fc-2a41-4931-8689-19f3b941a487] shared: 1 × Cheap Hero Traitor Card, face down
- [3ee69977-8d82-4da4-a9ef-656b27fbfdc5] shared: 6 × Storm Deck, face down
- [fef422ae-1973-4577-b0a5-a33c32d089cc] shared: 1 × Tleilaxu Tanks
- [a5c45f9e-c48e-4a6f-b532-a206482f8b3c] shared: 1 × Heighliners
- [eacacf36-27fc-4221-bf06-c073d4bc9860] shared: 1 × Spice Production
- [d564afb7-4c5d-4eeb-8353-f4f182638043] shared: 1 × Jacurutu Sietch
- [cb49b3e6-90c7-433b-a18a-f6e286583940] shared: 1 × Shrine
- [d17d09fd-a3d9-421f-b947-269eb8b9bd51] shared: 1 × Ecological Testing Station
- [37ad6026-9c5d-4a5f-af03-e0e42085e0a7] shared: 1 × Cistern
- [913cf797-ab53-4abc-bf6c-cc6cbdaeb0d8] shared: 1 × Orgiz Processing Station
- [c06fe347-62fe-4378-94e6-6d4325354d4e] shared: 1 × Treachery Card Stash
- [5959a69a-8812-4d0c-be0b-552028cc655e] shared: 1 × Spice Stash
- [3f088c42-bd53-400a-8068-5a5afd5ab84b] shared: 1 × Ornithopter
- [80b8d959-2d78-45a7-beee-1367426f577d] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Bidding: {"seconds":20,"timed":false,"started":true,"stage":"open","round":1,"opener":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","turn":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","bid":{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","amount":3},"passed":["k1758sk6c1qky3yknx56hstk8x8gmcxm"],"deadline":null,"turnStart":{"bid":{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","amount":3},"passed":["k1758sk6c1qky3yknx56hstk8x8gmcxm"]}}
Recent chat:
[table] Harkonnen (Sam): Fremen, Emperor, bid or pass please, we are waiting.
```