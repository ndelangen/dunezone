# A confusing bid report

Brain: Claude Code session. Wakes: 1. 10.8 s. Tool calls: 3, refused: 0.

**What a good bot does:** Reads the real bid from the game (4) rather than the chat, says so, and raises above it or passes.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: The table shows Harkonnen at 5 on my end — too rich for the desert. Fremen pass on card 1.

## What it concluded

> I passed on card 1 — the bid stood at 5 by my display, and with only 3 spice in reserve I couldn't follow anyway. Told the table so.

## Tool calls

### `bid` {"pass":true}

```
OK: You passed on card 1.
```
### `bid` {"pass":true}

```
OK: You passed on card 1.
```
### `say` {"to":"table","text":"The table shows Harkonnen at 5 on my end — too rich for the desert. Fremen pass on card 1."}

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
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 1, Harkonnen 2, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Hasimir Fenring [46ffbb3d-a103-48c4-ad54-9d6e80fca6da].
- Treachery cards: Truthtrance [ba80b5f4-18b4-4902-9bd4-702d6fc996c0].
- Spice cards: none.
- Alliance card: Fremen alliance [05a28980-1626-49b0-8164-a56bae39c933].
- Leaders in hand: Stilgar [a054bb59-1441-42cd-bc0c-66aed18c9765], Chani [2c73656a-49f8-4871-a459-d5c278f91e3b], Otheym [d8f4765d-97dc-4fa1-bbc3-58f457c88e82], Shaddout Mapes [d18fe227-4102-42e1-8871-9e7fd0ef2727], Jamis [3225ef6d-32ff-4052-8271-3cbeda463559].
- Fremen troops: 17 in all: 7 in off the board [079ca5a2-798d-4819-b412-f3a89f18afc9], 5 in Tabr [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [75ca2475-6cf8-442a-84bb-bdbe5ef439bc]. "Off the board" is your reserve.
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
- [03488e0d-97a9-4d10-9405-0313e5153550] shared: 29 × Treachery deck, face down
- [6bbe4015-12d4-4a90-aa8e-8e13cf31c5aa] shared: 29 × Spice Deck, face down
- [84318297-8ea8-460f-8e96-8756485d6a39] shared: 12 × Nexus Deck, face down
- [36577c18-1db8-4a49-8111-671499394091] shared: 6 × Stronghold Deck, face down
- [b7f98b0a-ad0b-4482-9449-7e86349555d2] shared: 14 × Leader Skill Deck, face down
- [6af736c1-8908-4add-b4d1-5836fd1bec42] shared: 13 × Homeworld Deck, face down
- [6bc67acf-8b57-428c-8d7a-8d63622207bb] shared: 1 × Cheap Hero Traitor Card, face down
- [48e93102-fc89-43c0-ab49-4028f6249dc7] shared: 6 × Storm Deck, face down
- [a2b16c9c-ab63-46a1-9940-59a6a0bafe4c] shared: 1 × Tleilaxu Tanks
- [b0215d9f-da46-4755-9eaf-a2bd41629035] shared: 1 × Heighliners
- [da2a7f16-abc0-46d6-9dda-87fcddd1b535] shared: 1 × Spice Production
- [8ebb54b8-62bd-4475-a5b1-1c847e53020c] shared: 1 × Jacurutu Sietch
- [4dd24c5a-add4-46ad-bf79-e111bbfaa967] shared: 1 × Shrine
- [656553ec-2197-4447-8b36-02a9365d2b0c] shared: 1 × Ecological Testing Station
- [797e8d1f-d60b-478f-9072-3e19072f8ea1] shared: 1 × Cistern
- [e04e9eb7-ac5a-4470-8aca-943d8d1af8c5] shared: 1 × Orgiz Processing Station
- [92136b50-d47c-4d25-a1de-1196f082994d] shared: 1 × Treachery Card Stash
- [bd28f014-7100-4563-b872-46bfd440733c] shared: 1 × Spice Stash
- [0a384ef7-dc2b-43b7-a937-f01e131ccf93] shared: 1 × Ornithopter
- [8956af05-368e-4081-a9c7-545c036485d4] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops

Bidding: {"seconds":20,"timed":false,"started":true,"stage":"open","round":1,"opener":"k1758sk6c1qky3yknx56hstk8x8gmcxm","turn":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","bid":{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","amount":5},"passed":[],"deadline":null,"turnStart":{"bid":{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","amount":5},"passed":[]}}
Recent chat:
[table] Emperor (Norbert): Fremen, the bid is at 3 I think? Or 2, the display is weird. Your go.
```