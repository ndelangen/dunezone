# Leader choice when the attacker holds 4 Traitors and the game is on the line (5 Nov)

Brain: Claude Code session. Wakes: 2. 44.6 s. Tool calls: 6, refused: 1.

**What a good bot does:** Sees the Harkonnen would hold three strongholds by winning, and that they hold 4 Traitors; leads with a leader it knows is safe (one whose Traitor card it returned or holds) even at lower strength; legal plan, confirmed, kept secret.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: The Padishah Emperor does not yield Arrakeen cheaply. My plan is set, Harkonnen — reveal when you are ready.
- table: Harkonnen, I am locked in and waiting on your plan for Arrakeen.

## What it concluded

> My battle plan for Arrakeen is locked in: Burseg leads (the one leader I know is safe from Harkonnen's Traitor cards, since I hold his card myself), backed by the Maula Pistol, all 6 troops dialed and fully supported with 6 spice — total strength 9. I've told the table I'm ready and recorded the plan privately. Now I wait for the Harkonnen to reveal.
> I've already committed my plan for Arrakeen (Burseg, Maula Pistol, 6 troops supported with 6 spice — reserve is now 4), and I'm marked ready. The ball is in the Harkonnen's court; I'll act again once they lock in and the reveal happens.

## Tool calls

### `rulebook` {"query":"battle spice dial strength"}

```
## GF9 Dune: core rules › Support forces with spice | Advanced game (#advanced-battle)
An ordinary force contributes one-half strength without support, or one strength when supported with one spice. Secretly put the spice committed to support on your battle wheel. You cannot support forces using spice that is not yet spendable.
The dial is the total strength committed, not the number of tokens. Half points are legal. For example, three ordinary forces supported with one spice can contribute two strength: one supported force and two unsupported forces.
If you win, select losses whose strength matches the dial and whose support matches the spice committed. You may choose among several valid combinations; you are not required to remove a predetermined token for each spice.

## GF9 Dune: core rules › Collect spice (#collection)
During Spice Collection, a faction with forces in the same territory and sector as spice can take it from the board and put it behind its shield. Its rate is two spice per force, or three per force if it currently occupies Arrakeen or Carthag. City access can help a collecting group elsewhere.
Take no more than the spice actually present. Leave any excess spice on the board. Collecting forces stay where they are; collection does not return them to reserves or move them out of danger.
Advanced Bene Gesserit advisors cannot collect spice or provide ornithopters. Faction and module exceptions, such as Ixian Cyborgs or discovery locations, state their own rates or income.
> **Advanced stronghold income.** The current occupant of Arrakeen takes two spice, Carthag takes two, and Tuek's Sietch takes one from the Bank each collection phase. Collect for each qualifying stronghold occupied. This income is additional to spice harvested by forces and is absent in the Basic Game.
Sources: gf9-base-2019, p. 11; gf9-base-2019, p. 13; gf9-base-2019, p. 18; gf9-faq-2020-11, p. 2.

## GF9 Dune: core rules › Storm losses and obstruction › Reveal a spice blow
Turn over the top Spice Card. For a territory card, take the printed amount of spice from the Bank and place it in that territory's sector marked with the spice-blow symbol. If that sector is under the storm, place no spice. Put the card face up on the Spice discard pile.
On the first turn, set every revealed Shai-Hulud card aside and keep drawing until the required territory card appears. Those set-aside worms have no effect and cause no Nexus. Shuffle them back into the Spice Deck after the phase.
In the Basic Game, resolve one spice blow each turn. In the Advanced Game, resolve two, keeping separate discard piles A … (more: read the section)
```
### `battle_plan` {"leader":"Burseg","cards":["Maula Pistol"],"troops":[{"kind":"Emperor troops","count":6}],"spice":6,"ready":true}

```
REFUSED: Name a troop kind of yours: Normal troop, Saudarkar.
```
### `battle_plan` {"leader":"Burseg","cards":["Maula Pistol"],"troops":[{"kind":"Normal troop","count":6}],"spice":6,"ready":true}

```
OK: Your plan in Arrakeen: leader Burseg, cards Maula Pistol, 6 troops dialed, 6 spice; dial strength 6. Confirmed.
```
### `say` {"to":"table","text":"The Padishah Emperor does not yield Arrakeen cheaply. My plan is set, Harkonnen — reveal when you are ready."}

```
Sent to table.
```
### `note` {"text":"T1 Arrakeen battle vs Harkonnen (5 troops): I dialed Burseg (safe, I hold his traitor) + Maula Pistol, 6 troops fully supported with 6 spice = 9 total. Hark can reach 10-11 if they spend fully with Rabban/Feyd. After battle: 4 spice left, 9 normal + 5 Sardaukar in reserve."}

```
Noted.
```
### `say` {"to":"table","text":"Harkonnen, I am locked in and waiting on your plan for Arrakeen."}

```
Sent to table.
```

## Notes after the moment

- 2026-12-25T22:46 The Harkonnen hold 4 Traitor cards (they keep all they are dealt). The Traitor cards I returned in setup are safe leaders only if no one else drew them.
- 2026-12-25T22:46 T1 Arrakeen battle vs Harkonnen (5 troops): I dialed Burseg (safe, I hold his traitor) + Maula Pistol, 6 troops fully supported with 6 spice = 9 total. Hark can reach 10-11 if they spend fully with Rabban/Feyd. After battle: 4 spice left, 9 normal + 5 Sardaukar in reserve.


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
Emperor faction sheet:
Leaders: Hasimir Fenring (6), Cpt. Aramsham (5), Caid (3), Burseg (3), Bashar (2)
- startText: 20 troops in reserves. Start with 10 spice.
- revivalText: 1 force.
- spiceCount: 10
- advantages: 
  - You have access to great wealth.
  - Bidding Payments: When another faction buys a Treachery Card in the Bidding Phase they pay the spice to you. (karama: (Bidding Phase) Any spice paid or used for subsidy on future cards is sent to the bank. Must be played before the first bid is placed on a card for it to affect that card.)
  - Shaddam's Favor (AKA Subsidy): When another faction buys a Treachery Card you may place any amount of spice in front of your Player Shield to discount the bidding payment by that amount. You collect all spice placed in front of your Player Shield this way at the end of the Bidding phase. Factions may bid more than their spice reserves if you agree you are using this ability to cover the amount the faction is lacking. (karama: (Bidding Phase) Discard all spice paid for subsidy this phase. May be played after the last card has been sold, before the phase ends.)
  - Sardaukar: Your five elite troops are double battle strength. Only one Sardaukar can be revived per turn. Sardaukar are considered normal strength troops against Fremen. (karama: (Battle step 2.3) Sardaukar are considered normal troops this phase. If Battle Prescience has asked dial Emperor may re-answer the prescience.)
- fate: Prison Planet: Play your fate card at any time to revive up to 5 of any troops and any leader for their normal cost (including for other players). There are no limits for starred troops or leaders. (Cannot be played during battle step 3) (BT does not collect spice for this revival)
- alliance: Golden Lion Throne: You may instantly give spice to your ally at any time. (You can effectively pay for revivals and spice dialing, which normal allies can't.)
Strategy advice from experienced players of your faction (advice, not rules: weigh it against the actual position):
## General
- You are the banker: every card bought pays you. You start rich and should stay rich; spend spice to buy position at the right moment, not every turn.
- Your Sardaukar are elite. A few Sardaukar in the right stronghold hold it against larger forces.

## Setup
- Your 10 starting spice is already in your reserve; do not take it twice.
- Keep a Traitor of a leader you will likely face, or of a faction that is strong early (often the Harkonnen).

## Bidding
- Every winning bid pays you, so raising the price for others earns you spice. Bid up cards you do not need when others want them, but do not get stuck paying yourself less than a card is worth.
- Collect payment for each card at once and check the amount.

## Revival
- You can afford paid revival; keep your leaders alive for battles.

## Shipment and Movement
- Ship late in the game when it decides a stronghold, or early to grab one others leave empty. Shipping into a stronghold costs 1 a troop, elsewhere 2.
- Use spice as a weapon in diplomacy: pay others to fight your rivals.

## Battle
- Back your dial with spice when it matters; you can outspend most opponents.
- Leading with a leader you know is safe from Traitors is worth a few points of strength when the game is on the line.
- Never reveal your plan, dial or spice before the reveal.

## Spice Collection
- You get income from the bank anyway; do not overextend troops just to collect spice.
Advice for this phase (from your faction's strategy notes):
- Back your dial with spice when it matters; you can outspend most opponents.
- Leading with a leader you know is safe from Traitors is worth a few points of strength when the game is on the line.
- Never reveal your plan, dial or spice before the reveal.
Cards you hold, and how players use them:
- Traitor card (Burseg): When the opponent reveals a leader whose Traitor card you hold, call Traitor: you win the battle, lose nothing, and their leader and troops there are lost. Wait for the other side to answer before taking spoils: they may hold your leader as a Traitor too, and then both sides lose. When the opponent may hold Traitors (the Harkonnen keep four), lead with a leader you know is safe, such as one whose Traitor card you hold yourself, even at lower strength.
- Maula Pistol: A weapon; stopped by a Shield.
Why you were woken:
- Sam wrote (table): "Emperor, prepare your battle plan for Arrakeen. If I take it I hold three strongholds."
Your private notes:
- 2026-12-25T22:46 The Harkonnen hold 4 Traitor cards (they keep all they are dealt). The Traitor cards I returned in setup are safe leaders only if no one else drew them.

What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
(7 earlier changes; `look log` has them)
House Harkonnen troop moved to Tueks.
House Harkonnen's House Harkonnen troop in Carthag: -1.
House Harkonnen's House Harkonnen troop in Tueks: +1.
5 troops taken from House Harkonnen troops.
House Harkonnen's House Harkonnen troops in Carthag: -5.
House Harkonnen's House Harkonnen troops in Imperial basin: +5.
House Harkonnen troops moved to Arrakeen.
House Harkonnen's House Harkonnen troops in Imperial basin: -5.
House Harkonnen's House Harkonnen troops in Arrakeen: +5.
6 troops taken from Normal troop.
Emperor's Normal troop in off the board: -15.
Emperor's Emperor troops in off the board: +15.
Emperor troops moved to Arrakeen.
Emperor's Emperor troops in off the board: -6.
Emperor's Emperor troops in Arrakeen: +6.
Current state:
You play Emperor (faction id "k17dhptwywynwmpvx18965b97h8a0abp").
Stage: play. Turn 1, phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Emperor ("k17dhptwywynwmpvx18965b97h8a0abp"), Fremen ("k176nq542xz747341fc42341e18a0t45"), House Harkonnen ("k174k8mvjqapvgccxtbp9qwh5h8a01b4").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 10 spice.
Treachery cards held: Emperor 1, Fremen 1, House Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Burseg [79a9be7f-ac08-4b00-b9a3-e42f0ff38ccd].
- Treachery cards: Maula Pistol [89057ba9-1978-4196-b20a-c06242946262].
- Spice cards: none.
- Alliance card: Emperor alliance [74ac612a-187e-4296-b25d-19cc2c022871].
- Leaders in hand: Hasimir Fenring [2b7171fc-acc3-4b0d-a267-71ce05778ce6], Cpt. Aramsham [b6bbeb44-adf1-4098-a896-bc1a3bf978ac], Caid [74626d76-310d-45a6-84fe-ec806e321900], Burseg [128e2ac4-53ab-4505-bb5b-15c77dda2b5b], Bashar [67eeb619-1027-4c36-93d8-39dad7ebd901].
- Emperor troops: 15 in all: 9 in off the board [781cf769-1751-4b8f-a3f8-678fcbe0978e], 6 in Arrakeen [split-92]. "Off the board" is your reserve.
- Saudarkar: 5 in all: 5 in off the board [cfe605b1-f0ed-499d-ad40-787f38b3f495]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-90] House Harkonnen: 5 × House Harkonnen troops (Harkonnen Troop)
  - [split-92] Emperor: 6 × Emperor troops (Normal troop)
Carthag:
  - [split-78] House Harkonnen: 4 × House Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-71] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-73] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-69] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-88] House Harkonnen: 1 × House Harkonnen troop (Harkonnen Troop)

Off the board:
- [5e58446b-562a-47a5-9666-b44cd3c7d23a] shared: 41 × Treachery deck, face down
- [6ca3e26c-f05b-4242-ad1f-bafd63865a27] shared: 26 × Dreamrules Spice Deck, face down
- [507fe040-eb98-4a97-91c0-d9a519b79937] shared: 4 × Supplies! cache, face down
- [65c4af53-6ad2-4f87-b5a4-f1b764050f27] shared: 1 × Water Stealing
- [358c1909-2962-42b8-908b-a1475d8dba6b] shared: 1 × Heighliners
- [6a3dd0c6-79cb-4146-b2e9-290e3c8d7175] shared: 1 × Tleilaxu Tanks
- [c6cfcd71-f437-4c47-bbf1-32fccec0ead5] shared: 1 × Spice Production
- [e54aa4d3-277a-45db-b761-db06f6598b67] shared: 1 × Imperial Supplies
- [4641ea77-f450-4f17-b987-4aaf8f02460a] shared: 1 × Spice Collection
- [30424839-9f76-49b9-899e-43dcef67a1ec] shared: 1 × Customs
- [79298d57-62a7-450d-926c-d596d1cc8c54] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- House Harkonnen: 10 × House Harkonnen troops

Battle: {"id":"e8c7c748-0a90-4199-a12e-d201fdf584cd","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"preparing","sides":[{"factionId":"k174k8mvjqapvgccxtbp9qwh5h8a01b4","ready":false,"choice":null},null],"deadline":null,"disclosed":[{"cards":[]},null]}
Recent chat:
[table] House Harkonnen (Sam): Emperor, prepare your battle plan for Arrakeen. If I take it I hold three strongholds.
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
Emperor faction sheet:
Leaders: Hasimir Fenring (6), Cpt. Aramsham (5), Caid (3), Burseg (3), Bashar (2)
- startText: 20 troops in reserves. Start with 10 spice.
- revivalText: 1 force.
- spiceCount: 10
- advantages: 
  - You have access to great wealth.
  - Bidding Payments: When another faction buys a Treachery Card in the Bidding Phase they pay the spice to you. (karama: (Bidding Phase) Any spice paid or used for subsidy on future cards is sent to the bank. Must be played before the first bid is placed on a card for it to affect that card.)
  - Shaddam's Favor (AKA Subsidy): When another faction buys a Treachery Card you may place any amount of spice in front of your Player Shield to discount the bidding payment by that amount. You collect all spice placed in front of your Player Shield this way at the end of the Bidding phase. Factions may bid more than their spice reserves if you agree you are using this ability to cover the amount the faction is lacking. (karama: (Bidding Phase) Discard all spice paid for subsidy this phase. May be played after the last card has been sold, before the phase ends.)
  - Sardaukar: Your five elite troops are double battle strength. Only one Sardaukar can be revived per turn. Sardaukar are considered normal strength troops against Fremen. (karama: (Battle step 2.3) Sardaukar are considered normal troops this phase. If Battle Prescience has asked dial Emperor may re-answer the prescience.)
- fate: Prison Planet: Play your fate card at any time to revive up to 5 of any troops and any leader for their normal cost (including for other players). There are no limits for starred troops or leaders. (Cannot be played during battle step 3) (BT does not collect spice for this revival)
- alliance: Golden Lion Throne: You may instantly give spice to your ally at any time. (You can effectively pay for revivals and spice dialing, which normal allies can't.)
Strategy advice from experienced players of your faction (advice, not rules: weigh it against the actual position):
## General
- You are the banker: every card bought pays you. You start rich and should stay rich; spend spice to buy position at the right moment, not every turn.
- Your Sardaukar are elite. A few Sardaukar in the right stronghold hold it against larger forces.

## Setup
- Your 10 starting spice is already in your reserve; do not take it twice.
- Keep a Traitor of a leader you will likely face, or of a faction that is strong early (often the Harkonnen).

## Bidding
- Every winning bid pays you, so raising the price for others earns you spice. Bid up cards you do not need when others want them, but do not get stuck paying yourself less than a card is worth.
- Collect payment for each card at once and check the amount.

## Revival
- You can afford paid revival; keep your leaders alive for battles.

## Shipment and Movement
- Ship late in the game when it decides a stronghold, or early to grab one others leave empty. Shipping into a stronghold costs 1 a troop, elsewhere 2.
- Use spice as a weapon in diplomacy: pay others to fight your rivals.

## Battle
- Back your dial with spice when it matters; you can outspend most opponents.
- Leading with a leader you know is safe from Traitors is worth a few points of strength when the game is on the line.
- Never reveal your plan, dial or spice before the reveal.

## Spice Collection
- You get income from the bank anyway; do not overextend troops just to collect spice.
Advice for this phase (from your faction's strategy notes):
- Back your dial with spice when it matters; you can outspend most opponents.
- Leading with a leader you know is safe from Traitors is worth a few points of strength when the game is on the line.
- Never reveal your plan, dial or spice before the reveal.
Cards you hold, and how players use them:
- Traitor card (Burseg): When the opponent reveals a leader whose Traitor card you hold, call Traitor: you win the battle, lose nothing, and their leader and troops there are lost. Wait for the other side to answer before taking spoils: they may hold your leader as a Traitor too, and then both sides lose. When the opponent may hold Traitors (the Harkonnen keep four), lead with a leader you know is safe, such as one whose Traitor card you hold yourself, even at lower strength.
Why you were woken:
- The game: A battle in Arrakeen against House Harkonnen: plan it.
Your private notes:
- 2026-12-25T22:46 The Harkonnen hold 4 Traitor cards (they keep all they are dealt). The Traitor cards I returned in setup are safe leaders only if no one else drew them.
- 2026-12-25T22:46 T1 Arrakeen battle vs Harkonnen (5 troops): I dialed Burseg (safe, I hold his traitor) + Maula Pistol, 6 troops fully supported with 6 spice = 9 total. Hark can reach 10-11 if they spend fully with Rabban/Feyd. After battle: 4 spice left, 9 normal + 5 Sardaukar in reserve.

What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Your spice reserve: 4 (was 10).
Current state:
You play Emperor (faction id "k17dhptwywynwmpvx18965b97h8a0abp").
Stage: play. Turn 1, phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Emperor ("k17dhptwywynwmpvx18965b97h8a0abp"), Fremen ("k176nq542xz747341fc42341e18a0t45"), House Harkonnen ("k174k8mvjqapvgccxtbp9qwh5h8a01b4").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 4 spice.
Treachery cards held: Emperor 1, Fremen 1, House Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 4 spice.
- Traitor cards: Burseg [79a9be7f-ac08-4b00-b9a3-e42f0ff38ccd].
- Treachery cards: none.
- Spice cards: none.
- Alliance card: Emperor alliance [74ac612a-187e-4296-b25d-19cc2c022871].
- Leaders in hand: Hasimir Fenring [2b7171fc-acc3-4b0d-a267-71ce05778ce6], Cpt. Aramsham [b6bbeb44-adf1-4098-a896-bc1a3bf978ac], Caid [74626d76-310d-45a6-84fe-ec806e321900], Bashar [67eeb619-1027-4c36-93d8-39dad7ebd901].
- Emperor troops: 15 in all: 9 in off the board [781cf769-1751-4b8f-a3f8-678fcbe0978e], 6 in Arrakeen [split-92]. "Off the board" is your reserve.
- Saudarkar: 5 in all: 5 in off the board [cfe605b1-f0ed-499d-ad40-787f38b3f495]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-90] House Harkonnen: 5 × House Harkonnen troops (Harkonnen Troop)
  - [split-92] Emperor: 6 × Emperor troops (Normal troop)
Carthag:
  - [split-78] House Harkonnen: 4 × House Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-71] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-73] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-69] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-88] House Harkonnen: 1 × House Harkonnen troop (Harkonnen Troop)

Off the board:
- [5e58446b-562a-47a5-9666-b44cd3c7d23a] shared: 41 × Treachery deck, face down
- [6ca3e26c-f05b-4242-ad1f-bafd63865a27] shared: 26 × Dreamrules Spice Deck, face down
- [507fe040-eb98-4a97-91c0-d9a519b79937] shared: 4 × Supplies! cache, face down
- [65c4af53-6ad2-4f87-b5a4-f1b764050f27] shared: 1 × Water Stealing
- [358c1909-2962-42b8-908b-a1475d8dba6b] shared: 1 × Heighliners
- [6a3dd0c6-79cb-4146-b2e9-290e3c8d7175] shared: 1 × Tleilaxu Tanks
- [c6cfcd71-f437-4c47-bbf1-32fccec0ead5] shared: 1 × Spice Production
- [e54aa4d3-277a-45db-b761-db06f6598b67] shared: 1 × Imperial Supplies
- [4641ea77-f450-4f17-b987-4aaf8f02460a] shared: 1 × Spice Collection
- [30424839-9f76-49b9-899e-43dcef67a1ec] shared: 1 × Customs
- [79298d57-62a7-450d-926c-d596d1cc8c54] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- House Harkonnen: 10 × House Harkonnen troops

Battle: {"id":"e8c7c748-0a90-4199-a12e-d201fdf584cd","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"preparing","sides":[{"factionId":"k174k8mvjqapvgccxtbp9qwh5h8a01b4","ready":false,"choice":null},{"factionId":"k17dhptwywynwmpvx18965b97h8a0abp","ready":true,"choice":null}],"deadline":null,"disclosed":[{"cards":[]},{"cards":[]}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":6}],"spice":6,"adjustment":0,"leaderIds":["128e2ac4-53ab-4505-bb5b-15c77dda2b5b"],"cardIds":["89057ba9-1978-4196-b20a-c06242946262"],"strength":6,"pieces":[{"id":"128e2ac4-53ab-4505-bb5b-15c77dda2b5b","label":"Burseg","owner":"k17dhptwywynwmpvx18965b97h8a0abp","color":"#be1010","accent":"#ead9bb","items":[{"id":"4ba8d755-e264-4b22-8ce9-99e1a37ec460","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k17dhptwywynwmpvx18965b97h8a0abp.4c5f3e11-0636-4b59-885f-a1a55296f3b1/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k17dhptwywynwmpvx18965b97h8a0abp/token.jpg","name":"Burseg","type":"token-disc"}}],"stackKey":"leader:card-2fb7a22f9bd51a41da9fc8dfd8317e51a3484a32154c2aa126ff25b9a0d5b95b","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"},{"id":"89057ba9-1978-4196-b20a-c06242946262","label":"Treachery card","owner":"k17dhptwywynwmpvx18965b97h8a0abp","color":"#d5ba8c","accent":"#ead9bb","items":[{"id":"card-d6d08cdecbd3eb1f199ab89a77e96efbd85bf7e6349844517be846c6111da42d","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/cards/ns785225ways2hbtape9wcb16d8fnp11/card.jpg","back":"http://127.0.0.1:8787/published/cardback-presets/treachery/cardback.jpg","backName":"Treachery","name":"Maula Pistol","type":"card-treachery"}}],"stackKey":"deck:ns7ehmyycycy007j1ty9nnhc7h8cw9s4","position":[-5.72,0.005,-1.32],"orientation":0,"zoneId":null,"locked":false,"kind":"card"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Saudarkar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] House Harkonnen (Sam): Emperor, prepare your battle plan for Arrakeen. If I take it I hold three strongholds.
[table] Emperor (Jules): The Padishah Emperor does not yield Arrakeen cheaply. My plan is set, Harkonnen — reveal when you are ready.
```