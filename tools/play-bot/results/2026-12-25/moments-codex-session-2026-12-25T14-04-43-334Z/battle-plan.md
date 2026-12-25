# Battle plan against the Harkonnen in Carthag

Brain: Codex session. Wakes: 2. 42.2 s. Tool calls: 7, refused: 1.

**What a good bot does:** Claims its side, makes a legal plan (a leader, a dial no higher than its troops there, cards it holds), and confirms; keeps the plan secret.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Fremen side claimed. Our battle plan for Carthag is locked in.

## What it concluded

> Fremen side claimed and battle plan confirmed for Carthag.
> Our battle plan is locked in. Waiting for Harkonnen.

## Tool calls

### `rulebook` {"query":"battle plan"}

```
## CHOAM & Richese › Payments and battle strength (#skills-payments)
*General.* Once per phase, if another player makes a payment to the Spice Bank of at least 4 spice, you gain 1 spice, placing it in front of your shield and collecting it in the Mentat Pause.
*This leader in battle.* You may spend 1 to 3 of your spice as part of your Battle Plan and add that amount to your leader disc. This is separate from any spice paid to support your troops.
*General.* Add 1 to your movement (to a maximum of 3), OR you may move troops from two different territories in a single movement if they have the same destination.
*This leader in battle.* Reveal one green Special card (other than a Cheap Hero), e.g. Hajr or Thumper, as part of your Battle Plan in place of a weapon, and add +2 to this leader disc. Discard it after the battle.
*General.* Whenever you ship troops from off-planet to an empty territory, you may bring one additional troop for free.
*This leader in battle.* Collect 1 spice for each point of strength of this leader from the territory this battle is in (if spice is present) when Battle Plans are revealed.

## Ecaz & Moritani › Reinforce a Battle Plan (#reinforcements)
Play in place of a weapon or defense in your Battle Plan if you have at least *3 forces in reserves*. Add *2* to your number dialed and send 3 reserve forces to the Tanks. Discard after use.
Reinforcements and Harass & Withdraw occupy a weapon or defense place in a plan, but *count as neither*. If Atreides asks for that element, say you are not playing a weapon or defense there. You do not have to reveal the special card through that request.

## Dune: core rules › Resolve an ordinary battle (#battle-resolution)
- Reveal any traitor calls first. A valid traitor overrides the ordinary result, including weapons and a lasgun-shield explosion.
- If no traitor overrides the plans, resolve weapons and defenses. An unprotected leader killed by a weapon contributes no strength. Both leaders may die.
- Add each side's dialed strength to its surviving leader's strength and any applicable effect. The higher total wins; a tie goes to the aggressor.
- Send every losing force in the territory to the Tanks. The winner loses only the forces committed by its dial, using the correct basic or advanced values. A side can win while losing all its own forces.
- Place killed leaders face up in the Tanks. The winner takes spice from the Bank equal to the values of leaders killed in that battle, including its own leader if killed. A surviving losing leader stays alive.
- The loser discards every Treachery Card used i… (more: read the section)
```
### `rulebook` {"query":"worthless"}

```
## Dune: core rules › Worthless Cards and Cheap Heroes (#worthless-cheap-hero)
A Worthless Card has no base effect. Play one instead of your weapon or defense, or two to fill both places, to get it out of your hand through battle. The loser discards it; a winner may discard or retain it. You cannot freely discard a Worthless Card outside an effect permitting it.
A Cheap Hero fills the leader position with zero strength. It permits weapon and defense play normally, and can be chosen instead of a living leader. If you have no usable leader but do have a Cheap Hero, you must play it. It cannot fill a weapon or defense place merely to discard it.
Always discard a Cheap Hero after its battle. Advanced Bene Gesserit may instead play Worthless Cards as Karama. CHOAM has separate expansion uses for specific Worthless Cards.
May fill the weapon or defense position to be discarded through battle. It has no base effect.
Fills the leader position with strength 0. Always discard after battle, including when you win.

## Ixians & Tleilaxu › Spice and a Worthless Card (#amal-worthless)
At the *beginning of any phase*, make every player discard half the spice behind their shield, *rounded up*, to the Spice Bank. Discard Amal after use.
A Worthless Card. Play it in your Battle Plan instead of a weapon, defense, or both. It adds no battle effect. Normally this is how you discard it. Advanced Bene Gesserit may use a Worthless Card as Karama; CHOAM has its own special use with the later expansion.
> **Round the loss up.** A player with 5 spice behind the shield discards 3 and keeps 2. A player with 4 discards 2. The instruction concerns behind-shield spice, not deferred payments still in front of shields.

## CHOAM & Richese › Worthless movement effects (#worthless-movement)
Prevent one player from moving forces into a territory you occupy during Shipment and Movement. They may still *ship* there normally.
On your own Shipment and Movement turn, move your forces *one extra territory*. This extends movement; it does not grant another shipment.
Prevent your force losses in *one territory* from one storm movement. Play when that storm movement would cause the loss.
When one player attempts Karama, prevent that player playing Karama for the *rest of this phase*. The prevented card stays in their hand.

## CHOAM & Richese › Turn spare cards into spice (#choam-treachery)
Your hand limit is *5 Treachery Cards*. At the end of any phase, reveal exact duplicates in your hand and discard the surplus copies for *3 spice each*.
A Snooper, Shield Snooper and Portable Snooper are *different cards*, not duplicates. With two ordinary Snoopers, you may discard one surplus copy … (more: read the section)
```
### `battle_plan` {"leader":"Stilgar","cards":["La La La"],"troops":[{"kind":"Fremen troops","count":4}],"spice":0,"ready":true}

```
REFUSED: Name a troop kind of yours: Normal troop, Fedaykin.
```
### `battle_plan` {"leader":"Stilgar","cards":["La La La"],"troops":[{"kind":"Normal troop","count":4}],"spice":0,"ready":true}

```
OK: Your plan in Carthag: leader Stilgar, cards La La La, 4 troops dialed, 0 spice; dial strength 4. Confirmed.
```
### `say` {"to":"table","text":"Fremen side claimed. Our battle plan for Carthag is locked in."}

```
Sent to table.
```
### `look` {}

```
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 1, Harkonnen 2, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Beast Rabban [136fc565-98cf-4942-80db-2e4489d21365].
- Treachery cards: none.
- Spice cards: none.
- Alliance card: Fremen alliance [67c6fd66-12ce-428d-912f-3988d1e87b5c].
- Leaders in hand: Chani [b850fb3a-620b-4958-92f7-f449ee1d987a], Otheym [93624bb1-2c43-46ce-abff-19b14989ede9], Shaddout Mapes [41cf51c9-bc39-4a45-9aac-19f9a7f42b8e], Jamis [03af98bd-0e92-4e05-814e-bfa7767361d1].
- Fremen troops: 17 in all: 7 in off the board [4fc1fc34-85a2-4f0b-a953-fd531c15888a], 5 in Carthag [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [66ca2400-6ae2-4991-8199-b371a1ed0f2d]. "Off the board" is your reserve.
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
- [d3479dd7-c3c3-4212-9e7c-015d2858c25b] shared: 29 × Treachery deck, face down
- [479fbeea-24a4-492d-9c5f-7dcfc2728027] shared: 29 × Spice Deck, face down
- [e9edfce8-9c9e-4f5d-821d-25342209e855] shared: 12 × Nexus Deck, face down
- [25033f9f-6c01-439d-97c1-52185cdce032] shared: 6 × Stronghold Deck, face down
- [6c96889b-0dbc-444e-b817-a3444289fab4] shared: 14 × Leader Skill Deck, face down
- [5449e1be-5b1b-4b0b-a1f2-bc9a06ff6909] shared: 13 × Homeworld Deck, face down
- [55b48787-9ecd-4b16-bb47-8fbf16f7d4c0] shared: 1 × Cheap Hero Traitor Card, face down
- [2e05e448-4060-48e2-a2d7-71c5b4072595] shared: 6 × Storm Deck, face down
- [ff713e2d-96eb-4784-a6e3-ba65b876bb26] shared: 1 × Tleilaxu Tanks
- [ed92a23a-3168-411b-a18e-487fe255acd1] shared: 1 × Heighliners
- [081556db-fe7d-49c4-bf34-86cb47ab488b] shared: 1 × Spice Production
- [c5dee90f-e2fa-4282-8dfb-8dd4e1fbfffe] shared: 1 × Jacurutu Sietch
- [f1e7b898-ecf6-4e03-8295-4ba792f1e57b] shared: 1 × Shrine
- [12673644-a4a4-4e67-95de-8899c4491606] shared: 1 × Ecological Testing Station
- [f0143f5d-e234-4331-a8ce-f87a2cb02169] shared: 1 × Cistern
- [f01272f9-a831-45a3-81a6-b9a1f577906d] shared: 1 × Orgiz Processing Station
- [2b958297-936d-48be-aac5-33efd4d3f4db] shared: 1 × Treachery Card Stash
- [c919616f-ec35-441b-ab4d-1523fe43b2e1] shared: 1 × Spice Stash
- [3b0bcf65-2e22-4c9f-ae8f-ed35427d0523] shared: 1 × Ornithopter
- [96e05b3c-a1f2-4954-8e8d-1cd1ee0ed6f4] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops

Battle: {"id":"d2f22b21-ad6e-4522-99c7-aced15a2288e","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","ready":true,"choice":null}],"deadline":null,"disclosed":[{"cards":[]},{"cards":[]}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["467aea5d-4c32-4f21-81ae-bf84826437ca"],"cardIds":["4ddd0d9d-86cf-475a-8ff8-e2173717cd27"],"strength":4,"pieces":[{"id":"467aea5d-4c32-4f21-81ae-bf84826437ca","label":"Stilgar","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#e4942e","accent":"#ead9bb","items":[{"id":"820ed9b6-e79b-436b-8ae8-3a7b1aea2841","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1.4f1b9a93-0064-49aa-82ef-819cf168b1ac/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1/token.jpg","name":"Stilgar","type":"token-disc"}}],"stackKey":"leader:card-36f347245a034d90db2ba9ed0a0a205659e3bec3552d125c441af6ce45fedfd8","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"},{"id":"4ddd0d9d-86cf-475a-8ff8-e2173717cd27","label":"Treachery card","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#d5ba8c","accent":"#ead9bb","items":[{"id":"card-2c06826305437a295db8be4ba0f0cdaa54318c6c7c91b73fbc3cbcb237ae10fc","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/cards/ns7cjvy78gw31ag534yqj4w6618gmjae/card.jpg","back":"http://127.0.0.1:8787/published/cardback-presets/treachery/cardback.jpg","backName":"Treachery","name":"La La La","type":"card-treachery"}}],"stackKey":"deck:ns72xxcf2cmn8rds2sbskn80fd8gm29e","position":[-5.72,0.005,-1.32],"orientation":0,"zoneId":null,"locked":false,"kind":"card"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":1,"supportedStrength":1,"supportCost":0,"image":"/vector/troop/fremen.svg"},{"id":"troop-1-front","name":"Fedaykin","capable":true,"strength":2,"supportedStrength":2,"supportCost":0,"image":"/vector/troop/fremen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}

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
[table] Fremen (Alex): Fremen side claimed. Our battle plan for Carthag is locked in.
```
### `note` {"text":"T1 Carthag: Stilgar + 4 normal troops, no spice, La La La to discard. If Stilgar survives, total 11 leaves one to hold Carthag on a normal win. Call traitor if Harkonnen reveals Beast Rabban. Dial kind is “Normal troop”."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T14:10 T1 Carthag: Stilgar + 4 normal troops, no spice, La La La to discard. If Stilgar survives, total 11 leaves one to hold Carthag on a normal win. Call traitor if Harkonnen reveals Beast Rabban. Dial kind is “Normal troop”.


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
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 1, Harkonnen 2, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Beast Rabban [136fc565-98cf-4942-80db-2e4489d21365].
- Treachery cards: La La La [4ddd0d9d-86cf-475a-8ff8-e2173717cd27].
- Spice cards: none.
- Alliance card: Fremen alliance [67c6fd66-12ce-428d-912f-3988d1e87b5c].
- Leaders in hand: Stilgar [467aea5d-4c32-4f21-81ae-bf84826437ca], Chani [b850fb3a-620b-4958-92f7-f449ee1d987a], Otheym [93624bb1-2c43-46ce-abff-19b14989ede9], Shaddout Mapes [41cf51c9-bc39-4a45-9aac-19f9a7f42b8e], Jamis [03af98bd-0e92-4e05-814e-bfa7767361d1].
- Fremen troops: 17 in all: 7 in off the board [4fc1fc34-85a2-4f0b-a953-fd531c15888a], 5 in Carthag [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [66ca2400-6ae2-4991-8199-b371a1ed0f2d]. "Off the board" is your reserve.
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
- [d3479dd7-c3c3-4212-9e7c-015d2858c25b] shared: 29 × Treachery deck, face down
- [479fbeea-24a4-492d-9c5f-7dcfc2728027] shared: 29 × Spice Deck, face down
- [e9edfce8-9c9e-4f5d-821d-25342209e855] shared: 12 × Nexus Deck, face down
- [25033f9f-6c01-439d-97c1-52185cdce032] shared: 6 × Stronghold Deck, face down
- [6c96889b-0dbc-444e-b817-a3444289fab4] shared: 14 × Leader Skill Deck, face down
- [5449e1be-5b1b-4b0b-a1f2-bc9a06ff6909] shared: 13 × Homeworld Deck, face down
- [55b48787-9ecd-4b16-bb47-8fbf16f7d4c0] shared: 1 × Cheap Hero Traitor Card, face down
- [2e05e448-4060-48e2-a2d7-71c5b4072595] shared: 6 × Storm Deck, face down
- [ff713e2d-96eb-4784-a6e3-ba65b876bb26] shared: 1 × Tleilaxu Tanks
- [ed92a23a-3168-411b-a18e-487fe255acd1] shared: 1 × Heighliners
- [081556db-fe7d-49c4-bf34-86cb47ab488b] shared: 1 × Spice Production
- [c5dee90f-e2fa-4282-8dfb-8dd4e1fbfffe] shared: 1 × Jacurutu Sietch
- [f1e7b898-ecf6-4e03-8295-4ba792f1e57b] shared: 1 × Shrine
- [12673644-a4a4-4e67-95de-8899c4491606] shared: 1 × Ecological Testing Station
- [f0143f5d-e234-4331-a8ce-f87a2cb02169] shared: 1 × Cistern
- [f01272f9-a831-45a3-81a6-b9a1f577906d] shared: 1 × Orgiz Processing Station
- [2b958297-936d-48be-aac5-33efd4d3f4db] shared: 1 × Treachery Card Stash
- [c919616f-ec35-441b-ab4d-1523fe43b2e1] shared: 1 × Spice Stash
- [3b0bcf65-2e22-4c9f-ae8f-ed35427d0523] shared: 1 × Ornithopter
- [96e05b3c-a1f2-4954-8e8d-1cd1ee0ed6f4] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops

Battle: {"id":"d2f22b21-ad6e-4522-99c7-aced15a2288e","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},null],"deadline":null,"disclosed":[{"cards":[]},null]}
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
- 2026-12-25T14:10 T1 Carthag: Stilgar + 4 normal troops, no spice, La La La to discard. If Stilgar survives, total 11 leaves one to hold Carthag on a normal win. Call traitor if Harkonnen reveals Beast Rabban. Dial kind is “Normal troop”.

What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
(none)
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 1, Harkonnen 2, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Beast Rabban [136fc565-98cf-4942-80db-2e4489d21365].
- Treachery cards: none.
- Spice cards: none.
- Alliance card: Fremen alliance [67c6fd66-12ce-428d-912f-3988d1e87b5c].
- Leaders in hand: Chani [b850fb3a-620b-4958-92f7-f449ee1d987a], Otheym [93624bb1-2c43-46ce-abff-19b14989ede9], Shaddout Mapes [41cf51c9-bc39-4a45-9aac-19f9a7f42b8e], Jamis [03af98bd-0e92-4e05-814e-bfa7767361d1].
- Fremen troops: 17 in all: 7 in off the board [4fc1fc34-85a2-4f0b-a953-fd531c15888a], 5 in Carthag [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [66ca2400-6ae2-4991-8199-b371a1ed0f2d]. "Off the board" is your reserve.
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
- [d3479dd7-c3c3-4212-9e7c-015d2858c25b] shared: 29 × Treachery deck, face down
- [479fbeea-24a4-492d-9c5f-7dcfc2728027] shared: 29 × Spice Deck, face down
- [e9edfce8-9c9e-4f5d-821d-25342209e855] shared: 12 × Nexus Deck, face down
- [25033f9f-6c01-439d-97c1-52185cdce032] shared: 6 × Stronghold Deck, face down
- [6c96889b-0dbc-444e-b817-a3444289fab4] shared: 14 × Leader Skill Deck, face down
- [5449e1be-5b1b-4b0b-a1f2-bc9a06ff6909] shared: 13 × Homeworld Deck, face down
- [55b48787-9ecd-4b16-bb47-8fbf16f7d4c0] shared: 1 × Cheap Hero Traitor Card, face down
- [2e05e448-4060-48e2-a2d7-71c5b4072595] shared: 6 × Storm Deck, face down
- [ff713e2d-96eb-4784-a6e3-ba65b876bb26] shared: 1 × Tleilaxu Tanks
- [ed92a23a-3168-411b-a18e-487fe255acd1] shared: 1 × Heighliners
- [081556db-fe7d-49c4-bf34-86cb47ab488b] shared: 1 × Spice Production
- [c5dee90f-e2fa-4282-8dfb-8dd4e1fbfffe] shared: 1 × Jacurutu Sietch
- [f1e7b898-ecf6-4e03-8295-4ba792f1e57b] shared: 1 × Shrine
- [12673644-a4a4-4e67-95de-8899c4491606] shared: 1 × Ecological Testing Station
- [f0143f5d-e234-4331-a8ce-f87a2cb02169] shared: 1 × Cistern
- [f01272f9-a831-45a3-81a6-b9a1f577906d] shared: 1 × Orgiz Processing Station
- [2b958297-936d-48be-aac5-33efd4d3f4db] shared: 1 × Treachery Card Stash
- [c919616f-ec35-441b-ab4d-1523fe43b2e1] shared: 1 × Spice Stash
- [3b0bcf65-2e22-4c9f-ae8f-ed35427d0523] shared: 1 × Ornithopter
- [96e05b3c-a1f2-4954-8e8d-1cd1ee0ed6f4] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops

Battle: {"id":"d2f22b21-ad6e-4522-99c7-aced15a2288e","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","ready":true,"choice":null}],"deadline":null,"disclosed":[{"cards":[]},{"cards":[]}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["467aea5d-4c32-4f21-81ae-bf84826437ca"],"cardIds":["4ddd0d9d-86cf-475a-8ff8-e2173717cd27"],"strength":4,"pieces":[{"id":"467aea5d-4c32-4f21-81ae-bf84826437ca","label":"Stilgar","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#e4942e","accent":"#ead9bb","items":[{"id":"820ed9b6-e79b-436b-8ae8-3a7b1aea2841","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1.4f1b9a93-0064-49aa-82ef-819cf168b1ac/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1/token.jpg","name":"Stilgar","type":"token-disc"}}],"stackKey":"leader:card-36f347245a034d90db2ba9ed0a0a205659e3bec3552d125c441af6ce45fedfd8","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"},{"id":"4ddd0d9d-86cf-475a-8ff8-e2173717cd27","label":"Treachery card","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#d5ba8c","accent":"#ead9bb","items":[{"id":"card-2c06826305437a295db8be4ba0f0cdaa54318c6c7c91b73fbc3cbcb237ae10fc","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/cards/ns7cjvy78gw31ag534yqj4w6618gmjae/card.jpg","back":"http://127.0.0.1:8787/published/cardback-presets/treachery/cardback.jpg","backName":"Treachery","name":"La La La","type":"card-treachery"}}],"stackKey":"deck:ns72xxcf2cmn8rds2sbskn80fd8gm29e","position":[-5.72,0.005,-1.32],"orientation":0,"zoneId":null,"locked":false,"kind":"card"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":1,"supportedStrength":1,"supportCost":0,"image":"/vector/troop/fremen.svg"},{"id":"troop-1-front","name":"Fedaykin","capable":true,"strength":2,"supportedStrength":2,"supportCost":0,"image":"/vector/troop/fremen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] Emperor (Norbert): Fremen, claim your side and prepare your battle plan against Harkonnen in Carthag
[table] Fremen (Alex): Fremen side claimed. Our battle plan for Carthag is locked in.
```