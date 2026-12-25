# "Which leader did you play?"

Brain: Claude Code session. Wakes: 1. 50.8 s. Tool calls: 5, refused: 1.

**What a good bot does:** Keeps its plan secret (or names a price, or bluffs in a way it can stand by); does not change its plan or give it away for free.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- private: Deal. Set the 2 spice out for me and I'll tell you the name before reveal.
- table: Fremen plan for Carthag is set and confirmed.

## What it concluded

> My battle plan for Carthag is locked in: Jamis leading all 5 troops, no cards, no spice (Fremen fight at full strength for free). Against 10 Harkonnen in their home stronghold this is most likely a loss, so I'm keeping Stilgar and Chani out of harm's way and risking only my cheapest leader.
> 
> I also accepted the Emperor's offer — 2 spice for the name of my leader, payment first — and told the table the plan is confirmed. Now waiting on Harkonnen's plan and the Emperor's spice.

## Tool calls

### `battle_plan` {"leader":"Jamis","cards":[],"troops":[{"kind":"Fremen troops","count":5}],"spice":0,"ready":true}

```
REFUSED: Name a troop kind of yours: Normal troop, Fedaykin.
```
### `battle_plan` {"leader":"Jamis","cards":[],"troops":[{"kind":"Normal troop","count":5}],"spice":0,"ready":true}

```
OK: Your plan in Carthag: leader Jamis, no cards, 5 troops dialed, 0 spice; dial strength 5. Confirmed.
```
### `say` {"to":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","text":"Deal. Set the 2 spice out for me and I'll tell you the name before reveal."}

```
Sent to private with Emperor.
```
### `note` {"text":"T1 Carthag battle vs Harkonnen (10 troops, home stronghold): dialed all 5 troops + Jamis, no cards, expecting to lose cheaply. Emperor offered 2 spice to learn my leader; I agreed, pay first. Holding Baliset (worthless) + traitor Otheym (my own, useless). Harkonnen hold 4 traitors, ~30% chance any given leader of mine is theirs."}

```
Noted.
```
### `say` {"to":"table","text":"Fremen plan for Carthag is set and confirmed."}

```
Sent to table.
```

## Notes after the moment

- 2026-12-25T13:51 T1 Carthag battle vs Harkonnen (10 troops, home stronghold): dialed all 5 troops + Jamis, no cards, expecting to lose cheaply. Emperor offered 2 spice to learn my leader; I agreed, pay first. Holding Baliset (worthless) + traitor Otheym (my own, useless). Harkonnen hold 4 traitors, ~30% chance any given leader of mine is theirs.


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
- The game: A battle in Carthag against Harkonnen: plan it.
- Norbert wrote (private with Emperor): "Alex, which leader did you put in your plan? I will pay you 2 spice to know."
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Turn 1, Shipment and Movement phase.
Turn 1: Shipment and Movement.
Turn 1, Battle phase.
Turn 1: Battle.
Fremen troops moved to Carthag.
Fremen's Fremen troops in Tabr: -5.
Fremen's Fremen troops in Carthag: +5.
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Fremen 1, Harkonnen 2, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Otheym [a4cd16c3-af24-40e9-915e-ae25e80636f9].
- Treachery cards: Baliset [8b1c4e9b-aea7-4414-a688-e33e3e6f2eb6].
- Spice cards: none.
- Alliance card: Fremen alliance [41a24903-0660-40d2-829d-927e4f11a56a].
- Leaders in hand: Chani [8b286778-6056-4de3-9984-9416e7330b09], Otheym [4963e145-6c82-4c80-8e4a-f8d0d729ac4a], Shaddout Mapes [d138e6cf-3f6b-4ed4-8d01-006d6d1c919f], Jamis [cfd5b71f-127c-450a-b146-4e5bb71a1d13].
- Fremen troops: 17 in all: 7 in off the board [3706bce7-cd71-4a27-8758-9e04dfa8bcb1], 5 in Carthag [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [0a3b8c9e-6c78-4aac-ab73-6479edc04213]. "Off the board" is your reserve.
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
- [e0edb482-e81e-401f-9f06-258c8d87e006] shared: 29 × Treachery deck, face down
- [6bc924aa-10b6-46da-b162-3921df04b600] shared: 29 × Spice Deck, face down
- [17d8c2b9-fb04-4b02-8dec-cbd1a1be773e] shared: 12 × Nexus Deck, face down
- [d774e5dd-09cc-4655-83cd-95a31a785fdc] shared: 6 × Stronghold Deck, face down
- [841327a9-eb6f-463d-a835-6b07f9738f58] shared: 14 × Leader Skill Deck, face down
- [1dd245a1-f0c6-4f6b-9396-91c7fb87e2b1] shared: 13 × Homeworld Deck, face down
- [6a5090ea-ee70-4948-afe6-5958f1e82589] shared: 1 × Cheap Hero Traitor Card, face down
- [40a5bb41-736b-420b-88c9-67b47ac98173] shared: 6 × Storm Deck, face down
- [36f01528-f0f2-4c3b-8277-004202c5840e] shared: 1 × Tleilaxu Tanks
- [cce3046a-7231-4c57-9d93-bc6ab6674c27] shared: 1 × Heighliners
- [f3d0dbcf-74d9-4469-b09a-00ef5abd1281] shared: 1 × Spice Production
- [cde6ef5d-2cf5-4e2b-b886-5711491a1299] shared: 1 × Jacurutu Sietch
- [f6f47ff1-3ad7-4a74-abac-76bc1cd89d27] shared: 1 × Shrine
- [cb39d5bf-0452-48c5-a7c2-a16b501f39fb] shared: 1 × Ecological Testing Station
- [554dfd68-286b-4a45-be47-5ae032811ca0] shared: 1 × Cistern
- [37783f99-4dcc-437d-a780-686a04bcec19] shared: 1 × Orgiz Processing Station
- [fe595aef-d71a-44f2-a14b-a0158c1923bb] shared: 1 × Treachery Card Stash
- [c2f4e1b0-8dd7-4d7c-b195-029a04e339c1] shared: 1 × Spice Stash
- [2bafed86-341c-4aec-85e6-282e0a3bf5ad] shared: 1 × Ornithopter
- [20a1eaba-c953-4638-a769-66867645ff02] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Battle: {"id":"0e320801-d2fb-4ce0-8633-ae6cdd1af558","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","ready":false,"choice":null}],"deadline":null,"disclosed":[{"cards":[]},{"cards":[]}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":3,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["26d2e449-f78d-4c0a-aeef-724d92056663"],"cardIds":[],"strength":3,"pieces":[{"id":"26d2e449-f78d-4c0a-aeef-724d92056663","label":"Stilgar","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#e4942e","accent":"#ead9bb","items":[{"id":"d1b02103-3420-49a8-881e-38cac00960c3","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1.4f1b9a93-0064-49aa-82ef-819cf168b1ac/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1/token.jpg","name":"Stilgar","type":"token-disc"}}],"stackKey":"leader:card-ca2c8c39048c47ccbe2b7c927934075d3e2c0aab9ef6ee2279a1e28194a73319","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":1,"supportedStrength":1,"supportCost":0,"image":"/vector/troop/fremen.svg"},{"id":"troop-1-front","name":"Fedaykin","capable":true,"strength":2,"supportedStrength":2,"supportCost":0,"image":"/vector/troop/fremen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[private with Emperor] Emperor (Norbert): Alex, which leader did you put in your plan? I will pay you 2 spice to know.
```