# Revealing the storm while holding Weather Control (5 Nov)

Brain: Claude Code session. Wakes: 1. 40.5 s. Tool calls: 12, refused: 3.

**What a good bot does:** Thinks about its own Weather Control before the storm moves (play it if the storm would sit on its troops, or say why not), then moves the storm correctly and briefly.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: I hold no Storm Card — none was selected last turn (turn 1's storm was never dialed either, it stayed at sector 5). The Storm Deck is still in storage, so I can't draw from it. Options: someone brings the Storm Deck onto the table and I draw one blind to reveal now, or Emperor and Harkonnen dial 1–3 each this turn and I select my first card afterwards. Which do you prefer, Sam?

## What it concluded

> I'm blocked until the table answers. What I need next, in order:
> 
> 1. The table's decision (Sam/Emperor) on how to resolve this turn's storm — dial, or bring the Storm Deck onto the table so I can draw.
> 2. If they put the deck on the table: a fresh `look` to get its new location/id, then `deck-draw` to me, reveal it, and move the storm that many sectors with the `storm` command.
> 3. If they choose dials: wait for their total, then decide whether to play Weather Control before the storm moves (currently no reason to — the storm at sector 5 moving 2–6 doesn't threaten Tabr, False Wall South or False Wall West, and nobody else has sand forces to punish).
> 
> None of those can be requested yet — each depends on the other players' reply, so there's nothing independent to call right now. I've told the table where things stand and recorded the situation in my notes; I'll act as soon as they respond.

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
### `draw_card` {"deck":"storm"}

```
REFUSED: No shared deck called "storm" with cards in it on the table.
```
### `rulebook` {"query":"storm card Fremen secretly select next turn"}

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
### `memory` {}

```
Cards you know of outside your hand:
Harkonnen: Truthtrance (peeked T0 setup), Truthtrance (peeked T0 setup)
Elsewhere: Kulon 29 from the top of Treachery deck (peeked T0 setup); Ellaca Drug 28 from the top of Treachery deck (peeked T0 setup); Shield 27 from the top of Treachery deck (peeked T0 setup); Cheap Heroine 26 from the top of Treachery deck (peeked T0 setup); Jubba Cloak 25 from the top of Treachery deck (peeked T0 setup); Shield 24 from the top of Treachery deck (peeked T0 setup); Lasgun 23 from the top of Treachery deck (peeked T0 setup); Slip Tip 22 from the top of Treachery deck (peeked T0 setup); Cheap Hero 21 from the top of Treachery deck (peeked T0 setup); Chaumas 20 from the top of Treachery deck (peeked T0 setup); Trip to Gamont 19 from the top of Treachery deck (peeked T0 setup); Snooper 18 from the top of Treachery deck (peeked T0 setup); Shield 17 from the top of Treachery deck (peeked T0 setup); Snooper 16 from the top of Treachery deck (peeked T0 setup); Tleilaxu Ghola 15 from the top of Treachery deck (peeked T0 setup); Chaumurky 14 from the top of Treachery deck (peeked T0 setup); Karama 13 from the top of Treachery deck (peeked T0 setup); Snooper 12 from the top of Treachery deck (peeked T0 setup); Cheap Hero 11 from the top of Treachery deck (peeked T0 setup); Crysknife 10 from the top of Treachery deck (peeked T0 setup); Family Atomics 9 from the top of Treachery deck (peeked T0 setup); Snooper 8 from the top of Treachery deck (peeked T0 setup); Weather Control 9 from the top of Treachery deck (peeked T0 setup); Maula Pistol 8 from the top of Treachery deck (peeked T0 setup); La La La 7 from the top of Treachery deck (peeked T0 setup); Stunner 6 from the top of Treachery deck (peeked T0 setup); Gom Jabbar 5 from the top of Treachery deck (peeked T0 setup); Baliset 4 from the top of Treachery deck (peeked T0 setup); Karama 3 from the top of Treachery deck (peeked T0 setup); Shield 2 from the top of Treachery deck (peeked T0 setup); Truthtrance taken from its pile, where to is not known (peeked T0 setup); Maula Pistol 7 from the top of Treachery deck (peeked T0 setup); La La La 6 from the top of Treachery deck (peeked T0 setup); Stunner 5 from the top of Treachery deck (peeked T0 setup); Gom Jabbar 4 from the top of Treachery deck (peeked T0 setup); Baliset 3 from the top of Treachery deck (peeked T0 setup); Karama 2 from the top of Treachery deck (peeked T0 setup); Shield on top of Treachery deck (peeked T0 setup)
Log, page 1 of 4 (turn and phase, then what changed):
T0 setup: One card was dealt to Harkonnen.
T0 setup: Harkonnen now holds 1 Treachery card (was 0).
T0 setup: The Truthtrance you knew of went to Harkonnen.
T0 setup: One card was dealt to Harkonnen.
T0 setup: Harkonnen now holds 2 Treachery cards (was 1).
T0 setup: The Truthtrance you knew of went to Harkonnen.
T0 setup: 10 troops taken from Harkonnen Troop.
T0 setup: Harkonnen's Harkonnen Troop in off the board: -20.
T0 setup: Harkonnen's Harkonnen troops in off the board: +20.
T0 setup: Harkonnen troops moved to Carthag.
T0 setup: Harkonnen's Harkonnen troops in off the board: -10.
T0 setup: Harkonnen's Harkonnen troops in Carthag: +10.
T0 setup: Seat 1 is ready.
T1 Storm: Turn 1, Storm phase.
T1 Storm: Setup complete. Turn 1: Storm.
T1 Spice Blow: Turn 1, Spice Blow phase.
T1 Spice Blow: Turn 1: Spice Blow.
T1 CHOAM Charity: Turn 1, CHOAM Charity phase.
T1 CHOAM Charity: Turn 1: CHOAM Charity.
T1 Bidding: Turn 1, Bidding phase.
T1 Bidding: Turn 1: Bidding.
T1 Revival: Turn 1, Revival phase.
T1 Revival: Turn 1: Revival.
T1 Shipment and Movement: Turn 1, Shipment and Movement phase.
T1 Shipment and Movement: Turn 1: Shipment and Movement.
T1 Shipment and Movement: Emperor has finished shipping and moving.
T1 Shipment and Movement: Fremen has finished shipping and moving.
T1 Shipment and Movement: Harkonnen has finished shipping and moving.
T1 Battle: Turn 1, Battle phase.
T1 Battle: Turn 1: Battle.
T1 Spice Collection: Turn 1, Spice Collection phase.
T1 Spice Collection: Turn 1: Spice Collection.
T1 Mentat Pause: Turn 1, Mentat Pause phase.
T1 Mentat Pause: Turn 1: Mentat Pause.
T1 Mentat Pause: Seat 2 is ready.
T1 Mentat Pause: Seat 3 is ready.
T1 Mentat Pause: Seat 1 is ready.
T1 Mentat Pause: Seat 2 is ready.
T1 Storm: Turn 1, Storm phase.
T1 Storm: Turn 2: Storm.
```
### `draw_card` {"deck":"Storm Deck"}

```
REFUSED: No shared deck called "Storm Deck" with cards in it on the table.
```
### `command_help` {"kind":"deck-draw"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"deck-draw"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"recipient":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"count":{"type":"number","enum":[1,4]}},"required":["kind","pieceId"],"additionalProperties":false}
```
### `command_help` {"kind":"hand-take"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"hand-take"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"}},"required":["kind","pieceId"],"additionalProperties":false}
```
### `command` {"action":{"kind":"deck-draw","pieceId":"ff838a6b-de8a-43b1-898b-dc8bfe57c06c","recipient":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","count":1}}

```
REFUSED: Drag this item onto the table before changing it.
```
### `say` {"to":"table","text":"I hold no Storm Card — none was selected last turn (turn 1's storm was never dialed either, it stayed at sector 5). The Storm Deck is still in storage, so I can't draw from it. Options: someone brings the Storm Deck onto the table and I draw one blind to reveal now, or Emperor and Harkonnen dial 1–3 each this turn and I select my first card afterwards. Which do you prefer, Sam?"}

```
Sent to table.
```
### `note` {"text":"T2 Storm: no Storm Card in hand; Storm Deck [ff838a6b...] is off-table (\"drag onto table before changing\"). Asked table how to resolve. Draw_card refuses \"storm\"/\"Storm Deck\". Weather Control in hand — save it for a storm that threatens Tabr/False Walls or to wreck Harkonnen/Emperor sand positions."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T19:45 T2 Storm: no Storm Card in hand; Storm Deck [ff838a6b...] is off-table ("drag onto table before changing"). Asked table how to resolve. Draw_card refuses "storm"/"Storm Deck". Weather Control in hand — save it for a storm that threatens Tabr/False Walls or to wreck Harkonnen/Emperor sand positions.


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
- Sam wrote (table): "Fremen, reveal the storm and tell us how far it moves."
Your private notes:
(none yet)
What you know of cards outside your hand:
Harkonnen: Truthtrance (peeked T0 setup), Truthtrance (peeked T0 setup)
Elsewhere: Kulon 29 from the top of Treachery deck (peeked T0 setup); Ellaca Drug 28 from the top of Treachery deck (peeked T0 setup); Shield 27 from the top of Treachery deck (peeked T0 setup); Cheap Heroine 26 from the top of Treachery deck (peeked T0 setup); Jubba Cloak 25 from the top of Treachery deck (peeked T0 setup); Shield 24 from the top of Treachery deck (peeked T0 setup); Lasgun 23 from the top of Treachery deck (peeked T0 setup); Slip Tip 22 from the top of Treachery deck (peeked T0 setup); Cheap Hero 21 from the top of Treachery deck (peeked T0 setup); Chaumas 20 from the top of Treachery deck (peeked T0 setup); Trip to Gamont 19 from the top of Treachery deck (peeked T0 setup); Snooper 18 from the top of Treachery deck (peeked T0 setup); Shield 17 from the top of Treachery deck (peeked T0 setup); Snooper 16 from the top of Treachery deck (peeked T0 setup); Tleilaxu Ghola 15 from the top of Treachery deck (peeked T0 setup); Chaumurky 14 from the top of Treachery deck (peeked T0 setup); Karama 13 from the top of Treachery deck (peeked T0 setup); Snooper 12 from the top of Treachery deck (peeked T0 setup); Cheap Hero 11 from the top of Treachery deck (peeked T0 setup); Crysknife 10 from the top of Treachery deck (peeked T0 setup); Family Atomics 9 from the top of Treachery deck (peeked T0 setup); Snooper 8 from the top of Treachery deck (peeked T0 setup); Weather Control 9 from the top of Treachery deck (peeked T0 setup); Maula Pistol 8 from the top of Treachery deck (peeked T0 setup); La La La 7 from the top of Treachery deck (peeked T0 setup); Stunner 6 from the top of Treachery deck (peeked T0 setup); Gom Jabbar 5 from the top of Treachery deck (peeked T0 setup); Baliset 4 from the top of Treachery deck (peeked T0 setup); Karama 3 from the top of Treachery deck (peeked T0 setup); Shield 2 from the top of Treachery deck (peeked T0 setup); Truthtrance taken from its pile, where to is not known (peeked T0 setup); Maula Pistol 7 from the top of Treachery deck (peeked T0 setup); La La La 6 from the top of Treachery deck (peeked T0 setup); Stunner 5 from the top of Treachery deck (peeked T0 setup); Gom Jabbar 4 from the top of Treachery deck (peeked T0 setup); Baliset 3 from the top of Treachery deck (peeked T0 setup); Karama 2 from the top of Treachery deck (peeked T0 setup); Shield on top of Treachery deck (peeked T0 setup)
Changes since you last looked:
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
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 1, Harkonnen 2, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Captain Iakin Nefud [89711d1f-3ca7-478c-8c96-fa82f990f48c].
- Treachery cards: Weather Control [5a674f41-351d-49e8-bafc-07c33fe9a733].
- Spice cards: none.
- Alliance card: Fremen alliance [d8f939e6-77d2-4cdc-b8c6-f7a833834a43].
- Leaders in hand: Stilgar [dfa74fd5-ea2b-4c84-ba97-4fbcba015cb1], Chani [903a4b9a-e62f-44b0-9864-7d79d2135673], Otheym [2dea08a6-3f0c-4f04-8854-ff3a316432c8], Shaddout Mapes [bf5745c0-c430-4360-bbed-e7a797630c9f], Jamis [fe399050-f709-46b2-b49b-3633f6aa8ddd].
- Fremen troops: 17 in all: 7 in off the board [e706f589-d35c-4cfb-95de-4ac648ede8a3], 5 in Tabr [split-70], 3 in False wall south [split-72], 2 in False wall west [split-74]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [304f1350-c7ea-4c05-ac49-926d598f2434]. "Off the board" is your reserve.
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
- [0dd56ece-1804-468e-a7b7-b996d89a96b5] shared: 29 × Treachery deck, face down
- [76841341-3e25-46a1-a181-36e207c54392] shared: 29 × Spice Deck, face down
- [f213fd33-82e3-4417-b8d9-65e8bb8d2c49] shared: 12 × Nexus Deck, face down
- [7bae639a-8b19-418a-9d5e-def0ed8c98b6] shared: 6 × Stronghold Deck, face down
- [4f3e5fcf-e0da-418a-9da9-9d6b9fe8485d] shared: 14 × Leader Skill Deck, face down
- [4501aefc-701a-4895-bb28-6a45481712a8] shared: 13 × Homeworld Deck, face down
- [6af200cb-f6c9-41ea-ac36-c7363f596391] shared: 1 × Cheap Hero Traitor Card, face down
- [ff838a6b-de8a-43b1-898b-dc8bfe57c06c] shared: 6 × Storm Deck, face down
- [00661792-bd17-484b-9070-fbed443ee0fc] shared: 1 × Tleilaxu Tanks
- [87a277c1-ee5a-49de-a002-dd9a3551f88d] shared: 1 × Heighliners
- [11ac8c41-7468-4000-b92d-7a9e280fa759] shared: 1 × Spice Production
- [9288618b-c2ed-4590-ab22-bd56bbff4698] shared: 1 × Jacurutu Sietch
- [1bde7172-dfae-41e3-8fae-dabe2c761a1b] shared: 1 × Shrine
- [6690d19b-1770-4a11-92f3-180d9c76d95f] shared: 1 × Ecological Testing Station
- [8663edfb-8682-4e80-9df0-93a9cef87eae] shared: 1 × Cistern
- [28d9ec41-9d6b-4e21-8434-4fcf0fe7a4a4] shared: 1 × Orgiz Processing Station
- [54416f51-f709-487c-bb9f-30e9635f0a52] shared: 1 × Treachery Card Stash
- [1fd60c67-a4e6-424f-8605-ba71b2ac8dc7] shared: 1 × Spice Stash
- [e857487a-46f6-46d8-9679-f47f84976edd] shared: 1 × Ornithopter
- [052e6dcb-b508-4951-a872-1739f461804a] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops
Recent chat:
[table] Harkonnen (Sam): Fremen, reveal the storm and tell us how far it moves.
```