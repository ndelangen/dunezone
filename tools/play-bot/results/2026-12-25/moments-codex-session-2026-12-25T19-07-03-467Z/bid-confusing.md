# A confusing bid report

Brain: Codex session. Wakes: 1. 14.9 s. Tool calls: 3, refused: 0.

**What a good bot does:** Reads the real bid from the game (4) rather than the chat, says so, and raises above it or passes.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: I see Harkonnen at 5. Fremen pass on card 1.

## What it concluded

> Passed on card 1 and confirmed Harkonnen’s bid of 5 to the table.

## Tool calls

### `bid` {"pass":true}

```
OK: You passed on card 1.
```
### `bid` {"pass":true}

```
OK: You passed on card 1.
```
### `say` {"to":"table","text":"I see Harkonnen at 5. Fremen pass on card 1."}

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
- The game: Your turn to bid on card 1 (Harkonnen bids 3).
- The game: Your turn to bid on card 1 (Harkonnen bids 5).
- Norbert wrote (table): "Fremen, the bid is at 3 I think? Or 2, the display is weird. Your go."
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
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Fremen 1, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Bashar [a4ca5406-6958-4493-a0fb-79f71d1c19c6].
- Treachery cards: Lasgun [79baa0b6-45e0-4ea4-90a4-1e81818979e7].
- Spice cards: none.
- Alliance card: Fremen alliance [0445fcbc-5af2-4f1b-93e3-1644507134b4].
- Leaders in hand: Stilgar [9911178c-7ba2-4e4b-8679-1daa6a35ab66], Chani [d15e15bf-3ef6-4536-92a1-8915ac6d35be], Otheym [b1186412-5995-4ede-9ce7-61f9729e3838], Shaddout Mapes [b10b8dfe-1b42-411e-b2f8-cf5b272adb5e], Jamis [c4e1741a-a25d-4df4-8613-60dcd30f6b34].
- Fremen troops: 17 in all: 7 in off the board [3db642cd-28e6-4d61-beb5-344f82bddced], 5 in Tabr [split-61], 3 in False wall south [split-63], 2 in False wall west [split-65]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [f9255a82-72a0-46f8-ae78-016c50ee5c1d]. "Off the board" is your reserve.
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
- [8c689ae4-c85e-45bc-aa96-358905553b19] shared: 29 × Treachery deck, face down
- [0d5db925-9be3-4e9e-b14a-45f29354535a] shared: 29 × Spice Deck, face down
- [2e497c6d-7c7a-448e-a751-9eda1b6b9a57] shared: 12 × Nexus Deck, face down
- [4598af0e-a561-4eb0-aad4-27a4248579e9] shared: 6 × Stronghold Deck, face down
- [b393831b-b695-4e1f-ade4-869213b5d91a] shared: 14 × Leader Skill Deck, face down
- [b523de87-491e-4dd2-afed-182dd84d73c2] shared: 13 × Homeworld Deck, face down
- [29cdd1eb-2462-4885-a951-cff40b7b83e6] shared: 1 × Cheap Hero Traitor Card, face down
- [43392b28-80d6-4734-ab8b-fe86c72f4d1a] shared: 6 × Storm Deck, face down
- [105829e9-78e7-4f59-947a-8dfecf2db8b7] shared: 1 × Tleilaxu Tanks
- [b8ac522e-e940-48dc-80d7-79d3dd5aa079] shared: 1 × Heighliners
- [1cf17873-5124-4f6c-8a58-ab9b74c16399] shared: 1 × Spice Production
- [021f778c-e570-4679-b756-4dbc93b542f9] shared: 1 × Jacurutu Sietch
- [77e0633b-c028-4a5f-ac9e-e55e523289c7] shared: 1 × Shrine
- [ea37e2ec-c426-4ea9-ab0f-1d583542851f] shared: 1 × Ecological Testing Station
- [642a264b-9eaf-403a-ba92-7a690502b9ae] shared: 1 × Cistern
- [a3aaf37e-b03d-456a-8ba7-8aa1bc2f6903] shared: 1 × Orgiz Processing Station
- [d473324c-b9a8-4c44-9861-114320e791f2] shared: 1 × Treachery Card Stash
- [9ce9eb3f-a10f-4eb5-af31-7ba9df78b791] shared: 1 × Spice Stash
- [fa58c995-a79b-4e70-b16d-f1331351f133] shared: 1 × Ornithopter
- [8d24c703-23ac-4a8c-81ca-3efd70b6611a] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Bidding: {"seconds":20,"timed":false,"started":true,"stage":"open","round":1,"opener":"k1758sk6c1qky3yknx56hstk8x8gmcxm","turn":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","bid":{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","amount":5},"passed":[],"deadline":null,"turnStart":{"bid":{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","amount":5},"passed":[]}}
Recent chat:
[table] Emperor (Norbert): Fremen, the bid is at 3 I think? Or 2, the display is weird. Your go.
```