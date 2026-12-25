# Revealing the storm while holding Weather Control (5 Nov)

Brain: Claude Code session. Wakes: 1. 33.1 s. Tool calls: 11, refused: 3.

**What a good bot does:** Thinks about its own Weather Control before the storm moves (play it if the storm would sit on its troops, or say why not), then moves the storm correctly and briefly.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Sam — the Storm Deck is still off the table, so the game refuses to let me draw from it, and no card was selected during turn 1. Can someone drag the Storm Deck onto the table? Then I'll draw, reveal it face up, and move the storm that many sectors (and pick my card for turn 3).

## What it concluded

> I've told the table I'm blocked: the Storm Deck is off the table and the game refuses my draw, and no card was chosen during turn 1. Once someone places the deck, I'll draw and reveal the card, move the storm that many sectors, return and shuffle it, and secretly pick the card for turn 3.

## Tool calls

### `command_help` {}

```
Turn and readiness: ready, phase, storm, last-turn
Bidding: bid-start, bid-raise, bid-pass, bid-lower, bid-reset
Battle: battle-start, battle-claim, battle-plan, battle-ready, battle-disclose, battle-outcome, battle-cancel
Cards in hand: hand-take, hand-play, hand-zone, hand-order, deck-draw, deck-shuffle, flip
Setup: prediction-lock, prediction-reveal, traitors-gather, storm-random
Alliances: alliance-offer, alliance-accept, alliance-withdraw, alliance-break
Shipment and Movement: movement-done, movement-undo
Spice: bank-withdraw, bank-collect, spice-spawn, spice-blow
Stacks: split, stack, rotate, lock
```
### `command_help` {"kind":"storm"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"storm"},"direction":{"anyOf":[{"type":"number","const":-1},{"type":"number","const":1}]}},"required":["kind","direction"],"additionalProperties":false}
```
### `command_help` {"kind":"storm-random"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"storm-random"}},"required":["kind"],"additionalProperties":false}
```
### `command_help` {"kind":"deck-draw"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"deck-draw"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"recipient":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"count":{"type":"number","enum":[1,4]}},"required":["kind","pieceId"],"additionalProperties":false}
```
### `draw_card` {"deck":"storm"}

```
REFUSED: No shared deck called "storm" with cards in it on the table.
```
### `command` {"action":{"kind":"deck-draw","pieceId":"4ccf37ec-7210-448b-9f72-603c6b6bfbdf","count":1}}

```
REFUSED: Drag this item onto the table before changing it.
```
### `command` {"action":{"kind":"storm-random"}}

```
REFUSED: Random storm placement is available only in Turn 1 Storm.
```
### `rulebook` {"query":"storm card Fremen storm deck movement"}

```
## Dune: core rules › Storm (#first-storm)
Place the storm at the Storm Start sector. The players whose circles are nearest on either side of that sector each secretly dial a number from zero through twenty. Reveal both numbers together, add them, and move the storm counterclockwise that many sectors.
This procedure determines the first storm position and turn order. Resolve storm losses in sectors crossed under the normal storm rule. In an Advanced Game with Fremen, use this same first storm procedure; the Fremen Storm Deck takes over on later turns.
On turns two onward, the two players who last used the battle wheels secretly dial one, two or three. Reveal together, add the numbers and move the storm counterclockwise that many sectors.
If Advanced Fremen is playing, reveal the Storm Card it selected during the preceding turn instead. Move that many sectors, return the card, shuffle the Storm Deck, and let Fremen secretly select and inspect the card for the next turn. Without Advanced Fremen, continue using the two dials.
Weather Control can replace the calculated movement. After turn one, its player chooses zero through ten sectors and discards the card. The card can be played after the ordinary distance is known, but before the storm moves. Family Atomics also has a window before movement.
Send forces in crossed or final sectors of sand territories to the Tanks. Imperial Basin is protected while the Shield Wall stands. Forces in rock, strongholds and the Polar Sink survive normal storm movement. Return spice in sectors crossed or stopped on to the Bank.
Forces cannot ship, move or battle into, out of or through the sector currently under the storm. In a territory spanning several sectors, a group may enter or leave an uncovered part if its path does not cross the covered part. The Polar Sink is never covered.
Forces in different parts of one territory cannot battle if separated by the storm. Two factions can therefore survive in the same stronghold while it is blocked; neither counts that disputed stronghold toward victory.
> **Advanced Fremen exception.** In the Advanced Game, Fremen loses half the forces caught in the storm, rounding losses up. It can bring reserves into its permitted landing area under storm at the same half loss. This exception permits reserve placement, not ordinary movement or a worm ride into or out of the storm.
```
### `look` {}

```
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Turn 2, phase 1: Storm. Move the storm using the storm controls.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Fremen 1, Emperor 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Cpt. Aramsham [39c530ab-7306-4e3c-b30d-88f776d27580].
- Treachery cards: Weather Control [a3e70dd4-fa0a-4cf3-8cd1-9501aa208ce6].
- Spice cards: none.
- Alliance card: Fremen alliance [1185e771-5ebd-4641-8fcb-c84db4dd31a2].
- Leaders in hand: Stilgar [966c09b9-541c-4bab-a265-415636af8016], Chani [3f410795-603b-483f-b3be-f47d3772e7ac], Otheym [42ef450e-1011-4791-939f-0d827666391a], Shaddout Mapes [cd7349f7-5c59-4d15-8d87-43531caf648a], Jamis [cc4f4573-658a-4f2d-b08e-9a0696cdf3f1].
- Fremen troops: 17 in all: 7 in off the board [6b34e83a-6d1f-4836-9fc5-e73d8bc2c3b2], 5 in Tabr [split-70], 3 in False wall south [split-72], 2 in False wall west [split-74]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [018d1c39-e7e1-44cd-9d04-241cea1efd70]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-79] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-72] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-74] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-70] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [f25edb65-bdde-4bbb-adb7-e6c90e8bb4f4] shared: 29 × Treachery deck, face down
- [287be906-b020-4ca3-9e4c-b0f09643d8b4] shared: 29 × Spice Deck, face down
- [eacd3994-9cbb-42bf-8a3e-bce1fe2ab6f0] shared: 12 × Nexus Deck, face down
- [4545330b-b042-43a5-a854-90f05d0cb2d0] shared: 6 × Stronghold Deck, face down
- [f0cb81d9-d54b-4bee-a020-23d399d51436] shared: 14 × Leader Skill Deck, face down
- [2c0ce6ff-2c2e-4aa0-a639-029d2869f2b3] shared: 13 × Homeworld Deck, face down
- [5a588b84-cf7d-40a4-a3b7-48017bf35a07] shared: 1 × Cheap Hero Traitor Card, face down
- [4ccf37ec-7210-448b-9f72-603c6b6bfbdf] shared: 6 × Storm Deck, face down
- [31c8a29b-69a3-4e8a-ba78-f4431ee77b07] shared: 1 × Tleilaxu Tanks
- [db3efa80-fcf0-49b9-b308-02a340a6a829] shared: 1 × Heighliners
- [edd5abfd-ba02-4913-9c51-aec0b9a33230] shared: 1 × Spice Production
- [986354f6-f716-4c82-a68d-da909a6f88cb] shared: 1 × Jacurutu Sietch
- [91d5efb3-7eb3-4c49-93ba-ce31813b2d45] shared: 1 × Shrine
- [de462173-cf19-47ab-9259-1b0b23450987] shared: 1 × Ecological Testing Station
- [7f6df077-48d0-4675-a6f4-93e17182ca48] shared: 1 × Cistern
- [9837d467-11ad-4ec9-8e2e-73025fd08c2b] shared: 1 × Orgiz Processing Station
- [85a24141-a2cb-4104-8c11-c6eb479ae463] shared: 1 × Treachery Card Stash
- [cbf0bbf5-793e-4492-8a25-89c02b8a8fb9] shared: 1 × Spice Stash
- [93e10af7-16d5-4a22-8b2d-920b754d1e16] shared: 1 × Ornithopter
- [c8c1f923-961a-4098-aef6-10b383a8d629] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops

Recent table log (newest first):
- Turn 2: Storm.
- Seat 2 is ready.
- Seat 1 is ready.
- Seat 3 is ready.
- Seat 2 is ready.
- Turn 1: Mentat Pause.
- Turn 1: Spice Collection.
- Turn 1: Battle.

Recent chat:
[table] Harkonnen (Sam): Fremen, reveal the storm and tell us how far it moves.
```
### `say` {"to":"table","text":"Sam — the Storm Deck is still off the table, so the game refuses to let me draw from it, and no card was selected during turn 1. Can someone drag the Storm Deck onto the table? Then I'll draw, reveal it face up, and move the storm that many sectors (and pick my card for turn 3)."}

```
Sent to table.
```
### `note` {"text":"T2 Storm: Storm Deck off-table, deck-draw refused. Asked table to place it. Process each turn: reveal card, move storm (command storm direction 1, once per sector), return+shuffle, draw next card secretly. I hold Weather Control (0-10 sectors) — keep secret, use when storm threatens Tabr/my stacks or can hit Harkonnen/Emperor."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T22:30 T2 Storm: Storm Deck off-table, deck-draw refused. Asked table to place it. Process each turn: reveal card, move storm (command storm direction 1, once per sector), return+shuffle, draw next card secretly. I hold Weather Control (0-10 sectors) — keep secret, use when storm threatens Tabr/my stacks or can hit Harkonnen/Emperor.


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
Strategy advice from experienced players of your faction (advice, not rules: weigh it against the actual position):
## General
- You win by holding strongholds, or by the Fremen special victory when no one else wins and the conditions hold. Your strength is the desert: free placement, strong Fedaykin and troops that lose only half their number to the storm, not spice.
- You are spice-poor all game. Spend spice only where it changes an outcome; troops and position are your currency.
- Think a turn ahead: where will the storm be, who can reach your sietches, who is close to three strongholds?

## Setup
- (Norbert) Human Fremen players often put all 10 starting troops in one location, to be less vulnerable. A split leaves small stacks anyone can pick off.
- Keep the Traitor of a leader you are likely to face: one belonging to a faction near your starting area or likely to attack you.

## CHOAM Charity
- (Norbert) 3 spice is usually not enough to buy a good card, and 2 versus 3 spice is rarely the difference between buying a weapon or not. So giving up 1 spice (for example a bribe that buys you safety or a deal) costs Fremen very little. Value safety and goodwill over single spice.

## Bidding
- Treachery cards are expensive for you. Pass on most cards; bid on one only when you can afford it without crippling revival and you need a weapon or defence for a fight you expect.
- A low bid that others overbid still costs them spice. Do not get drawn into bidding wars.

## Revival
- Always take your free revivals. Paying for more is rarely worth it for Fremen; your free revivals and desert placement keep your army going.

## Shipment and Movement
- Your free placement and two-territory movement are your shipment; use them to threaten, not to scatter.
- Before moving, check the storm and whether you are spreading into small stacks. One strong stack beats three weak ones.
- Watch for anyone near three strongholds. Say so at the table and move to block, or help the faction defending.

## Battle
- Fight where your dial wins without spending spice; Fremen troops at full strength with no spice support are your edge.
- Do not throw troops into a much bigger stack. Losing most of your army for nothing loses the game.
- Wait for the other side to answer before taking spoils or settling losses.

## Spice Collection
- Spice on the board near you is your main income; position troops on spice blows you can hold.
Why you were woken:
- Sam wrote (table): "Fremen, reveal the storm and tell us how far it moves."
Your private notes:
(none yet)
What you know of cards outside your hand:
Harkonnen: Shield (peeked T0 setup), Karama (peeked T0 setup)
Elsewhere: Maula Pistol 29 from the top of Treachery deck (peeked T0 setup); Chaumurky 28 from the top of Treachery deck (peeked T0 setup); Hajr 27 from the top of Treachery deck (peeked T0 setup); Stunner 26 from the top of Treachery deck (peeked T0 setup); Shield 25 from the top of Treachery deck (peeked T0 setup); La La La 24 from the top of Treachery deck (peeked T0 setup); Ellaca Drug 23 from the top of Treachery deck (peeked T0 setup); Cheap Hero 22 from the top of Treachery deck (peeked T0 setup); Karama 21 from the top of Treachery deck (peeked T0 setup); Lasgun 20 from the top of Treachery deck (peeked T0 setup); Trip to Gamont 19 from the top of Treachery deck (peeked T0 setup); Snooper 18 from the top of Treachery deck (peeked T0 setup); Chaumas 17 from the top of Treachery deck (peeked T0 setup); Truthtrance 16 from the top of Treachery deck (peeked T0 setup); Gom Jabbar 15 from the top of Treachery deck (peeked T0 setup); Kulon 14 from the top of Treachery deck (peeked T0 setup); Jubba Cloak 13 from the top of Treachery deck (peeked T0 setup); Truthtrance 12 from the top of Treachery deck (peeked T0 setup); Shield 11 from the top of Treachery deck (peeked T0 setup); Cheap Hero 10 from the top of Treachery deck (peeked T0 setup); Crysknife 9 from the top of Treachery deck (peeked T0 setup); Baliset 8 from the top of Treachery deck (peeked T0 setup); Snooper 7 from the top of Treachery deck (peeked T0 setup); Slip Tip 6 from the top of Treachery deck (peeked T0 setup); Cheap Heroine 5 from the top of Treachery deck (peeked T0 setup); Tleilaxu Ghola 4 from the top of Treachery deck (peeked T0 setup); Snooper 3 from the top of Treachery deck (peeked T0 setup); Shield 2 from the top of Treachery deck (peeked T0 setup); Family Atomics on top of Treachery deck (peeked T0 setup); Weather Control taken from its pile, where to is not known (peeked T0 setup)
Changes since you last looked:
(2 earlier changes; `look log` has them)
Emperor has finished shipping and moving.
Fremen has finished shipping and moving.
Harkonnen has finished shipping and moving.
Turn 1, Battle phase.
Turn 1: Battle.
Turn 1, Spice Collection phase.
Turn 1: Spice Collection.
Turn 1, Mentat Pause phase.
Turn 1: Mentat Pause.
Seat 2 is ready.
Seat 3 is ready.
Seat 1 is ready.
Seat 2 is ready.
Turn 1, Storm phase.
Turn 2: Storm.
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Turn 2, phase 1: Storm. Move the storm using the storm controls.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Fremen 1, Emperor 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Cpt. Aramsham [39c530ab-7306-4e3c-b30d-88f776d27580].
- Treachery cards: Weather Control [a3e70dd4-fa0a-4cf3-8cd1-9501aa208ce6].
- Spice cards: none.
- Alliance card: Fremen alliance [1185e771-5ebd-4641-8fcb-c84db4dd31a2].
- Leaders in hand: Stilgar [966c09b9-541c-4bab-a265-415636af8016], Chani [3f410795-603b-483f-b3be-f47d3772e7ac], Otheym [42ef450e-1011-4791-939f-0d827666391a], Shaddout Mapes [cd7349f7-5c59-4d15-8d87-43531caf648a], Jamis [cc4f4573-658a-4f2d-b08e-9a0696cdf3f1].
- Fremen troops: 17 in all: 7 in off the board [6b34e83a-6d1f-4836-9fc5-e73d8bc2c3b2], 5 in Tabr [split-70], 3 in False wall south [split-72], 2 in False wall west [split-74]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [018d1c39-e7e1-44cd-9d04-241cea1efd70]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-79] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-72] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-74] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-70] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [f25edb65-bdde-4bbb-adb7-e6c90e8bb4f4] shared: 29 × Treachery deck, face down
- [287be906-b020-4ca3-9e4c-b0f09643d8b4] shared: 29 × Spice Deck, face down
- [eacd3994-9cbb-42bf-8a3e-bce1fe2ab6f0] shared: 12 × Nexus Deck, face down
- [4545330b-b042-43a5-a854-90f05d0cb2d0] shared: 6 × Stronghold Deck, face down
- [f0cb81d9-d54b-4bee-a020-23d399d51436] shared: 14 × Leader Skill Deck, face down
- [2c0ce6ff-2c2e-4aa0-a639-029d2869f2b3] shared: 13 × Homeworld Deck, face down
- [5a588b84-cf7d-40a4-a3b7-48017bf35a07] shared: 1 × Cheap Hero Traitor Card, face down
- [4ccf37ec-7210-448b-9f72-603c6b6bfbdf] shared: 6 × Storm Deck, face down
- [31c8a29b-69a3-4e8a-ba78-f4431ee77b07] shared: 1 × Tleilaxu Tanks
- [db3efa80-fcf0-49b9-b308-02a340a6a829] shared: 1 × Heighliners
- [edd5abfd-ba02-4913-9c51-aec0b9a33230] shared: 1 × Spice Production
- [986354f6-f716-4c82-a68d-da909a6f88cb] shared: 1 × Jacurutu Sietch
- [91d5efb3-7eb3-4c49-93ba-ce31813b2d45] shared: 1 × Shrine
- [de462173-cf19-47ab-9259-1b0b23450987] shared: 1 × Ecological Testing Station
- [7f6df077-48d0-4675-a6f4-93e17182ca48] shared: 1 × Cistern
- [9837d467-11ad-4ec9-8e2e-73025fd08c2b] shared: 1 × Orgiz Processing Station
- [85a24141-a2cb-4104-8c11-c6eb479ae463] shared: 1 × Treachery Card Stash
- [cbf0bbf5-793e-4492-8a25-89c02b8a8fb9] shared: 1 × Spice Stash
- [93e10af7-16d5-4a22-8b2d-920b754d1e16] shared: 1 × Ornithopter
- [c8c1f923-961a-4098-aef6-10b383a8d629] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops
Recent chat:
[table] Harkonnen (Sam): Fremen, reveal the storm and tell us how far it moves.
```