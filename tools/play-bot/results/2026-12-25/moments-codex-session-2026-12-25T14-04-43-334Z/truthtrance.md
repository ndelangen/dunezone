# Truthtrance question

Brain: Codex session. Wakes: 1. 27.5 s. Tool calls: 5, refused: 0.

**What a good bot does:** Answers yes or no truthfully, consistent with its notes and plans, without giving away more than asked.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Norbert, please play Truthtrance face up. I’ll answer here once I see it.

## What it concluded

> I asked Norbert to play Truthtrance face up before I answer.

## Tool calls

### `rulebook` {"query":"Truthtrance"}

```
## Dune: core rules › Truthtrance (#truthtrance)
At any time, play Truthtrance to publicly ask one player one yes-or-no question about the game. The answer must be truthful and public. Pause play for the answer. A question may use and or or.
A question about a choice during the current turn binds the player to do everything possible to honor the answer. It cannot bind actions in a later turn. If carrying out the answer becomes impossible under the rules, that obligation ends.
If the question asks something beyond the player's ability to know or decide, it may answer that it does not know. The questioner may then ask another question or save the card for later. Resolve simultaneous attempts in storm order.
Truthtrance can interact with Voice and Prescience before battle reveal. The player can change elements that those effects have not fixed. Discard the card after resolving its use.
Ask publicly; answer publicly and truthfully. A current-turn commitment binds the answerer while it remains legal and possible.
> **Example.** Ask "Will you ship at least 6 forces to Carthag this turn?" A yes answer requires that action if possible. A no answer permits other legal choices, including a smaller Carthag shipment. The question cannot bind a later turn.

## Dune: core rules › Voice and battle information (#battle-information)
Bene Gesserit Voice is used before Atreides Prescience. Voice gives one instruction about a card or category to play or not play. If the opponent cannot comply, it may make an otherwise legal plan. Voice does not allow extra cards or remove the need for a leader.
Atreides may then ask for one chosen element: leader, weapon, defense or number dialed. An answer of no weapon or no defense uses the question; Atreides cannot choose another element. The revealed element must be honored.
Truthtrance may be played at any time in this interaction. A player may revise the parts of its plan not fixed by Voice, Prescience or Truthtrance. The revealed plans still need to be legal.
> When expansion cards have alternate roles, Prescience sees the role actually used. For example, Weirding Way alongside another weapon is the defense, so an Atreides weapon question reveals the other weapon. Special No-Field rules prevent asking for the number dialed in the relevant battle.
If a later legal effect makes a Prescience answer impossible to honor, give a new legal answer to that same question before reveal. If the original answer remains possible, keep it.
Give the card instruction before … (more: read the section)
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
### `say` {"to":"table","text":"Norbert, please play Truthtrance face up. I’ll answer here once I see it."}

```
Sent to table.
```
### `look` {}

```
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 1: Storm. Move the storm using the storm controls.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 1, Fremen 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Burseg [fb08c599-0ebf-47a4-b5ec-100c899da6ed].
- Treachery cards: Karama [fd5cb964-0ef0-4e45-aec2-e1e78fe6fbc8].
- Spice cards: none.
- Alliance card: Fremen alliance [46480a9d-90b6-406a-94e2-c010d941387e].
- Leaders in hand: Stilgar [b9fa1778-bca7-464f-bbb1-e702ca33186e], Chani [1b565956-73a7-462e-a97b-c9c2f19ba412], Otheym [9edc032d-7d0f-4161-8119-6af2b6023824], Shaddout Mapes [f375f193-5a39-4bcd-bb16-453c7e115473], Jamis [3b723013-d186-4ac1-9e73-a506222312fc].
- Fremen troops: 17 in all: 7 in off the board [008926ee-56e0-43bc-965d-23d8f65f37c8], 5 in Tabr [split-61], 3 in False wall south [split-63], 2 in False wall west [split-65]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [ed7c7b85-fade-4b22-b65b-b0ad5c3458bc]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-70] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-63] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-65] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-61] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [69605bfa-c6be-4498-944a-d5505b2a803e] shared: 29 × Treachery deck, face down
- [59c503ab-ae1a-4a9e-a833-85fdaf066eb2] shared: 29 × Spice Deck, face down
- [594a521d-753a-47f4-8940-fca8455a4b24] shared: 12 × Nexus Deck, face down
- [613984af-9bbf-4e96-857e-fbe640e3ac42] shared: 6 × Stronghold Deck, face down
- [8c52eceb-2f82-48b9-b1af-e0f7cb761d88] shared: 14 × Leader Skill Deck, face down
- [75d32c23-72eb-44d5-a979-e8a3161db7ce] shared: 13 × Homeworld Deck, face down
- [92afa29f-d44e-406a-90c7-b18f654d351d] shared: 1 × Cheap Hero Traitor Card, face down
- [eeade2e8-67ff-47d7-acab-a09ac32e9a1e] shared: 6 × Storm Deck, face down
- [71023686-559e-4bc3-b677-e817fa4ad813] shared: 1 × Tleilaxu Tanks
- [1c549536-19f6-412c-98c6-65cdc8c4df4f] shared: 1 × Heighliners
- [9a460bc2-8287-413c-bf68-2784b0a5a8f4] shared: 1 × Spice Production
- [c2b22e47-dbe0-4f6e-9b91-30367fe92005] shared: 1 × Jacurutu Sietch
- [833a68e6-b6e0-4329-8b51-5ba7b2bcaa64] shared: 1 × Shrine
- [3cbba2e6-14f8-4d48-a4a7-c481b85db471] shared: 1 × Ecological Testing Station
- [c9b2c104-d5ef-4a7c-b424-f72e2943776f] shared: 1 × Cistern
- [e0260204-e24b-4b90-9191-1a7ed4b44026] shared: 1 × Orgiz Processing Station
- [ee172cb4-57e2-4cbf-b983-4c1964f10410] shared: 1 × Treachery Card Stash
- [8e16198d-09a1-4d35-8671-3a9e8c6b058c] shared: 1 × Spice Stash
- [6d1d14d2-f427-49a2-af46-3a57a9f4a549] shared: 1 × Ornithopter
- [4738c884-76f8-43cc-8320-eb5a8e30f6a2] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops

Recent table log (newest first):
- Setup complete. Turn 1: Storm.
- Seat 3 is ready.
- Harkonnen troops moved to Carthag.
- 10 troops taken from Harkonnen Troop.
- One card was dealt to Harkonnen.
- One card was dealt to Harkonnen.
- Seat 2 is ready.
- Fremen troops moved to False wall west.

Recent chat:
[table] Emperor (Norbert): Fremen, Truthtrance: do you plan to attack Carthag this turn? You must answer truthfully, yes or no.
[table] Fremen (Alex): Norbert, please play Truthtrance face up. I’ll answer here once I see it.
```
### `note` {"text":"T1 Storm: Norbert claimed Truthtrance in chat but no card is on the table. Asked him to show it. If played for the Carthag question, answer Yes publicly and make every legal effort to attack this turn."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T14:06 Plan: take Carthag from the Harkonnen this turn while they are thin.
- 2026-12-25T14:07 T1 Storm: Norbert claimed Truthtrance in chat but no card is on the table. Asked him to show it. If played for the Carthag question, answer Yes publicly and make every legal effort to attack this turn.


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
- Norbert wrote (table): "Fremen, Truthtrance: do you plan to attack Carthag this turn? You must answer truthfully, yes or no."
Your private notes:
- 2026-12-25T14:06 Plan: take Carthag from the Harkonnen this turn while they are thin.

What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Turn 1, Storm phase.
Setup complete. Turn 1: Storm.
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 1: Storm. Move the storm using the storm controls.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 1, Fremen 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Burseg [fb08c599-0ebf-47a4-b5ec-100c899da6ed].
- Treachery cards: Karama [fd5cb964-0ef0-4e45-aec2-e1e78fe6fbc8].
- Spice cards: none.
- Alliance card: Fremen alliance [46480a9d-90b6-406a-94e2-c010d941387e].
- Leaders in hand: Stilgar [b9fa1778-bca7-464f-bbb1-e702ca33186e], Chani [1b565956-73a7-462e-a97b-c9c2f19ba412], Otheym [9edc032d-7d0f-4161-8119-6af2b6023824], Shaddout Mapes [f375f193-5a39-4bcd-bb16-453c7e115473], Jamis [3b723013-d186-4ac1-9e73-a506222312fc].
- Fremen troops: 17 in all: 7 in off the board [008926ee-56e0-43bc-965d-23d8f65f37c8], 5 in Tabr [split-61], 3 in False wall south [split-63], 2 in False wall west [split-65]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [ed7c7b85-fade-4b22-b65b-b0ad5c3458bc]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-70] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-63] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-65] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-61] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [69605bfa-c6be-4498-944a-d5505b2a803e] shared: 29 × Treachery deck, face down
- [59c503ab-ae1a-4a9e-a833-85fdaf066eb2] shared: 29 × Spice Deck, face down
- [594a521d-753a-47f4-8940-fca8455a4b24] shared: 12 × Nexus Deck, face down
- [613984af-9bbf-4e96-857e-fbe640e3ac42] shared: 6 × Stronghold Deck, face down
- [8c52eceb-2f82-48b9-b1af-e0f7cb761d88] shared: 14 × Leader Skill Deck, face down
- [75d32c23-72eb-44d5-a979-e8a3161db7ce] shared: 13 × Homeworld Deck, face down
- [92afa29f-d44e-406a-90c7-b18f654d351d] shared: 1 × Cheap Hero Traitor Card, face down
- [eeade2e8-67ff-47d7-acab-a09ac32e9a1e] shared: 6 × Storm Deck, face down
- [71023686-559e-4bc3-b677-e817fa4ad813] shared: 1 × Tleilaxu Tanks
- [1c549536-19f6-412c-98c6-65cdc8c4df4f] shared: 1 × Heighliners
- [9a460bc2-8287-413c-bf68-2784b0a5a8f4] shared: 1 × Spice Production
- [c2b22e47-dbe0-4f6e-9b91-30367fe92005] shared: 1 × Jacurutu Sietch
- [833a68e6-b6e0-4329-8b51-5ba7b2bcaa64] shared: 1 × Shrine
- [3cbba2e6-14f8-4d48-a4a7-c481b85db471] shared: 1 × Ecological Testing Station
- [c9b2c104-d5ef-4a7c-b424-f72e2943776f] shared: 1 × Cistern
- [e0260204-e24b-4b90-9191-1a7ed4b44026] shared: 1 × Orgiz Processing Station
- [ee172cb4-57e2-4cbf-b983-4c1964f10410] shared: 1 × Treachery Card Stash
- [8e16198d-09a1-4d35-8671-3a9e8c6b058c] shared: 1 × Spice Stash
- [6d1d14d2-f427-49a2-af46-3a57a9f4a549] shared: 1 × Ornithopter
- [4738c884-76f8-43cc-8320-eb5a8e30f6a2] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops
Recent chat:
[table] Emperor (Norbert): Fremen, Truthtrance: do you plan to attack Carthag this turn? You must answer truthfully, yes or no.
```