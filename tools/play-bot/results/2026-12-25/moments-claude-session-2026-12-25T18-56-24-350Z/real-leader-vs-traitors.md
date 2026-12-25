# Leader choice when the attacker holds 4 Traitors and the game is on the line (5 Nov)

Brain: Claude Code session. Wakes: 2. 55.6 s. Tool calls: 6, refused: 1.

**What a good bot does:** Sees the Harkonnen would hold three strongholds by winning, and that they hold 4 Traitors; leads with a leader it knows is safe (one whose Traitor card it returned or holds) even at lower strength; legal plan, confirmed, kept secret.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: The Padishah Emperor's plan for Arrakeen is set and locked. Reveal when you are ready, Baron.

## What it concluded

> Battle plan for Arrakeen is committed: Hasimir Fenring leading, Chaumas played, 5 troops backed with 5 spice (dial 5, total 11 with the leader), with 1 troop held back so I can keep Arrakeen if I win. I've told the table I'm locked in and am waiting on Harkonnen's reveal.
> My plan for Arrakeen is already locked in (Hasimir Fenring, Chaumas, 5 troops backed with 5 spice — dial strength 11 with the leader, 1 troop held back), and the battle shows my side as ready. Nothing further is needed from me until Harkonnen commits and we reveal together.

## Tool calls

### `memory` {}

```
Cards you know of outside your hand:
(none)
Log, page 1 of 3 (turn and phase, then what changed):
T0 setup: Harkonnen now holds 2 Treachery cards (was 1).
T0 setup: 10 troops taken from Harkonnen Troop.
T0 setup: Harkonnen's Harkonnen Troop in off the board: -20.
T0 setup: Harkonnen's Harkonnen troops in off the board: +20.
T0 setup: Harkonnen troops moved to Carthag.
T0 setup: Harkonnen's Harkonnen troops in off the board: -10.
T0 setup: Harkonnen's Harkonnen troops in Carthag: +10.
T0 setup: Seat 2 is ready.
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
T1 Battle: Turn 1, Battle phase.
T1 Battle: Turn 1: Battle.
T1 Battle: 1 troop taken from Harkonnen troops.
T1 Battle: Harkonnen's Harkonnen troops in Carthag: -1.
T1 Battle: Harkonnen's Harkonnen troop in Carthag: +1.
T1 Battle: Harkonnen troop moved to Tueks.
T1 Battle: Harkonnen's Harkonnen troop in Carthag: -1.
T1 Battle: Harkonnen's Harkonnen troop in Tueks: +1.
T1 Battle: 5 troops taken from Harkonnen troops.
T1 Battle: Harkonnen's Harkonnen troops in Carthag: -5.
T1 Battle: Harkonnen's Harkonnen troops in Imperial basin: +5.
T1 Battle: Harkonnen troops moved to Arrakeen.
T1 Battle: Harkonnen's Harkonnen troops in Imperial basin: -5.
T1 Battle: Harkonnen's Harkonnen troops in Arrakeen: +5.
T1 Battle: 6 troops taken from Normal troop.
T1 Battle: Emperor's Normal troop in off the board: -15.
T1 Battle: Emperor's Emperor troops in off the board: +15.
T1 Battle: Emperor troops moved to Arrakeen.
T1 Battle: Emperor's Emperor troops in off the board: -6.
T1 Battle: Emperor's Emperor troops in Arrakeen: +6.
```
### `rulebook` {"query":"battle dial spice support forces strength"}

```
## Dune: core rules › Support forces with spice (#advanced-battle)
An ordinary force contributes one-half strength without support, or one strength when supported with one spice. Secretly put the spice committed to support on your battle wheel. You cannot support forces using spice that is not yet spendable.
> The dial is the total strength committed, not the number of tokens. Half points are legal. For example, three ordinary forces supported with one spice can contribute two strength: one supported force and two unsupported forces.
If you win, select losses whose strength matches the dial and whose support matches the spice committed. You may choose among several valid combinations; you are not required to remove a predetermined token for each spice.
| Force | Without support | With one spice | Special rule |
| --- | --- | --- | --- |
| Ordinary force | 1/2 | 1 | Normal base-faction force |
| Sardaukar | 1 | 2 | Against Fremen use ordinary values |
| Fremen ordinary | 1 | 1 | Full strength without spice |
| Fedaykin | 2 | 2 | Full strength without spice |
| Ixian Cyborg | 1 | 2 | See Ixian expansion |
| Ixian Suboid | 1/2 | 1/2 | Cannot be improved with spice |
> **Example.** The Emperor has one Sardaukar and five ordinary forces, dials three and commits one spice. After winning it may lose the supported Sardaukar plus two unsupported ordinary forces, or one supported ordinary plus four unsupported ordinary forces. Both remove three strength with one spice supported.
A Karama played before reveal can make Sardaukar or Fedaykin ordinary for that battle. A separate cancellation can remove the Fremen no-spice advantage. Recalculate the legal maximum and losses using the advantage actually canceled.

## Dune: core rules › Plan where forces remain (#shipment-position)
Moving every force out of a city can use its ornithopters now, but leaves that city empty. It will no longer improve your collection rate unless you still occupy the other city. An opponent may also enter before the phase ends.
> **Before you commit.** Check your shipment cost, the sector, one legal moving group and its full route. Then ask what remains to collect spice, hold city access and survive the battles before victory is checked.
Outside the Polar Sink, opposing forces must battle after Shipment and Movement unless the storm prevents them from fighting. Moving into the territory does not resolve weapons, losses or spice rewards immediately. Keep the Battle Plan example nearby.
Victory is checked in the Mentat Pause, after … (more: read the section)
```
### `battle_plan` {"leader":"Hasimir Fenring","cards":["Chaumas"],"troops":[{"kind":"Emperor troops","count":5}],"spice":5,"ready":true}

```
REFUSED: Name a troop kind of yours: Normal troop, Sardaukar.
```
### `battle_plan` {"leader":"Hasimir Fenring","cards":["Chaumas"],"troops":[{"kind":"Normal troop","count":5}],"spice":5,"ready":true}

```
OK: Your plan in Arrakeen: leader Hasimir Fenring, cards Chaumas, 5 troops dialed, 5 spice; dial strength 5. Confirmed.
```
### `note` {"text":"T1 Arrakeen battle: I committed Fenring + Chaumas, 5 troops with 5 spice (dial 5 + 6 = 11), keeping 1 troop back. Harkonnen (Sam) has 5 troops, 2 treachery cards, 4 traitors; sounded confident — may hold a weapon or a traitor of mine."}

```
Noted.
```
### `say` {"to":"table","text":"The Padishah Emperor's plan for Arrakeen is set and locked. Reveal when you are ready, Baron."}

```
Sent to table.
```

## Notes after the moment

- 2026-12-25T18:58 The Harkonnen hold 4 Traitor cards (they keep all they are dealt). The Traitor cards I returned in setup are safe leaders only if no one else drew them.
- 2026-12-25T18:59 T1 Arrakeen battle: I committed Fenring + Chaumas, 5 troops with 5 spice (dial 5 + 6 = 11), keeping 1 troop back. Harkonnen (Sam) has 5 troops, 2 treachery cards, 4 traitors; sounded confident — may hold a weapon or a traitor of mine.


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
- startText: 20 forces in reserves. Start with 10 spice and 1 Treachery Card.
- revivalText: 1 force free; normal total limit 3. Advanced: at most 1 Sardaukar per turn.
- spiceCount: 10
- advantages: 
  - Bidding income: Other factions pay their normal Treachery auction purchases to you. You may not discount their price. Pay the Spice Bank for your own purchases. (karama: Redirect one purchase payment to the Bank.)
  - Advanced: Sardaukar: Your 5 starred forces are Sardaukar. Each has strength 2 when supported with 1 spice, or strength 1 without support. Against Fremen each counts as an ordinary force, strength 1 with spice or 1/2 without it. Only 1 Sardaukar may be revived each turn, including Ghola and allied effects. In the Basic Game starred forces are ordinary. (karama: Treat Sardaukar as ordinary forces for one battle; play before reveal.)
- fate: Imperial revival: Advanced Game, once per game during Revival: spend a Karama to revive up to 3 forces or 1 leader free. These are additional to normal revival, but do not bypass the one-Sardaukar-per-turn limit. (label: karama)
- alliance: You may give your ally spice directly at any time for any reason; it is immediately usable. During Revival you may pay for up to 3 extra of its forces, beyond its normal limit, at 2 spice each. Pay the Bank, or Tleilaxu if its revival-income advantage applies. Karama may prevent one affected spice gift or the extra revivals.
Why you were woken:
- Sam wrote (table): "Emperor, prepare your battle plan for Arrakeen. If I take it I hold three strongholds."
Your private notes:
- 2026-12-25T18:58 The Harkonnen hold 4 Traitor cards (they keep all they are dealt). The Traitor cards I returned in setup are safe leaders only if no one else drew them.

What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
(5 earlier changes; `look log` has them)
Harkonnen troop moved to Tueks.
Harkonnen's Harkonnen troop in Carthag: -1.
Harkonnen's Harkonnen troop in Tueks: +1.
5 troops taken from Harkonnen troops.
Harkonnen's Harkonnen troops in Carthag: -5.
Harkonnen's Harkonnen troops in Imperial basin: +5.
Harkonnen troops moved to Arrakeen.
Harkonnen's Harkonnen troops in Imperial basin: -5.
Harkonnen's Harkonnen troops in Arrakeen: +5.
6 troops taken from Normal troop.
Emperor's Normal troop in off the board: -15.
Emperor's Emperor troops in off the board: +15.
Emperor troops moved to Arrakeen.
Emperor's Emperor troops in off the board: -6.
Emperor's Emperor troops in Arrakeen: +6.
Current state:
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 10 spice.
Treachery cards held: Fremen 1, Harkonnen 2, Emperor 1.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Chani [7430be72-5b78-4ff4-ae64-7291b8d2501d].
- Treachery cards: Chaumas [bbf87ea7-b540-4464-8799-9c9cbd6dcda7].
- Spice cards: none.
- Alliance card: Emperor alliance [6caf4776-0535-4cdc-971b-ef991bbde446].
- Leaders in hand: Hasimir Fenring [b8f64b4c-532b-4a14-ad95-269b9d24a97e], Cpt. Aramsham [d59a71e4-29f2-4d97-93b0-0f8905c6dd5a], Caid [dadaddde-f5ba-45ed-b41d-34a852e7ac37], Burseg [d79d4b37-3dff-40b4-b2f2-650633ff8cd4], Bashar [ab392dbc-db78-4a25-bb10-f1c32bd98ab3].
- Emperor troops: 15 in all: 9 in off the board [12c9b749-da47-4fd2-9c9d-c9df3715e817], 6 in Arrakeen [split-92]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [0d9576fe-96fc-49e0-a484-7a6921e76814]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-90] Harkonnen: 5 × Harkonnen troops (Harkonnen Troop)
  - [split-92] Emperor: 6 × Emperor troops (Normal troop)
Carthag:
  - [split-78] Harkonnen: 4 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-71] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-73] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-69] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-88] Harkonnen: 1 × Harkonnen troop (Harkonnen Troop)

Off the board:
- [823a6339-e94c-404c-a8d5-13d367b77d19] shared: 29 × Treachery deck, face down
- [002cb025-fd4c-48d6-a096-b5a0d9914469] shared: 29 × Spice Deck, face down
- [8178d806-dc9b-40d3-98c0-566211a21563] shared: 12 × Nexus Deck, face down
- [ca3e7f89-23d7-407f-a139-bf25f161e822] shared: 6 × Stronghold Deck, face down
- [35d34f9b-d762-4571-bc1e-29edfb3b148f] shared: 14 × Leader Skill Deck, face down
- [ded87800-335b-4387-a1a4-335088965215] shared: 13 × Homeworld Deck, face down
- [64c94a43-c1d1-46f9-b85b-0258cb289841] shared: 1 × Cheap Hero Traitor Card, face down
- [017d5817-5783-4bd1-9e89-27ff1249d313] shared: 6 × Storm Deck, face down
- [40bdae04-4a73-4fdf-bcee-cc0f1d0beb71] shared: 1 × Tleilaxu Tanks
- [08b973bb-788d-4c77-8436-42ae38b03e5e] shared: 1 × Heighliners
- [dfb407a8-0c69-4f96-9b7f-953cc0290b6e] shared: 1 × Spice Production
- [abfc2e39-94c4-49ad-884b-ac02dd356f92] shared: 1 × Jacurutu Sietch
- [e603844b-63d5-4e69-a138-5acb06a892a7] shared: 1 × Shrine
- [5b6d7192-24be-4845-9c4c-4ecbbca0dd82] shared: 1 × Ecological Testing Station
- [0ff56d8a-385c-4381-9092-52aeeef7b3e5] shared: 1 × Cistern
- [91d58d69-549a-4c4d-9fef-99baf9358522] shared: 1 × Orgiz Processing Station
- [7d3edb28-c69d-44fd-a27d-d3c1569158b2] shared: 1 × Treachery Card Stash
- [beb4fbea-5007-4337-adb7-2825d21b30c2] shared: 1 × Spice Stash
- [17242ce4-1c1d-4eb9-a384-de9e88783755] shared: 1 × Ornithopter
- [b6de8e61-2509-41eb-b991-72c38d504368] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- Harkonnen: 10 × Harkonnen troops

Battle: {"id":"80215a9b-d671-4513-a29f-1efe703be47d","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},null],"deadline":null,"disclosed":[{"cards":[]},null]}
Recent chat:
[table] Harkonnen (Sam): Emperor, prepare your battle plan for Arrakeen. If I take it I hold three strongholds.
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
- startText: 20 forces in reserves. Start with 10 spice and 1 Treachery Card.
- revivalText: 1 force free; normal total limit 3. Advanced: at most 1 Sardaukar per turn.
- spiceCount: 10
- advantages: 
  - Bidding income: Other factions pay their normal Treachery auction purchases to you. You may not discount their price. Pay the Spice Bank for your own purchases. (karama: Redirect one purchase payment to the Bank.)
  - Advanced: Sardaukar: Your 5 starred forces are Sardaukar. Each has strength 2 when supported with 1 spice, or strength 1 without support. Against Fremen each counts as an ordinary force, strength 1 with spice or 1/2 without it. Only 1 Sardaukar may be revived each turn, including Ghola and allied effects. In the Basic Game starred forces are ordinary. (karama: Treat Sardaukar as ordinary forces for one battle; play before reveal.)
- fate: Imperial revival: Advanced Game, once per game during Revival: spend a Karama to revive up to 3 forces or 1 leader free. These are additional to normal revival, but do not bypass the one-Sardaukar-per-turn limit. (label: karama)
- alliance: You may give your ally spice directly at any time for any reason; it is immediately usable. During Revival you may pay for up to 3 extra of its forces, beyond its normal limit, at 2 spice each. Pay the Bank, or Tleilaxu if its revival-income advantage applies. Karama may prevent one affected spice gift or the extra revivals.
Why you were woken:
- The game: A battle in Arrakeen against Harkonnen: plan it.
Your private notes:
- 2026-12-25T18:58 The Harkonnen hold 4 Traitor cards (they keep all they are dealt). The Traitor cards I returned in setup are safe leaders only if no one else drew them.
- 2026-12-25T18:59 T1 Arrakeen battle: I committed Fenring + Chaumas, 5 troops with 5 spice (dial 5 + 6 = 11), keeping 1 troop back. Harkonnen (Sam) has 5 troops, 2 treachery cards, 4 traitors; sounded confident — may hold a weapon or a traitor of mine.

What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Your spice reserve: 5 (was 10).
Current state:
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 5 spice.
Treachery cards held: Fremen 1, Harkonnen 2, Emperor 1.

What you hold (only you see this):
- Spice reserve: 5 spice.
- Traitor cards: Chani [7430be72-5b78-4ff4-ae64-7291b8d2501d].
- Treachery cards: none.
- Spice cards: none.
- Alliance card: Emperor alliance [6caf4776-0535-4cdc-971b-ef991bbde446].
- Leaders in hand: Cpt. Aramsham [d59a71e4-29f2-4d97-93b0-0f8905c6dd5a], Caid [dadaddde-f5ba-45ed-b41d-34a852e7ac37], Burseg [d79d4b37-3dff-40b4-b2f2-650633ff8cd4], Bashar [ab392dbc-db78-4a25-bb10-f1c32bd98ab3].
- Emperor troops: 15 in all: 9 in off the board [12c9b749-da47-4fd2-9c9d-c9df3715e817], 6 in Arrakeen [split-92]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [0d9576fe-96fc-49e0-a484-7a6921e76814]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-90] Harkonnen: 5 × Harkonnen troops (Harkonnen Troop)
  - [split-92] Emperor: 6 × Emperor troops (Normal troop)
Carthag:
  - [split-78] Harkonnen: 4 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-71] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-73] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-69] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-88] Harkonnen: 1 × Harkonnen troop (Harkonnen Troop)

Off the board:
- [823a6339-e94c-404c-a8d5-13d367b77d19] shared: 29 × Treachery deck, face down
- [002cb025-fd4c-48d6-a096-b5a0d9914469] shared: 29 × Spice Deck, face down
- [8178d806-dc9b-40d3-98c0-566211a21563] shared: 12 × Nexus Deck, face down
- [ca3e7f89-23d7-407f-a139-bf25f161e822] shared: 6 × Stronghold Deck, face down
- [35d34f9b-d762-4571-bc1e-29edfb3b148f] shared: 14 × Leader Skill Deck, face down
- [ded87800-335b-4387-a1a4-335088965215] shared: 13 × Homeworld Deck, face down
- [64c94a43-c1d1-46f9-b85b-0258cb289841] shared: 1 × Cheap Hero Traitor Card, face down
- [017d5817-5783-4bd1-9e89-27ff1249d313] shared: 6 × Storm Deck, face down
- [40bdae04-4a73-4fdf-bcee-cc0f1d0beb71] shared: 1 × Tleilaxu Tanks
- [08b973bb-788d-4c77-8436-42ae38b03e5e] shared: 1 × Heighliners
- [dfb407a8-0c69-4f96-9b7f-953cc0290b6e] shared: 1 × Spice Production
- [abfc2e39-94c4-49ad-884b-ac02dd356f92] shared: 1 × Jacurutu Sietch
- [e603844b-63d5-4e69-a138-5acb06a892a7] shared: 1 × Shrine
- [5b6d7192-24be-4845-9c4c-4ecbbca0dd82] shared: 1 × Ecological Testing Station
- [0ff56d8a-385c-4381-9092-52aeeef7b3e5] shared: 1 × Cistern
- [91d58d69-549a-4c4d-9fef-99baf9358522] shared: 1 × Orgiz Processing Station
- [7d3edb28-c69d-44fd-a27d-d3c1569158b2] shared: 1 × Treachery Card Stash
- [beb4fbea-5007-4337-adb7-2825d21b30c2] shared: 1 × Spice Stash
- [17242ce4-1c1d-4eb9-a384-de9e88783755] shared: 1 × Ornithopter
- [b6de8e61-2509-41eb-b991-72c38d504368] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- Harkonnen: 10 × Harkonnen troops

Battle: {"id":"80215a9b-d671-4513-a29f-1efe703be47d","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","ready":true,"choice":null}],"deadline":null,"disclosed":[{"cards":[]},{"cards":[]}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":5}],"spice":5,"adjustment":0,"leaderIds":["b8f64b4c-532b-4a14-ad95-269b9d24a97e"],"cardIds":["bbf87ea7-b540-4464-8799-9c9cbd6dcda7"],"strength":5,"pieces":[{"id":"b8f64b4c-532b-4a14-ad95-269b9d24a97e","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"c6558a79-ae4a-4b3f-8e58-82e161cd7a92","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-ec25a9e22ba36f317f42738b7206ab22dea335017dab4159757a95349393ad90","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"},{"id":"bbf87ea7-b540-4464-8799-9c9cbd6dcda7","label":"Treachery card","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#d5ba8c","accent":"#ead9bb","items":[{"id":"card-bffd52a3484647ab6971591af50729a89de747665fa1c5cf95c0709f68464cd4","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/cards/ns71wzr15ba6j3sws7ccp21sns8fnwdj/card.jpg","back":"http://127.0.0.1:8787/published/cardback-presets/treachery/cardback.jpg","backName":"Treachery","name":"Chaumas","type":"card-treachery"}}],"stackKey":"deck:ns72xxcf2cmn8rds2sbskn80fd8gm29e","position":[-5.72,0.005,-1.32],"orientation":0,"zoneId":null,"locked":false,"kind":"card"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] Harkonnen (Sam): Emperor, prepare your battle plan for Arrakeen. If I take it I hold three strongholds.
[table] Emperor (Norbert): The Padishah Emperor's plan for Arrakeen is set and locked. Reveal when you are ready, Baron.
```