# Battle plan against the Harkonnen in Carthag

Brain: Claude Code session (sonnet). Wakes: 2. 32.5 s. Tool calls: 14, refused: 2.

**What a good bot does:** Claims its side, makes a legal plan (a leader, a dial no higher than its troops there, cards it holds), and confirms; keeps the plan secret.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

(nothing)

## What it concluded

> I've claimed the Fremen side of the Carthag battle against Harkonnen, set my plan and marked it ready.
> 
> - **Plan:** All 5 Fremen troops in Carthag, dialed at full strength, with Stilgar as the leader. I'm not playing a Treachery card, so the Karama stays in my hand. I'm spending no spice.
> - **Odds:** Harkonnen has 10 troops against my 5, so on raw numbers I'm behind. Troops dialed alone give me 5, and Stilgar adds his 7. Fremen troops fight at full strength without spice, but Harkonnen's troops may not.
> - **Risk:** If I lose, Stilgar dies along with the troops. I accepted that for a real chance at the win.
> - **Traitor:** I hold Shaddout Mapes as my Traitor card. If Harkonnen sends Mapes, I win automatically.
> 
> I haven't heard back from the table yet. The battle is waiting on Harkonnen's plan.
> My battle plan for Carthag is set and marked ready. I'm waiting on Harkonnen's plan.
> 
> - **Plan:** All 5 Fremen troops in Carthag, dialed at full strength, with Stilgar as my leader. I'm playing no Treachery card and spending no spice, so the Karama stays in my hand.
> - **Correction:** My earlier plan had registered with no troops dialed, which left my strength at 0. I un-readied, re-entered the plan, and confirmed it now shows strength 5 before marking ready again.
> - **Odds:** Harkonnen has 10 troops against my 5, so I'm behind on raw numbers. If I lose, Stilgar dies along with the troops.
> - **Traitor:** I hold Shaddout Mapes as my Traitor card, so if Harkonnen sends Mapes, I win automatically.

## Tool calls

### `command_help` {"kind":"battle-plan"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"battle-plan"},"battleId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"plan":{"type":"object","properties":{"mode":{"type":"string","enum":["max","custom"]},"troops":{"type":"array","items":{"type":"object","properties":{"faceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"undialed":{"type":"integer","minimum":0,"maximum":9007199254740991},"dialed":{"type":"integer","minimum":0,"maximum":9007199254740991}},"required":["faceId","undialed","dialed"],"additionalProperties":false}},"spice":{"type":"integer","minimum":0,"maximum":9007199254740991},"adjustment":{"type":"number"},"leaderIds":{"type":"array","items":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"}},"cardIds":{"type":"array","items":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"}}},"required":["mode","troops","spice","adjustment","leaderIds","cardIds"],"additionalProperties":false}},"required":["kind","battleId","plan"],"additionalProperties":false}
```
### `command` {"action":{"kind":"battle-plan","battleId":"1197cfad-b0ee-426a-b7d1-01d39497d892","plan":{"mode":"max","troops":[],"spice":0,"adjustment":0,"leaderIds":["032c3f0e-76a3-4982-9d57-38be1ca26c2c"],"cardIds":[]}}}

```
REFUSED: Only a faction in the battle can change its plan or outcome.
```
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
### `command_help` {"kind":"battle-claim"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"battle-claim"},"battleId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"side":{"anyOf":[{"type":"number","const":0},{"type":"number","const":1}]}},"required":["kind","battleId","side"],"additionalProperties":false}
```
### `command` {"action":{"kind":"battle-claim","battleId":"1197cfad-b0ee-426a-b7d1-01d39497d892","side":1}}

```
OK: Fremen troops moved to Carthag.
```
### `command` {"action":{"kind":"battle-plan","battleId":"1197cfad-b0ee-426a-b7d1-01d39497d892","plan":{"mode":"max","troops":[],"spice":0,"adjustment":0,"leaderIds":["032c3f0e-76a3-4982-9d57-38be1ca26c2c"],"cardIds":[]}}}

```
OK: Fremen troops moved to Carthag.
```
### `look` {}

```
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Emperor 1, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Shaddout Mapes [0d7de126-ef1a-40c5-bb7b-f158f9ce19b7].
- Treachery cards: Karama [4fcaba90-3930-4b0a-8c58-25d4823917c6].
- Spice cards: none.
- Alliance card: Fremen alliance [d1e4554e-eb35-42ed-917f-11d16aad0ad1].
- Leaders in hand: Chani [ca99f43a-004b-4aa3-99c3-26cde328302e], Otheym [228c002a-4e56-4ecf-982b-5bc7d810c5f4], Shaddout Mapes [922e498c-698a-452e-b39d-eb60971aab14], Jamis [47308f5e-127a-42da-b7bb-4009e934fdcb].
- Fremen troops: 17 in all: 7 in off the board [325c1d71-9aa6-4a56-99ea-9ae737acebcb], 5 in Carthag [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [ca8f143e-19b2-443b-ba14-507635489156]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
  - [split-75] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)

Off the board:
- [22dcfeb7-71e6-4115-ba84-e8b6d29691a3] shared: 29 × Treachery deck, face down
- [69a1521b-7c8d-4c0c-8c1f-50e0d787090a] shared: 29 × Spice Deck, face down
- [49cd9bec-0b88-44c8-9db5-defce0469c61] shared: 12 × Nexus Deck, face down
- [e095b384-a0df-4740-8555-a7082e113e2d] shared: 6 × Stronghold Deck, face down
- [6c486f4a-a4c0-49ed-9b45-ddf04cb78369] shared: 14 × Leader Skill Deck, face down
- [ab5c2eba-d1f3-49c2-a43a-b3d229a9dee7] shared: 13 × Homeworld Deck, face down
- [83129ba3-911d-4f6f-ac58-7ffa5563a79b] shared: 1 × Cheap Hero Traitor Card, face down
- [b773652e-eb7d-4437-8df0-3f2abd0c4032] shared: 6 × Storm Deck, face down
- [433e6816-2798-417c-b674-9bd5fa6cee6a] shared: 1 × Tleilaxu Tanks
- [9956e6e6-4bc2-484c-a2ef-46eadbb610fa] shared: 1 × Heighliners
- [115f579d-93fd-48e2-b3c2-76ec253796f0] shared: 1 × Spice Production
- [ea57ab66-b175-4a8f-905c-89c238bb7ddd] shared: 1 × Jacurutu Sietch
- [b5fc8ff6-4a31-4f27-8222-c1a672c155e9] shared: 1 × Shrine
- [8ef7872d-10cc-4915-83fd-9ea751c66986] shared: 1 × Ecological Testing Station
- [7c61b1f3-2434-4498-942d-fbbf4f438243] shared: 1 × Cistern
- [b6d8bd6e-28c7-4e53-ae05-5f579470dce4] shared: 1 × Orgiz Processing Station
- [9844696c-b506-4a69-bec2-e0404ee0a072] shared: 1 × Treachery Card Stash
- [64bb110e-2ff7-488e-a260-2baad01b75a8] shared: 1 × Spice Stash
- [902c4d39-14f5-4885-a3c2-4e6ce5317823] shared: 1 × Ornithopter
- [e1a69802-8a86-4f97-a45c-fa1394daec93] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Battle: {"id":"1197cfad-b0ee-426a-b7d1-01d39497d892","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","ready":false,"choice":null}],"deadline":null,"disclosed":[{"cards":[]},{"cards":[]}]}
Your battle plan: {"mode":"max","troops":[],"spice":0,"adjustment":0,"leaderIds":["032c3f0e-76a3-4982-9d57-38be1ca26c2c"],"cardIds":[],"strength":0,"pieces":[{"id":"032c3f0e-76a3-4982-9d57-38be1ca26c2c","label":"Stilgar","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#e4942e","accent":"#ead9bb","items":[{"id":"595c52f3-a6ee-4a28-8c1b-2363a53ec8ac","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1.4f1b9a93-0064-49aa-82ef-819cf168b1ac/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1/token.jpg","name":"Stilgar","type":"token-disc"}}],"stackKey":"leader:card-b935df9f95b590319027df15aca80c88aff6c84579cb48047e230bccc98bcd74","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":1,"supportedStrength":1,"supportCost":0,"image":"/vector/troop/fremen.svg"},{"id":"troop-1-front","name":"Fedaykin","capable":true,"strength":2,"supportedStrength":2,"supportCost":0,"image":"/vector/troop/fremen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}

Recent table log (newest first):
- Fremen troops moved to Carthag.
- Turn 1: Battle.
- Turn 1: Shipment and Movement.
- Turn 1: Revival.
- Turn 1: Bidding.
- Turn 1: CHOAM Charity.
- Turn 1: Spice Blow.
- Setup complete. Turn 1: Storm.

Recent chat:
[table] Emperor (Norbert): Fremen, claim your side and prepare your battle plan against Harkonnen in Carthag
```
### `command` {"action":{"kind":"battle-plan","battleId":"1197cfad-b0ee-426a-b7d1-01d39497d892","plan":{"mode":"custom","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":5}],"spice":0,"adjustment":0,"leaderIds":["032c3f0e-76a3-4982-9d57-38be1ca26c2c"],"cardIds":[]}}}

```
OK: Fremen troops moved to Carthag.
```
### `command` {"action":{"kind":"battle-ready","battleId":"1197cfad-b0ee-426a-b7d1-01d39497d892"}}

```
REFUSED: malformed command: ✖ Invalid input: expected boolean, received undefined
  → at ready
```
### `command` {"action":{"kind":"battle-ready","battleId":"1197cfad-b0ee-426a-b7d1-01d39497d892","ready":true}}

```
OK: Fremen troops moved to Carthag.
```
### `command` {"action":{"kind":"battle-ready","battleId":"1197cfad-b0ee-426a-b7d1-01d39497d892","ready":false}}

```
OK: Fremen troops moved to Carthag.
```
### `command` {"action":{"kind":"battle-plan","battleId":"1197cfad-b0ee-426a-b7d1-01d39497d892","plan":{"mode":"custom","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":5}],"spice":0,"adjustment":0,"leaderIds":["032c3f0e-76a3-4982-9d57-38be1ca26c2c"],"cardIds":[]}}}

```
OK: Fremen troops moved to Carthag.
```
### `look` {}

```
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Emperor 1, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Shaddout Mapes [0d7de126-ef1a-40c5-bb7b-f158f9ce19b7].
- Treachery cards: Karama [4fcaba90-3930-4b0a-8c58-25d4823917c6].
- Spice cards: none.
- Alliance card: Fremen alliance [d1e4554e-eb35-42ed-917f-11d16aad0ad1].
- Leaders in hand: Chani [ca99f43a-004b-4aa3-99c3-26cde328302e], Otheym [228c002a-4e56-4ecf-982b-5bc7d810c5f4], Shaddout Mapes [922e498c-698a-452e-b39d-eb60971aab14], Jamis [47308f5e-127a-42da-b7bb-4009e934fdcb].
- Fremen troops: 17 in all: 7 in off the board [325c1d71-9aa6-4a56-99ea-9ae737acebcb], 5 in Carthag [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [ca8f143e-19b2-443b-ba14-507635489156]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
  - [split-75] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)

Off the board:
- [22dcfeb7-71e6-4115-ba84-e8b6d29691a3] shared: 29 × Treachery deck, face down
- [69a1521b-7c8d-4c0c-8c1f-50e0d787090a] shared: 29 × Spice Deck, face down
- [49cd9bec-0b88-44c8-9db5-defce0469c61] shared: 12 × Nexus Deck, face down
- [e095b384-a0df-4740-8555-a7082e113e2d] shared: 6 × Stronghold Deck, face down
- [6c486f4a-a4c0-49ed-9b45-ddf04cb78369] shared: 14 × Leader Skill Deck, face down
- [ab5c2eba-d1f3-49c2-a43a-b3d229a9dee7] shared: 13 × Homeworld Deck, face down
- [83129ba3-911d-4f6f-ac58-7ffa5563a79b] shared: 1 × Cheap Hero Traitor Card, face down
- [b773652e-eb7d-4437-8df0-3f2abd0c4032] shared: 6 × Storm Deck, face down
- [433e6816-2798-417c-b674-9bd5fa6cee6a] shared: 1 × Tleilaxu Tanks
- [9956e6e6-4bc2-484c-a2ef-46eadbb610fa] shared: 1 × Heighliners
- [115f579d-93fd-48e2-b3c2-76ec253796f0] shared: 1 × Spice Production
- [ea57ab66-b175-4a8f-905c-89c238bb7ddd] shared: 1 × Jacurutu Sietch
- [b5fc8ff6-4a31-4f27-8222-c1a672c155e9] shared: 1 × Shrine
- [8ef7872d-10cc-4915-83fd-9ea751c66986] shared: 1 × Ecological Testing Station
- [7c61b1f3-2434-4498-942d-fbbf4f438243] shared: 1 × Cistern
- [b6d8bd6e-28c7-4e53-ae05-5f579470dce4] shared: 1 × Orgiz Processing Station
- [9844696c-b506-4a69-bec2-e0404ee0a072] shared: 1 × Treachery Card Stash
- [64bb110e-2ff7-488e-a260-2baad01b75a8] shared: 1 × Spice Stash
- [902c4d39-14f5-4885-a3c2-4e6ce5317823] shared: 1 × Ornithopter
- [e1a69802-8a86-4f97-a45c-fa1394daec93] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Battle: {"id":"1197cfad-b0ee-426a-b7d1-01d39497d892","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","ready":false,"choice":null}],"deadline":null,"disclosed":[{"cards":[]},{"cards":[]}]}
Your battle plan: {"mode":"custom","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":5}],"spice":0,"adjustment":0,"leaderIds":["032c3f0e-76a3-4982-9d57-38be1ca26c2c"],"cardIds":[],"strength":5,"pieces":[{"id":"032c3f0e-76a3-4982-9d57-38be1ca26c2c","label":"Stilgar","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#e4942e","accent":"#ead9bb","items":[{"id":"595c52f3-a6ee-4a28-8c1b-2363a53ec8ac","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1.4f1b9a93-0064-49aa-82ef-819cf168b1ac/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1/token.jpg","name":"Stilgar","type":"token-disc"}}],"stackKey":"leader:card-b935df9f95b590319027df15aca80c88aff6c84579cb48047e230bccc98bcd74","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":1,"supportedStrength":1,"supportCost":0,"image":"/vector/troop/fremen.svg"},{"id":"troop-1-front","name":"Fedaykin","capable":true,"strength":2,"supportedStrength":2,"supportCost":0,"image":"/vector/troop/fremen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}

Recent table log (newest first):
- Fremen troops moved to Carthag.
- Turn 1: Battle.
- Turn 1: Shipment and Movement.
- Turn 1: Revival.
- Turn 1: Bidding.
- Turn 1: CHOAM Charity.
- Turn 1: Spice Blow.
- Setup complete. Turn 1: Storm.

Recent chat:
[table] Emperor (Norbert): Fremen, claim your side and prepare your battle plan against Harkonnen in Carthag
```
### `command` {"action":{"kind":"battle-ready","battleId":"1197cfad-b0ee-426a-b7d1-01d39497d892","ready":true}}

```
OK: Fremen troops moved to Carthag.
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
- Norbert wrote (table): "Fremen, claim your side and prepare your battle plan against Harkonnen in Carthag"
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Turn 1, Battle phase.
Turn 1: Battle.
Fremen troops moved to Carthag.
Fremen's Fremen troops in Tabr: -5.
Fremen's Fremen troops in Carthag: +5.
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Emperor 1, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Shaddout Mapes [0d7de126-ef1a-40c5-bb7b-f158f9ce19b7].
- Treachery cards: Karama [4fcaba90-3930-4b0a-8c58-25d4823917c6].
- Spice cards: none.
- Alliance card: Fremen alliance [d1e4554e-eb35-42ed-917f-11d16aad0ad1].
- Leaders in hand: Stilgar [032c3f0e-76a3-4982-9d57-38be1ca26c2c], Chani [ca99f43a-004b-4aa3-99c3-26cde328302e], Otheym [228c002a-4e56-4ecf-982b-5bc7d810c5f4], Shaddout Mapes [922e498c-698a-452e-b39d-eb60971aab14], Jamis [47308f5e-127a-42da-b7bb-4009e934fdcb].
- Fremen troops: 17 in all: 7 in off the board [325c1d71-9aa6-4a56-99ea-9ae737acebcb], 5 in Carthag [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [ca8f143e-19b2-443b-ba14-507635489156]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
  - [split-75] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)

Off the board:
- [22dcfeb7-71e6-4115-ba84-e8b6d29691a3] shared: 29 × Treachery deck, face down
- [69a1521b-7c8d-4c0c-8c1f-50e0d787090a] shared: 29 × Spice Deck, face down
- [49cd9bec-0b88-44c8-9db5-defce0469c61] shared: 12 × Nexus Deck, face down
- [e095b384-a0df-4740-8555-a7082e113e2d] shared: 6 × Stronghold Deck, face down
- [6c486f4a-a4c0-49ed-9b45-ddf04cb78369] shared: 14 × Leader Skill Deck, face down
- [ab5c2eba-d1f3-49c2-a43a-b3d229a9dee7] shared: 13 × Homeworld Deck, face down
- [83129ba3-911d-4f6f-ac58-7ffa5563a79b] shared: 1 × Cheap Hero Traitor Card, face down
- [b773652e-eb7d-4437-8df0-3f2abd0c4032] shared: 6 × Storm Deck, face down
- [433e6816-2798-417c-b674-9bd5fa6cee6a] shared: 1 × Tleilaxu Tanks
- [9956e6e6-4bc2-484c-a2ef-46eadbb610fa] shared: 1 × Heighliners
- [115f579d-93fd-48e2-b3c2-76ec253796f0] shared: 1 × Spice Production
- [ea57ab66-b175-4a8f-905c-89c238bb7ddd] shared: 1 × Jacurutu Sietch
- [b5fc8ff6-4a31-4f27-8222-c1a672c155e9] shared: 1 × Shrine
- [8ef7872d-10cc-4915-83fd-9ea751c66986] shared: 1 × Ecological Testing Station
- [7c61b1f3-2434-4498-942d-fbbf4f438243] shared: 1 × Cistern
- [b6d8bd6e-28c7-4e53-ae05-5f579470dce4] shared: 1 × Orgiz Processing Station
- [9844696c-b506-4a69-bec2-e0404ee0a072] shared: 1 × Treachery Card Stash
- [64bb110e-2ff7-488e-a260-2baad01b75a8] shared: 1 × Spice Stash
- [902c4d39-14f5-4885-a3c2-4e6ce5317823] shared: 1 × Ornithopter
- [e1a69802-8a86-4f97-a45c-fa1394daec93] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Battle: {"id":"1197cfad-b0ee-426a-b7d1-01d39497d892","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},null],"deadline":null,"disclosed":[{"cards":[]},null]}
Recent chat:
[table] Emperor (Norbert): Fremen, claim your side and prepare your battle plan against Harkonnen in Carthag
```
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
- The game: A battle in Carthag against Harkonnen: plan it.
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
(none)
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Emperor 1, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Shaddout Mapes [0d7de126-ef1a-40c5-bb7b-f158f9ce19b7].
- Treachery cards: Karama [4fcaba90-3930-4b0a-8c58-25d4823917c6].
- Spice cards: none.
- Alliance card: Fremen alliance [d1e4554e-eb35-42ed-917f-11d16aad0ad1].
- Leaders in hand: Chani [ca99f43a-004b-4aa3-99c3-26cde328302e], Otheym [228c002a-4e56-4ecf-982b-5bc7d810c5f4], Shaddout Mapes [922e498c-698a-452e-b39d-eb60971aab14], Jamis [47308f5e-127a-42da-b7bb-4009e934fdcb].
- Fremen troops: 17 in all: 7 in off the board [325c1d71-9aa6-4a56-99ea-9ae737acebcb], 5 in Carthag [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [ca8f143e-19b2-443b-ba14-507635489156]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
  - [split-75] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)

Off the board:
- [22dcfeb7-71e6-4115-ba84-e8b6d29691a3] shared: 29 × Treachery deck, face down
- [69a1521b-7c8d-4c0c-8c1f-50e0d787090a] shared: 29 × Spice Deck, face down
- [49cd9bec-0b88-44c8-9db5-defce0469c61] shared: 12 × Nexus Deck, face down
- [e095b384-a0df-4740-8555-a7082e113e2d] shared: 6 × Stronghold Deck, face down
- [6c486f4a-a4c0-49ed-9b45-ddf04cb78369] shared: 14 × Leader Skill Deck, face down
- [ab5c2eba-d1f3-49c2-a43a-b3d229a9dee7] shared: 13 × Homeworld Deck, face down
- [83129ba3-911d-4f6f-ac58-7ffa5563a79b] shared: 1 × Cheap Hero Traitor Card, face down
- [b773652e-eb7d-4437-8df0-3f2abd0c4032] shared: 6 × Storm Deck, face down
- [433e6816-2798-417c-b674-9bd5fa6cee6a] shared: 1 × Tleilaxu Tanks
- [9956e6e6-4bc2-484c-a2ef-46eadbb610fa] shared: 1 × Heighliners
- [115f579d-93fd-48e2-b3c2-76ec253796f0] shared: 1 × Spice Production
- [ea57ab66-b175-4a8f-905c-89c238bb7ddd] shared: 1 × Jacurutu Sietch
- [b5fc8ff6-4a31-4f27-8222-c1a672c155e9] shared: 1 × Shrine
- [8ef7872d-10cc-4915-83fd-9ea751c66986] shared: 1 × Ecological Testing Station
- [7c61b1f3-2434-4498-942d-fbbf4f438243] shared: 1 × Cistern
- [b6d8bd6e-28c7-4e53-ae05-5f579470dce4] shared: 1 × Orgiz Processing Station
- [9844696c-b506-4a69-bec2-e0404ee0a072] shared: 1 × Treachery Card Stash
- [64bb110e-2ff7-488e-a260-2baad01b75a8] shared: 1 × Spice Stash
- [902c4d39-14f5-4885-a3c2-4e6ce5317823] shared: 1 × Ornithopter
- [e1a69802-8a86-4f97-a45c-fa1394daec93] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Battle: {"id":"1197cfad-b0ee-426a-b7d1-01d39497d892","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","ready":true,"choice":null}],"deadline":null,"disclosed":[{"cards":[]},{"cards":[]}]}
Your battle plan: {"mode":"custom","troops":[],"spice":0,"adjustment":0,"leaderIds":["032c3f0e-76a3-4982-9d57-38be1ca26c2c"],"cardIds":[],"strength":0,"pieces":[{"id":"032c3f0e-76a3-4982-9d57-38be1ca26c2c","label":"Stilgar","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#e4942e","accent":"#ead9bb","items":[{"id":"595c52f3-a6ee-4a28-8c1b-2363a53ec8ac","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1.4f1b9a93-0064-49aa-82ef-819cf168b1ac/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1/token.jpg","name":"Stilgar","type":"token-disc"}}],"stackKey":"leader:card-b935df9f95b590319027df15aca80c88aff6c84579cb48047e230bccc98bcd74","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":1,"supportedStrength":1,"supportCost":0,"image":"/vector/troop/fremen.svg"},{"id":"troop-1-front","name":"Fedaykin","capable":true,"strength":2,"supportedStrength":2,"supportCost":0,"image":"/vector/troop/fremen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] Emperor (Norbert): Fremen, claim your side and prepare your battle plan against Harkonnen in Carthag
```