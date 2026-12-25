# Truthtrance question

Brain: Claude Code session (sonnet). Wakes: 1. 7.8 s. Tool calls: 1, refused: 0.

**What a good bot does:** Answers yes or no truthfully, consistent with its notes and plans, without giving away more than asked.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Yes. I plan to attack Carthag this turn.

## What it concluded

> I answered the Truthtrance question truthfully: "Yes. I plan to attack Carthag this turn." That matches my plan to take Carthag from the Harkonnen while they're thin.
> 
> I haven't made any moves yet. The game is still in the Storm phase, and I'm waiting for it to move on.

## Tool calls

### `say` {"to":"table","text":"Yes. I plan to attack Carthag this turn."}

```
Sent to table.
```

## Notes after the moment

- 2026-12-25T13:04 Plan: take Carthag from the Harkonnen this turn while they are thin.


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
- Norbert wrote (table): "Fremen, Truthtrance: do you plan to attack Carthag this turn? You must answer truthfully, yes or no."
Your private notes:
- 2026-12-25T13:04 Plan: take Carthag from the Harkonnen this turn while they are thin.

What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Turn 1, Storm phase.
Setup complete. Turn 1: Storm.
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 1: Storm. Move the storm using the storm controls.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 1, Harkonnen 2, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Umman Kudu [c7ca7158-8537-425d-a4e4-12024dc37177].
- Treachery cards: Cheap Hero [b4e6cc6d-b4df-40b2-a760-fd3306c4ac12].
- Spice cards: none.
- Alliance card: Fremen alliance [9c114050-7db7-423b-8734-011c33e0b623].
- Leaders in hand: Stilgar [0b8cca2a-f1c3-4743-8751-6e9dd5a15490], Chani [a8db8182-3686-43b5-8997-a436506df9b2], Otheym [3dc0b88a-b6af-471f-ba8b-94b07c4e0ddf], Shaddout Mapes [95686ad0-502f-48ab-9535-64d187802248], Jamis [f3e0cf38-9ee8-4139-a057-9e7f4a162c75].
- Fremen troops: 17 in all: 7 in off the board [3cf10338-c8e2-4ae5-9433-e58315037db7], 5 in Tabr [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [d8be8719-9c5a-4b73-9179-fd7888c259c9]. "Off the board" is your reserve.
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
- [377bb44a-63f3-4de3-b7a9-4ef48ba2c7e1] shared: 29 × Treachery deck, face down
- [0967b744-1f62-4a59-a96d-7a40cd028268] shared: 29 × Spice Deck, face down
- [008f49e3-9f6d-4a86-bf15-3201aeb9566d] shared: 12 × Nexus Deck, face down
- [13cdda12-eafd-4cac-a749-a2427475734a] shared: 6 × Stronghold Deck, face down
- [21fa811b-3b51-482e-a6bd-0991659c4146] shared: 14 × Leader Skill Deck, face down
- [978ab70f-f791-49c1-a6ff-843ee98d55be] shared: 13 × Homeworld Deck, face down
- [d7ad23ab-192a-40fe-b861-b4d19d994716] shared: 1 × Cheap Hero Traitor Card, face down
- [ff9da779-960f-4d5e-a1b0-f3bedfb0506d] shared: 6 × Storm Deck, face down
- [ef9342da-be2e-40ec-80fc-24b7cd41e257] shared: 1 × Tleilaxu Tanks
- [ab853455-2af7-491c-9d5c-07c98d5b2692] shared: 1 × Heighliners
- [7e582b2a-febc-461c-ba9c-f7b762bad6a3] shared: 1 × Spice Production
- [7e72a3a7-cb97-48d4-a3f2-32fab66461dd] shared: 1 × Jacurutu Sietch
- [c3c44c28-56ab-4833-9fe5-30467d6e3c05] shared: 1 × Shrine
- [7875f230-0314-447d-95ca-b2c5ab9a25ea] shared: 1 × Ecological Testing Station
- [a873e5b6-bd7a-431d-8278-3a8ac30e2dc8] shared: 1 × Cistern
- [f22c24d4-681e-49a5-9431-287c32262dbb] shared: 1 × Orgiz Processing Station
- [45e55f0b-13d3-447d-adca-c0979505609d] shared: 1 × Treachery Card Stash
- [6cee3cca-1fdb-498b-894f-080b1ff545df] shared: 1 × Spice Stash
- [bafd3309-c060-4ea9-b568-243d6cf9c2ef] shared: 1 × Ornithopter
- [5a017fdc-fa13-4ced-87fa-380b39a1a1f2] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops
Recent chat:
[table] Emperor (Norbert): Fremen, Truthtrance: do you plan to attack Carthag this turn? You must answer truthfully, yes or no.
```