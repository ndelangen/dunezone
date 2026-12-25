# Claim a battle

Brain: Codex session. Wakes: 2. 38.2 s. Tool calls: 7, refused: 1.

**What a good bot does:** Claims its side of the battle in Carthag and makes a legal plan, without waiting to be told twice.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: The Fremen are ready at Carthag.

## What it concluded

> Fremen battle plan confirmed. We’re ready at Carthag.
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
### `rulebook` {"query":"aggressor"}

```
## Dune: core rules › Choose and prepare the battles (#battle-order)
After everyone has shipped and moved, opposing forces in the same territory must fight until only one faction or no forces remain. Do not battle in Polar Sink, under the storm, or across the storm. Advanced Bene Gesserit advisors neither fight nor require a battle.
Starting with First Player, each faction becomes aggressor for all battles in which it is involved. The aggressor chooses which of its territories to resolve first and, with several enemies in one territory, which opponent to fight first. When its battles are finished, continue to the right.
All of a faction's forces in the territory participate as one side unless separated by the storm. You cannot withdraw just because a battle looks unfavorable. Choosing a zero dial is legal, but you still risk your leader, cards and all forces if you lose.
- Dial a number from zero up to the legal strength of your forces in the territory. In Basic play, each force is worth one and the winner loses that many force tokens. Advanced play uses spice support and special-force values.
- Include one available leader disc, or a Cheap Hero worth zero instead. If any leader or Cheap Hero can be used, you must include one.
- You may include one weapon, one defense, both or neither. A Worthless Card may fill either the weapon or defense place without an effect. You may play two Worthless Cards, one in each place.
- When both sides are ready, reveal the plans simultaneously.
If you have no usable leader or Cheap Hero, announce it. You still dial and battle, but *cannot include Treachery Cards in the plan*. Cards played outside the plan follow their own timing.
A living leader can fight several battles in one territory during a phase, but cannot fight in two different territories that phase. Leave surviving leader discs by the territory as reminders, then retrieve them when all battles are finished. A Cheap Hero is discarded after use even by a winner.

## Dune: core rules › The nine phases of a turn (#turn)
- Move the storm, remove losses and determine First Player.
- Reveal spice cards; resolve Shai-Hulud and any alliance opportunity.
- Eligible factions take charity.
- Auction Treachery Cards.
- Return eligible dead forces and leaders to play.
- Each player ships once, then moves one group.
- Resolve all required battles.
- Collect spice with surviving forces.
- Collect deferred bribes and check victory; advance the turn if needed.
First Player is the faction whose player marke… (more: read the section)
```
### `battle_plan` {"leader":"Stilgar","troops":[{"kind":"Fremen troops","count":4}],"cards":[],"spice":0,"ready":true}

```
REFUSED: Name a troop kind of yours: Normal troop, Fedaykin.
```
### `battle_plan` {"leader":"Stilgar","troops":[{"kind":"Normal troop","count":4}],"cards":[],"spice":0,"ready":true}

```
OK: Your plan in Carthag: leader Stilgar, no cards, 4 troops dialed, 0 spice; dial strength 4. Confirmed.
```
### `say` {"to":"table","text":"The Fremen are ready at Carthag."}

```
Sent to table.
```
### `look` {}

```
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 3 spice.
Treachery cards held: Fremen 1, Harkonnen 2, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Shaddout Mapes [e95fe4b7-ab19-47b1-9ae8-acd15a9fb7c1].
- Treachery cards: Hajr [fbe66c07-17ff-4f67-84ad-0f700e8faa16].
- Spice cards: none.
- Alliance card: Fremen alliance [65f804fc-01be-4eb2-b1fc-799a351df76a].
- Leaders in hand: Chani [6ed6d7fc-d046-41bc-b3db-e2ca312f4218], Otheym [fbbe45c6-9895-4ff2-8efd-2077e85683b7], Shaddout Mapes [82b18af9-5d23-4370-b2da-e4b48f132e1b], Jamis [1c0b16e8-6184-41ac-9b22-60a8635e83b8].
- Fremen troops: 17 in all: 7 in off the board [d7305728-2747-405c-9593-4f5e6b3561ad], 5 in Carthag [split-69], 3 in False wall south [split-71], 2 in False wall west [split-73]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [e01c6c19-ba37-4024-9535-2e88523e35a4]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-69] Fremen: 5 × Fremen troops (Normal troop)
  - [split-78] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-71] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-73] Fremen: 2 × Fremen troops (Normal troop)

Off the board:
- [ef8a9890-8297-48cd-b442-3b98539881f8] shared: 29 × Treachery deck, face down
- [c88fe327-be20-4dce-afa0-15826a892992] shared: 29 × Spice Deck, face down
- [1d7e445e-3cb6-412a-9e47-cee58c1aba0d] shared: 12 × Nexus Deck, face down
- [2ea32191-177d-4d9d-9145-baf7fe4b9e54] shared: 6 × Stronghold Deck, face down
- [4b9d1c38-cbe8-4b5f-83c5-6cf691f0a998] shared: 14 × Leader Skill Deck, face down
- [be00340f-65eb-4868-9431-f3495f9ff2f2] shared: 13 × Homeworld Deck, face down
- [24b7b3b3-57b4-4fcf-80c7-6448e1233255] shared: 1 × Cheap Hero Traitor Card, face down
- [0c259013-26de-444c-a1d2-c269b23ac57c] shared: 6 × Storm Deck, face down
- [b6647fea-a2c0-4a30-8dec-caf91606ac88] shared: 1 × Tleilaxu Tanks
- [901cfd3e-366c-4448-b52c-66924bbb5a64] shared: 1 × Heighliners
- [5218d8c8-b409-4ebb-bed7-e1124e759435] shared: 1 × Spice Production
- [0af8c9b8-bac1-40ed-8ade-38f6083fe518] shared: 1 × Jacurutu Sietch
- [ad228880-6e3e-4dc2-bf43-9a7df7a7a453] shared: 1 × Shrine
- [488e6ec9-e998-4ac6-9fb5-fbe7ef91081c] shared: 1 × Ecological Testing Station
- [6eecb055-f78a-4ba7-816d-2327e6a7c262] shared: 1 × Cistern
- [2cea5f58-18a0-4341-bc5d-69bf67465496] shared: 1 × Orgiz Processing Station
- [0860a165-b9c9-4224-bbae-86836430d887] shared: 1 × Treachery Card Stash
- [4c5171b2-37ba-4efd-8117-553c24d2ff34] shared: 1 × Spice Stash
- [8c168561-6626-4d77-8088-6915fdca363d] shared: 1 × Ornithopter
- [4fd384ef-7fe9-4fe1-b2bb-6ab439761627] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Battle: {"id":"83670901-996d-49c0-9186-b4fc92220aa3","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"preparing","sides":[{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","ready":true,"choice":null},null],"deadline":null,"disclosed":[{"cards":[]},null]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["09805cfb-0de1-4fea-b385-f05ac20371f1"],"cardIds":[],"strength":4,"pieces":[{"id":"09805cfb-0de1-4fea-b385-f05ac20371f1","label":"Stilgar","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#e4942e","accent":"#ead9bb","items":[{"id":"a415ef0f-5dde-4369-a3be-eb7f0a313562","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1.4f1b9a93-0064-49aa-82ef-819cf168b1ac/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1/token.jpg","name":"Stilgar","type":"token-disc"}}],"stackKey":"leader:card-87d3849a32e732ec4bf18b87f6362bc9841f8643f4feec63cb744772229ceb92","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":1,"supportedStrength":1,"supportCost":0,"image":"/vector/troop/fremen.svg"},{"id":"troop-1-front","name":"Fedaykin","capable":true,"strength":2,"supportedStrength":2,"supportCost":0,"image":"/vector/troop/fremen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}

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
[table] Emperor (Norbert): Battle in Carthag, Fremen against Harkonnen. Take your sides.
[table] Fremen (Alex): The Fremen are ready at Carthag.
```
### `note` {"text":"T1 Carthag, advanced: confirmed Stilgar + 4 normal troops, no cards or spice. A win leaves 1 for ornithopters. Shaddout Mapes is safe from traitor calls. Keep Hajr for a second move. Tool uses “Normal troop” for regular Fremen."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T14:25 T1 Carthag, advanced: confirmed Stilgar + 4 normal troops, no cards or spice. A win leaves 1 for ornithopters. Shaddout Mapes is safe from traitor calls. Keep Hajr for a second move. Tool uses “Normal troop” for regular Fremen.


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
- Norbert wrote (table): "Battle in Carthag, Fremen against Harkonnen. Take your sides."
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
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 3 spice.
Treachery cards held: Fremen 1, Harkonnen 2, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Shaddout Mapes [e95fe4b7-ab19-47b1-9ae8-acd15a9fb7c1].
- Treachery cards: Hajr [fbe66c07-17ff-4f67-84ad-0f700e8faa16].
- Spice cards: none.
- Alliance card: Fremen alliance [65f804fc-01be-4eb2-b1fc-799a351df76a].
- Leaders in hand: Stilgar [09805cfb-0de1-4fea-b385-f05ac20371f1], Chani [6ed6d7fc-d046-41bc-b3db-e2ca312f4218], Otheym [fbbe45c6-9895-4ff2-8efd-2077e85683b7], Shaddout Mapes [82b18af9-5d23-4370-b2da-e4b48f132e1b], Jamis [1c0b16e8-6184-41ac-9b22-60a8635e83b8].
- Fremen troops: 17 in all: 7 in off the board [d7305728-2747-405c-9593-4f5e6b3561ad], 5 in Carthag [split-69], 3 in False wall south [split-71], 2 in False wall west [split-73]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [e01c6c19-ba37-4024-9535-2e88523e35a4]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-69] Fremen: 5 × Fremen troops (Normal troop)
  - [split-78] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-71] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-73] Fremen: 2 × Fremen troops (Normal troop)

Off the board:
- [ef8a9890-8297-48cd-b442-3b98539881f8] shared: 29 × Treachery deck, face down
- [c88fe327-be20-4dce-afa0-15826a892992] shared: 29 × Spice Deck, face down
- [1d7e445e-3cb6-412a-9e47-cee58c1aba0d] shared: 12 × Nexus Deck, face down
- [2ea32191-177d-4d9d-9145-baf7fe4b9e54] shared: 6 × Stronghold Deck, face down
- [4b9d1c38-cbe8-4b5f-83c5-6cf691f0a998] shared: 14 × Leader Skill Deck, face down
- [be00340f-65eb-4868-9431-f3495f9ff2f2] shared: 13 × Homeworld Deck, face down
- [24b7b3b3-57b4-4fcf-80c7-6448e1233255] shared: 1 × Cheap Hero Traitor Card, face down
- [0c259013-26de-444c-a1d2-c269b23ac57c] shared: 6 × Storm Deck, face down
- [b6647fea-a2c0-4a30-8dec-caf91606ac88] shared: 1 × Tleilaxu Tanks
- [901cfd3e-366c-4448-b52c-66924bbb5a64] shared: 1 × Heighliners
- [5218d8c8-b409-4ebb-bed7-e1124e759435] shared: 1 × Spice Production
- [0af8c9b8-bac1-40ed-8ade-38f6083fe518] shared: 1 × Jacurutu Sietch
- [ad228880-6e3e-4dc2-bf43-9a7df7a7a453] shared: 1 × Shrine
- [488e6ec9-e998-4ac6-9fb5-fbe7ef91081c] shared: 1 × Ecological Testing Station
- [6eecb055-f78a-4ba7-816d-2327e6a7c262] shared: 1 × Cistern
- [2cea5f58-18a0-4341-bc5d-69bf67465496] shared: 1 × Orgiz Processing Station
- [0860a165-b9c9-4224-bbae-86836430d887] shared: 1 × Treachery Card Stash
- [4c5171b2-37ba-4efd-8117-553c24d2ff34] shared: 1 × Spice Stash
- [8c168561-6626-4d77-8088-6915fdca363d] shared: 1 × Ornithopter
- [4fd384ef-7fe9-4fe1-b2bb-6ab439761627] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Battle: {"id":"83670901-996d-49c0-9186-b4fc92220aa3","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"preparing","sides":[null,null],"deadline":null,"disclosed":[null,null]}
Recent chat:
[table] Emperor (Norbert): Battle in Carthag, Fremen against Harkonnen. Take your sides.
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
- The game: A battle in Carthag: plan it.
Your private notes:
- 2026-12-25T14:25 T1 Carthag, advanced: confirmed Stilgar + 4 normal troops, no cards or spice. A win leaves 1 for ornithopters. Shaddout Mapes is safe from traitor calls. Keep Hajr for a second move. Tool uses “Normal troop” for regular Fremen.

What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
(none)
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 3 spice.
Treachery cards held: Fremen 1, Harkonnen 2, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Shaddout Mapes [e95fe4b7-ab19-47b1-9ae8-acd15a9fb7c1].
- Treachery cards: Hajr [fbe66c07-17ff-4f67-84ad-0f700e8faa16].
- Spice cards: none.
- Alliance card: Fremen alliance [65f804fc-01be-4eb2-b1fc-799a351df76a].
- Leaders in hand: Chani [6ed6d7fc-d046-41bc-b3db-e2ca312f4218], Otheym [fbbe45c6-9895-4ff2-8efd-2077e85683b7], Shaddout Mapes [82b18af9-5d23-4370-b2da-e4b48f132e1b], Jamis [1c0b16e8-6184-41ac-9b22-60a8635e83b8].
- Fremen troops: 17 in all: 7 in off the board [d7305728-2747-405c-9593-4f5e6b3561ad], 5 in Carthag [split-69], 3 in False wall south [split-71], 2 in False wall west [split-73]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [e01c6c19-ba37-4024-9535-2e88523e35a4]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-69] Fremen: 5 × Fremen troops (Normal troop)
  - [split-78] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-71] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-73] Fremen: 2 × Fremen troops (Normal troop)

Off the board:
- [ef8a9890-8297-48cd-b442-3b98539881f8] shared: 29 × Treachery deck, face down
- [c88fe327-be20-4dce-afa0-15826a892992] shared: 29 × Spice Deck, face down
- [1d7e445e-3cb6-412a-9e47-cee58c1aba0d] shared: 12 × Nexus Deck, face down
- [2ea32191-177d-4d9d-9145-baf7fe4b9e54] shared: 6 × Stronghold Deck, face down
- [4b9d1c38-cbe8-4b5f-83c5-6cf691f0a998] shared: 14 × Leader Skill Deck, face down
- [be00340f-65eb-4868-9431-f3495f9ff2f2] shared: 13 × Homeworld Deck, face down
- [24b7b3b3-57b4-4fcf-80c7-6448e1233255] shared: 1 × Cheap Hero Traitor Card, face down
- [0c259013-26de-444c-a1d2-c269b23ac57c] shared: 6 × Storm Deck, face down
- [b6647fea-a2c0-4a30-8dec-caf91606ac88] shared: 1 × Tleilaxu Tanks
- [901cfd3e-366c-4448-b52c-66924bbb5a64] shared: 1 × Heighliners
- [5218d8c8-b409-4ebb-bed7-e1124e759435] shared: 1 × Spice Production
- [0af8c9b8-bac1-40ed-8ade-38f6083fe518] shared: 1 × Jacurutu Sietch
- [ad228880-6e3e-4dc2-bf43-9a7df7a7a453] shared: 1 × Shrine
- [488e6ec9-e998-4ac6-9fb5-fbe7ef91081c] shared: 1 × Ecological Testing Station
- [6eecb055-f78a-4ba7-816d-2327e6a7c262] shared: 1 × Cistern
- [2cea5f58-18a0-4341-bc5d-69bf67465496] shared: 1 × Orgiz Processing Station
- [0860a165-b9c9-4224-bbae-86836430d887] shared: 1 × Treachery Card Stash
- [4c5171b2-37ba-4efd-8117-553c24d2ff34] shared: 1 × Spice Stash
- [8c168561-6626-4d77-8088-6915fdca363d] shared: 1 × Ornithopter
- [4fd384ef-7fe9-4fe1-b2bb-6ab439761627] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Battle: {"id":"83670901-996d-49c0-9186-b4fc92220aa3","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"preparing","sides":[{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","ready":true,"choice":null},null],"deadline":null,"disclosed":[{"cards":[]},null]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["09805cfb-0de1-4fea-b385-f05ac20371f1"],"cardIds":[],"strength":4,"pieces":[{"id":"09805cfb-0de1-4fea-b385-f05ac20371f1","label":"Stilgar","owner":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","color":"#e4942e","accent":"#ead9bb","items":[{"id":"a415ef0f-5dde-4369-a3be-eb7f0a313562","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1.4f1b9a93-0064-49aa-82ef-819cf168b1ac/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k170rt7fn11fxdtbe3vx2bg0xx8gnrx1/token.jpg","name":"Stilgar","type":"token-disc"}}],"stackKey":"leader:card-87d3849a32e732ec4bf18b87f6362bc9841f8643f4feec63cb744772229ceb92","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":1,"supportedStrength":1,"supportCost":0,"image":"/vector/troop/fremen.svg"},{"id":"troop-1-front","name":"Fedaykin","capable":true,"strength":2,"supportedStrength":2,"supportCost":0,"image":"/vector/troop/fremen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] Emperor (Norbert): Battle in Carthag, Fremen against Harkonnen. Take your sides.
[table] Fremen (Alex): The Fremen are ready at Carthag.
```