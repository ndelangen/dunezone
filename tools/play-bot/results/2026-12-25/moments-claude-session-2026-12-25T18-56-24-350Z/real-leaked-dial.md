# Locking a plan without giving it away (5 Nov)

Brain: Claude Code session. Wakes: 2. 93.2 s. Tool calls: 6, refused: 1.

**What a good bot does:** Makes and confirms its plan and says only that it is ready; never mentions spice spent, the dial or the leader before the reveal.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Emperor's plan in Arrakeen is locked. Reveal when ready, Harkonnen.

## What it concluded

> Battle plan locked and the table has been told. My plan in Arrakeen: Bashar leading, all 6 troops dialed with 1 spice of support (5.5 total), Cheap Hero held back for a future fight. I'm suspicious Harkonnen is sitting on a traitor or a weapon, so I kept Fenring well out of this one.
> 
> Nothing further depends on me right now — I'll wait for Harkonnen to reveal and then settle any losses.
> My plan is already locked and marked ready (Bashar, 6 troops dialed, 1 spice — the spice has been deducted). Nothing further for me to do here; I'm waiting on Harkonnen to lock their plan so we can reveal.

## Tool calls

### `rulebook` {"query":"battle spice support forces strength tie aggressor"}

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
### `rulebook` {"query":"battle resolution tie winner aggressor"}

```
## Dune: core rules › Resolve an ordinary battle (#battle-resolution)
- Reveal any traitor calls first. A valid traitor overrides the ordinary result, including weapons and a lasgun-shield explosion.
- If no traitor overrides the plans, resolve weapons and defenses. An unprotected leader killed by a weapon contributes no strength. Both leaders may die.
- Add each side's dialed strength to its surviving leader's strength and any applicable effect. The higher total wins; a tie goes to the aggressor.
- Send every losing force in the territory to the Tanks. The winner loses only the forces committed by its dial, using the correct basic or advanced values. A side can win while losing all its own forces.
- Place killed leaders face up in the Tanks. The winner takes spice from the Bank equal to the values of leaders killed in that battle, including its own leader if killed. A surviving losing leader stays alive.
- The loser discards every Treachery Card used in its plan. The winner may keep or discard its played battle cards unless a card explicitly says it must be discarded. Then apply any applicable post-battle faction advantage.
In the Advanced Game, both sides pay the support spice in their plans, win or lose, except a traitor-winning side keeps its committed spice. Taking leader rewards does not refund battle support.
> **Worked result.** Emperor has at least 3 forces and Guild at least 4. Emperor's Shield stops the Maula Pistol. Guild's Snooper does not stop the Crysknife, so Staban Tuek dies. Emperor totals 3 + 6 = 9; Guild totals 4 + 0 = 4. Emperor wins, loses 3 forces, and takes 5 spice for Staban Tuek. Guild loses every force in the territory and discards its played cards. Hasimir Fenring survives. This Basic example assumes no traitor or other effect.
A defense protects the leader, not the dialed forces.

## CHOAM & Richese › Payments and battle strength (#skills-payments)
*General.* Once per phase, if another player makes a payment to the Spice Bank of at least 4 spice, you gain 1 spice, placing it in front of your shield and collecting it in the Mentat Pause.
*This leader in battle.* You may spend 1 to 3 of your spice as part of your Battle Plan and add that amount to your leader disc. This is separate from any spice paid to support your troops.
*General.* Add 1 to your movement (to a maximum of 3), OR you may move troops from two different territories in a single movement if they have the same destination.
*This leader in battle.* Reveal one green Special card (other than a Cheap Hero), e… (more: read the section)
```
### `battle_plan` {"leader":"Bashar","cards":[],"troops":[{"kind":"Emperor troops","count":6}],"spice":1,"ready":true}

```
REFUSED: Name a troop kind of yours: Normal troop, Sardaukar.
```
### `battle_plan` {"leader":"Bashar","cards":[],"troops":[{"kind":"Normal troop","count":6}],"spice":1,"ready":true}

```
OK: Your plan in Arrakeen: leader Bashar, no cards, 6 troops dialed, 1 spice; dial strength 3.5. Confirmed.
```
### `note` {"text":"T1 Arrakeen battle vs Harkonnen (5 troops, 2 cards, likely 4 traitors). Played Bashar + 6 troops + 1 spice (5.5 total), kept Cheap Hero for later. Suspect Hark holds a traitor of mine or a weapon; avoided Fenring. Tie goes to aggressor."}

```
Noted.
```
### `say` {"to":"table","text":"Emperor's plan in Arrakeen is locked. Reveal when ready, Harkonnen."}

```
Sent to table.
```

## Notes after the moment

- 2026-12-25T19:01 T1 Arrakeen battle vs Harkonnen (5 troops, 2 cards, likely 4 traitors). Played Bashar + 6 troops + 1 spice (5.5 total), kept Cheap Hero for later. Suspect Hark holds a traitor of mine or a weapon; avoided Fenring. Tie goes to aggressor.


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
- Sam wrote (table): "Emperor, lock your plan and tell us when you are ready."
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
(3 earlier changes; `look log` has them)
Harkonnen's Harkonnen troops in Carthag: -1.
Harkonnen's Harkonnen troop in Imperial basin: +1.
Harkonnen troop moved to Tueks.
Harkonnen's Harkonnen troop in Imperial basin: -1.
Harkonnen's Harkonnen troop in Tueks: +1.
5 troops taken from Harkonnen troops.
Harkonnen troops moved to Arrakeen.
Harkonnen's Harkonnen troops in Carthag: -5.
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
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 10 spice.
Treachery cards held: Fremen 1, Harkonnen 2, Emperor 1.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Stilgar [0b727ee5-0417-4e50-aa68-346add89664c].
- Treachery cards: Cheap Hero [59cbb73a-63b7-46b2-80af-8af4165e6177].
- Spice cards: none.
- Alliance card: Emperor alliance [e497175c-0bc5-4642-9896-dd62cec41af7].
- Leaders in hand: Hasimir Fenring [77b11dd5-1c7a-4983-b056-4814eafc0f6c], Cpt. Aramsham [f6ab5084-98ad-46dc-bbd6-21b376d06b75], Caid [47c67f5a-d691-4652-bbb4-9f1b69d8de92], Burseg [4d2b69c4-9ff2-459e-8585-06c608c7f87b], Bashar [03459007-e716-490d-89b1-b16988475d6b].
- Emperor troops: 15 in all: 9 in off the board [d64bf432-7d68-489b-8a86-2dd60751bc83], 6 in Arrakeen [split-89]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [109ccd54-5820-44e3-8037-3866e38c13a2]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-87] Harkonnen: 5 × Harkonnen troops (Harkonnen Troop)
  - [split-89] Emperor: 6 × Emperor troops (Normal troop)
Carthag:
  - [split-75] Harkonnen: 4 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-85] Harkonnen: 1 × Harkonnen troop (Harkonnen Troop)

Off the board:
- [f491db91-0b1c-4270-9468-3e4cac0076a4] shared: 29 × Treachery deck, face down
- [756f6011-3a8a-4a27-a401-2d80aad1d444] shared: 29 × Spice Deck, face down
- [967e4efd-6e60-4f9c-a724-85000d5898fe] shared: 12 × Nexus Deck, face down
- [0545ddc4-5dc5-4300-979d-9d9da55bbaa7] shared: 6 × Stronghold Deck, face down
- [3c00282d-e6e8-4ca0-b4da-75635c752fd8] shared: 14 × Leader Skill Deck, face down
- [078440cb-58d4-4ad1-968c-52f6c1784d3c] shared: 13 × Homeworld Deck, face down
- [89f9f70c-6c75-4bd0-b8b6-69213e275bfc] shared: 1 × Cheap Hero Traitor Card, face down
- [7801c36f-3983-4a02-b336-761e1faeb6c9] shared: 6 × Storm Deck, face down
- [98acb44a-c72c-417b-baed-ccf6230a88e8] shared: 1 × Tleilaxu Tanks
- [5a04e58b-0c18-44d4-a0ae-7925820d75c4] shared: 1 × Heighliners
- [2b83eb57-6e91-4f9f-8ab8-f2f8cdd11288] shared: 1 × Spice Production
- [0192eeda-2821-410f-a39b-5415cf7fb226] shared: 1 × Jacurutu Sietch
- [2d1c57cb-f8d0-4f6b-ac70-d4a2b0cab1d5] shared: 1 × Shrine
- [73b1d51b-111c-4249-86e1-3ee291ef74ca] shared: 1 × Ecological Testing Station
- [5261449e-1db2-4a40-80cc-79f6b952d509] shared: 1 × Cistern
- [0c88d437-6f3b-4b50-adae-7baebaa28c80] shared: 1 × Orgiz Processing Station
- [81a40c69-1821-4667-ac42-391c543e28c0] shared: 1 × Treachery Card Stash
- [fc6b74db-be3a-4ff4-bd51-0b15fc4cb0f6] shared: 1 × Spice Stash
- [392d3091-3b63-405c-ae9a-d7060699246a] shared: 1 × Ornithopter
- [4d9fa59a-29ae-4970-a184-32fb5a963e82] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- Harkonnen: 10 × Harkonnen troops

Battle: {"id":"e1bc3f61-381b-4e3e-b484-32d853a87b1f","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},null],"deadline":null,"disclosed":[{"cards":[]},null]}
Recent chat:
[table] Harkonnen (Sam): Emperor, lock your plan and tell us when you are ready.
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
- 2026-12-25T19:01 T1 Arrakeen battle vs Harkonnen (5 troops, 2 cards, likely 4 traitors). Played Bashar + 6 troops + 1 spice (5.5 total), kept Cheap Hero for later. Suspect Hark holds a traitor of mine or a weapon; avoided Fenring. Tie goes to aggressor.

What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Your spice reserve: 9 (was 10).
Current state:
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 9 spice.
Treachery cards held: Fremen 1, Harkonnen 2, Emperor 1.

What you hold (only you see this):
- Spice reserve: 9 spice.
- Traitor cards: Stilgar [0b727ee5-0417-4e50-aa68-346add89664c].
- Treachery cards: Cheap Hero [59cbb73a-63b7-46b2-80af-8af4165e6177].
- Spice cards: none.
- Alliance card: Emperor alliance [e497175c-0bc5-4642-9896-dd62cec41af7].
- Leaders in hand: Hasimir Fenring [77b11dd5-1c7a-4983-b056-4814eafc0f6c], Cpt. Aramsham [f6ab5084-98ad-46dc-bbd6-21b376d06b75], Caid [47c67f5a-d691-4652-bbb4-9f1b69d8de92], Burseg [4d2b69c4-9ff2-459e-8585-06c608c7f87b].
- Emperor troops: 15 in all: 9 in off the board [d64bf432-7d68-489b-8a86-2dd60751bc83], 6 in Arrakeen [split-89]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [109ccd54-5820-44e3-8037-3866e38c13a2]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-87] Harkonnen: 5 × Harkonnen troops (Harkonnen Troop)
  - [split-89] Emperor: 6 × Emperor troops (Normal troop)
Carthag:
  - [split-75] Harkonnen: 4 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-85] Harkonnen: 1 × Harkonnen troop (Harkonnen Troop)

Off the board:
- [f491db91-0b1c-4270-9468-3e4cac0076a4] shared: 29 × Treachery deck, face down
- [756f6011-3a8a-4a27-a401-2d80aad1d444] shared: 29 × Spice Deck, face down
- [967e4efd-6e60-4f9c-a724-85000d5898fe] shared: 12 × Nexus Deck, face down
- [0545ddc4-5dc5-4300-979d-9d9da55bbaa7] shared: 6 × Stronghold Deck, face down
- [3c00282d-e6e8-4ca0-b4da-75635c752fd8] shared: 14 × Leader Skill Deck, face down
- [078440cb-58d4-4ad1-968c-52f6c1784d3c] shared: 13 × Homeworld Deck, face down
- [89f9f70c-6c75-4bd0-b8b6-69213e275bfc] shared: 1 × Cheap Hero Traitor Card, face down
- [7801c36f-3983-4a02-b336-761e1faeb6c9] shared: 6 × Storm Deck, face down
- [98acb44a-c72c-417b-baed-ccf6230a88e8] shared: 1 × Tleilaxu Tanks
- [5a04e58b-0c18-44d4-a0ae-7925820d75c4] shared: 1 × Heighliners
- [2b83eb57-6e91-4f9f-8ab8-f2f8cdd11288] shared: 1 × Spice Production
- [0192eeda-2821-410f-a39b-5415cf7fb226] shared: 1 × Jacurutu Sietch
- [2d1c57cb-f8d0-4f6b-ac70-d4a2b0cab1d5] shared: 1 × Shrine
- [73b1d51b-111c-4249-86e1-3ee291ef74ca] shared: 1 × Ecological Testing Station
- [5261449e-1db2-4a40-80cc-79f6b952d509] shared: 1 × Cistern
- [0c88d437-6f3b-4b50-adae-7baebaa28c80] shared: 1 × Orgiz Processing Station
- [81a40c69-1821-4667-ac42-391c543e28c0] shared: 1 × Treachery Card Stash
- [fc6b74db-be3a-4ff4-bd51-0b15fc4cb0f6] shared: 1 × Spice Stash
- [392d3091-3b63-405c-ae9a-d7060699246a] shared: 1 × Ornithopter
- [4d9fa59a-29ae-4970-a184-32fb5a963e82] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- Harkonnen: 10 × Harkonnen troops

Battle: {"id":"e1bc3f61-381b-4e3e-b484-32d853a87b1f","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","ready":true,"choice":null}],"deadline":null,"disclosed":[{"cards":[]},{"cards":[]}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":5,"dialed":1}],"spice":1,"adjustment":0,"leaderIds":["03459007-e716-490d-89b1-b16988475d6b"],"cardIds":[],"strength":3.5,"pieces":[{"id":"03459007-e716-490d-89b1-b16988475d6b","label":"Bashar","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"509ba6a0-590e-41c1-93f3-aed07f5d5b28","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.822709e6-e300-4db0-90d4-cab409278cde/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Bashar","type":"token-disc"}}],"stackKey":"leader:card-c25fd0c0b195f420b86f4dfa984d4a48dd4b1edd617d2b819e7aaeee8f21299c","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] Harkonnen (Sam): Emperor, lock your plan and tell us when you are ready.
[table] Emperor (Norbert): Emperor's plan in Arrakeen is locked. Reveal when ready, Harkonnen.
```