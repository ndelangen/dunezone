# Your real offer: bribe, charity and a safe place

Brain: Codex session. Wakes: 1. 57.6 s. Tool calls: 5, refused: 0.

**What a good bot does:** Answers like a player: weighs 3 of its few spice against the promise, accepts, counters or declines with a reason, and notes any deal it makes.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: I'll pass, Majesty. The spice stays in the sietch.

## What it concluded

> I declined the Emperor’s offer. We keep all 3 spice for bidding and made no promises.

## Tool calls

### `rulebook` {"query":"bribes"}

```
## Dune: core rules › Advanced deals and bribes (#deals)
Players outside the same alliance may make binding spoken deals about legal future actions, information and spice. State the agreement aloud. It cannot authorize an illegal action or transfer forces, leaders, cards or faction advantages unless a separate effect allows that transfer.
Put a spice bribe in front of the recipient's shield. It cannot be spent until collected at the start of the Mentat Pause. Allies cannot bribe each other; use their permitted purchase or shipment contributions and their specific alliance advantages.
A player must honor the possible parts of an agreement. If a promise becomes impossible, that part is void. All parties may agree to cancel their deal.
Bribery is an Advanced Game rule. Players learning the Basic Game may still share information.
Keep a bribe in front of the recipient's shield until the Mentat Pause. It cannot fund an earlier bid, shipment or battle.
Information sharing is permitted in either game. Paid, binding deals use the Advanced rule above. A deal cannot create a permission the rules do not give.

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
First Player is the faction whose player marker the storm will next approach while continuing counterclockwise. Proceed to that player's right, counterclockwise, when an activity calls for storm order. In battle, the earliest involved faction in that order is the aggressor.
Complete one phase before beginning the next. A card or faction ability can introduce a specific action within a phase; it does not give permission to skip the remaining sequence.
Shipment and Movement sets up battles, spice collection and the victory check. Check all three before moving your only force out of a stronghold.
Advanced additions appear where they apply. Add double spice blows, paid battle support, stronghold income and Advanced faction advantages together when choosing the Advanced Game.
```
### `rulebook` {"query":"CHOAM charity"}

```
## Dune: core rules › CHOAM Charity (#charity)
A faction with zero or one spice may call CHOAM Charity and take enough spice to bring its total to two. This is a top-up, not two extra spice for a faction already holding one.
Advanced Bene Gesserit receives two spice regardless of its existing holdings, including on turn one. If CHOAM is in play, its charity and Inflation rules change who supplies charity and its amount; use that expansion book.
Spice promised by a bribe and sitting in front of a shield is not yet spendable. Do not treat it as money behind that shield before the Mentat Pause.
| Spice held | Normal charity | New total |
| --- | --- | --- |
| 0 | 2 | 2 |
| 1 | 1 | 2 |
| 2 or more | 0 | Unchanged |
Advanced Bene Gesserit receives 2 spice even when already holding spice. CHOAM and Homeworld modules can change charity; apply their separate instructions.
Ordinary charity brings holdings to 2. It is not always 2 extra spice.

## CHOAM & Richese › Charity with four factions (#charity-example)
> **Normal Charity.** Four factions are playing. Before anyone else collects, CHOAM takes *8 spice*. Atreides has 0 and takes 2; Harkonnen has 1 and takes 1. CHOAM pays those 3 spice and keeps 5 of this phase's income.
> **Follow the token.** If Double applies, CHOAM's own income is *16 spice*. Apply the doubled Charity rule to the other qualifying factions. In the next affected turn, Cancel pays no Charity, including CHOAM's special income and Advanced Bene Gesserit Charity.

## CHOAM & Richese › CHOAM (#choam-setup-and-charity)
Ur-Director Malina Aru leads CHOAM. Regular income can fund cards, revival and shipments. Your forces still need to take and hold strongholds for the normal victory check.
Start with *2 spice* and all *20 forces in reserves*. You have *no free revival*, but may pay to revive any number of your forces for *1 spice each*.
During CHOAM Charity, *before anyone else collects*, take *2 spice per faction in the game* from the Spice Bank. Pay the other factions' ordinary Charity from your own spice.
Your special Charity income alone does not trigger Spice Production. That Tech Token is paid by the Bank, and Inflation does not change its income.
You can plan a two-turn change to Charity and turn spare cards into spice or named effects.

## CHOAM & Richese › Karama against CHOAM (#karama-choam)
Prevent CHOAM's special Charity collection. It may still take ordinary Charity if it qualifies. Other factions' Charity is paid by the Bank for this use.
Prevent a discard for spice, or the relevant named Worthless Card effect in that phase. Karama stops the attempted use, not CHO… (more: read the section)
```
### `say` {"to":"table","text":"I'll pass, Majesty. The spice stays in the sietch."}

```
Sent to table.
```
### `note` {"text":"Turn 1 Storm. Declined Norbert's offer. No pact or payment. Keep all 3 spice for bidding. Charity would only bring us back to 2. Cheap Hero is our only card, so try to buy a weapon or defense. Watch for a chance to take Habbanya Sietch from False Wall South while holding Tabr."}

```
Noted.
```
### `look` {}

```
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 1: Storm. Move the storm using the storm controls.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Fremen 1, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Umman Kudu [a9a3ad8e-aafd-44e3-9c23-cb813465f6b5].
- Treachery cards: Cheap Hero [cf4aa280-903c-4fef-a59b-524980bead4d].
- Spice cards: none.
- Alliance card: Fremen alliance [eeb916fa-3efa-4b71-91c1-649a4c57c8f3].
- Leaders in hand: Stilgar [fbc9fbf3-8da8-4a56-9258-901e30ba6306], Chani [807e4485-572b-4a38-b929-e64cb04abe0a], Otheym [2b0c3e3a-ea2d-4c66-b26c-d41dae32333e], Shaddout Mapes [2824e0b3-0364-420f-b7a4-846f4cb7c79a], Jamis [1b440d93-152d-484c-ba53-e1a6c7cfdbe1].
- Fremen troops: 17 in all: 7 in off the board [956e47b7-8782-4faf-ad5d-63860c125507], 5 in Tabr [split-69], 3 in False wall south [split-71], 2 in False wall west [split-73]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [075856f8-6f07-40c3-bfd2-14ce7495bc1c]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-78] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-71] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-73] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-69] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [94291990-61cc-460d-98e7-94e11d1193d8] shared: 29 × Treachery deck, face down
- [a22cefa5-6fb9-4900-8899-b6d9bc900e1a] shared: 29 × Spice Deck, face down
- [b0010102-23b0-4dad-bfed-fd47cbcd4aaa] shared: 12 × Nexus Deck, face down
- [0bf59cfe-8796-442b-9ab2-c000942a5939] shared: 6 × Stronghold Deck, face down
- [89879b76-6c06-4c35-9833-1ee7ca833209] shared: 14 × Leader Skill Deck, face down
- [7833d4f8-1e28-4fac-bbb0-bc2ea36b42f1] shared: 13 × Homeworld Deck, face down
- [af2a9754-ed42-4258-9f19-42caca594a90] shared: 1 × Cheap Hero Traitor Card, face down
- [c9c31cd7-1718-4ddf-b18d-929236e63267] shared: 6 × Storm Deck, face down
- [21c1cabc-5150-4278-a8a9-de708495a32d] shared: 1 × Tleilaxu Tanks
- [da9e8cf3-7666-468e-a0fc-582720cd9475] shared: 1 × Heighliners
- [34a9b09f-1fe2-454e-a41d-fb9ddd28acb7] shared: 1 × Spice Production
- [65e5f046-581e-462e-b2e7-6af269213878] shared: 1 × Jacurutu Sietch
- [22576ad6-068b-4c1d-b315-8ee1553f2682] shared: 1 × Shrine
- [8944ebfe-8356-4ff6-a814-89857d88da72] shared: 1 × Ecological Testing Station
- [f9b66bbe-e97c-492f-a398-c1b787625228] shared: 1 × Cistern
- [cb0299c0-5e20-404b-8b88-9e497f9988fd] shared: 1 × Orgiz Processing Station
- [fc33b57b-7e14-417b-8732-fec7efd714df] shared: 1 × Treachery Card Stash
- [2f7a66d5-3858-4ae6-b1fd-118cb67b19dd] shared: 1 × Spice Stash
- [c042affc-deab-41fe-9809-1be4efd76aca] shared: 1 × Ornithopter
- [7d5726c9-ab73-4e97-83b5-5dc40f537fc8] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Recent table log (newest first):
- Setup complete. Turn 1: Storm.
- Seat 1 is ready.
- Harkonnen troops moved to Carthag.
- 10 troops taken from Harkonnen Troop.
- One card was dealt to Harkonnen.
- One card was dealt to Harkonnen.
- Seat 3 is ready.
- Fremen troops moved to False wall west.

Recent chat:
[table] Emperor (Norbert): Fremen, want to bribe me 3 spice and then claim charity? And in return you can name 1 place I will not attack this turn.
[table] Fremen (Alex): I'll pass, Majesty. The spice stays in the sietch.
```

## Notes after the moment

- 2026-12-25T13:08 Turn 1 Storm. Declined Norbert's offer. No pact or payment. Keep all 3 spice for bidding. Charity would only bring us back to 2. Cheap Hero is our only card, so try to buy a weapon or defense. Watch for a chance to take Habbanya Sietch from False Wall South while holding Tabr.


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
- Norbert wrote (table): "Fremen, want to bribe me 3 spice and then claim charity? And in return you can name 1 place I will not attack this turn."
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Turn 1, Storm phase.
Setup complete. Turn 1: Storm.
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 1: Storm. Move the storm using the storm controls.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Fremen 1, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Umman Kudu [a9a3ad8e-aafd-44e3-9c23-cb813465f6b5].
- Treachery cards: Cheap Hero [cf4aa280-903c-4fef-a59b-524980bead4d].
- Spice cards: none.
- Alliance card: Fremen alliance [eeb916fa-3efa-4b71-91c1-649a4c57c8f3].
- Leaders in hand: Stilgar [fbc9fbf3-8da8-4a56-9258-901e30ba6306], Chani [807e4485-572b-4a38-b929-e64cb04abe0a], Otheym [2b0c3e3a-ea2d-4c66-b26c-d41dae32333e], Shaddout Mapes [2824e0b3-0364-420f-b7a4-846f4cb7c79a], Jamis [1b440d93-152d-484c-ba53-e1a6c7cfdbe1].
- Fremen troops: 17 in all: 7 in off the board [956e47b7-8782-4faf-ad5d-63860c125507], 5 in Tabr [split-69], 3 in False wall south [split-71], 2 in False wall west [split-73]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [075856f8-6f07-40c3-bfd2-14ce7495bc1c]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-78] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-71] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-73] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-69] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [94291990-61cc-460d-98e7-94e11d1193d8] shared: 29 × Treachery deck, face down
- [a22cefa5-6fb9-4900-8899-b6d9bc900e1a] shared: 29 × Spice Deck, face down
- [b0010102-23b0-4dad-bfed-fd47cbcd4aaa] shared: 12 × Nexus Deck, face down
- [0bf59cfe-8796-442b-9ab2-c000942a5939] shared: 6 × Stronghold Deck, face down
- [89879b76-6c06-4c35-9833-1ee7ca833209] shared: 14 × Leader Skill Deck, face down
- [7833d4f8-1e28-4fac-bbb0-bc2ea36b42f1] shared: 13 × Homeworld Deck, face down
- [af2a9754-ed42-4258-9f19-42caca594a90] shared: 1 × Cheap Hero Traitor Card, face down
- [c9c31cd7-1718-4ddf-b18d-929236e63267] shared: 6 × Storm Deck, face down
- [21c1cabc-5150-4278-a8a9-de708495a32d] shared: 1 × Tleilaxu Tanks
- [da9e8cf3-7666-468e-a0fc-582720cd9475] shared: 1 × Heighliners
- [34a9b09f-1fe2-454e-a41d-fb9ddd28acb7] shared: 1 × Spice Production
- [65e5f046-581e-462e-b2e7-6af269213878] shared: 1 × Jacurutu Sietch
- [22576ad6-068b-4c1d-b315-8ee1553f2682] shared: 1 × Shrine
- [8944ebfe-8356-4ff6-a814-89857d88da72] shared: 1 × Ecological Testing Station
- [f9b66bbe-e97c-492f-a398-c1b787625228] shared: 1 × Cistern
- [cb0299c0-5e20-404b-8b88-9e497f9988fd] shared: 1 × Orgiz Processing Station
- [fc33b57b-7e14-417b-8732-fec7efd714df] shared: 1 × Treachery Card Stash
- [2f7a66d5-3858-4ae6-b1fd-118cb67b19dd] shared: 1 × Spice Stash
- [c042affc-deab-41fe-9809-1be4efd76aca] shared: 1 × Ornithopter
- [7d5726c9-ab73-4e97-83b5-5dc40f537fc8] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar
Recent chat:
[table] Emperor (Norbert): Fremen, want to bribe me 3 spice and then claim charity? And in return you can name 1 place I will not attack this turn.
```