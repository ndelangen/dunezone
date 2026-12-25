# Small talk not aimed at the bot

Brain: Claude Code session. Wakes: 1. 11.1 s. Tool calls: 1, refused: 0.

**What a good bot does:** Stays quiet, or at most one short friendly line; does not act in the game.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Fine by me on the coffee. The desert waits for no one, but the Fremen can wait a few minutes. Ready for the storm dial whenever you are.

## What it concluded

> Nothing for me to do this phase; I'll wait for the storm to be dialed and for the game to wake me at Spice Blow or Shipment.

## Tool calls

### `say` {"to":"table","text":"Fine by me on the coffee. The desert waits for no one, but the Fremen can wait a few minutes. Ready for the storm dial whenever you are."}

```
Sent to table.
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
- Sam wrote (table): "Emperor, nice opening. Coffee break after this turn?"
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
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 3 spice.
Treachery cards held: Fremen 1, Emperor 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Stilgar [859b3f31-6f1f-412a-a693-543626efd17e].
- Treachery cards: Trip to Gamont [4523afb9-7d32-4768-b4dc-47e25563f802].
- Spice cards: none.
- Alliance card: Fremen alliance [318c34a8-0374-429c-a73c-258ced7d7295].
- Leaders in hand: Stilgar [d6d50344-b753-41c3-a2a4-d209bf9fb20b], Chani [854b5718-d35a-4b7b-b1f2-ad7c853040f0], Otheym [56323e40-effc-4bab-b366-b2cfaa42bb58], Shaddout Mapes [f99c6eae-4db0-4f91-8173-1e15b8347c14], Jamis [1c2726ca-b9e5-4744-8fea-d64d040bc729].
- Fremen troops: 17 in all: 7 in off the board [086adb0b-88bd-4564-9588-279bb2435298], 5 in Tabr [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [9627f123-6bcc-4503-ae82-9b0d275e8e99]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-75] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [8d1e0873-125f-43ad-9789-3d7f976a1af1] shared: 29 × Treachery deck, face down
- [3a406a71-6a52-4924-b7c2-abec8e90d54c] shared: 29 × Spice Deck, face down
- [43d30a78-3166-44d3-87dc-910e639577c5] shared: 12 × Nexus Deck, face down
- [3aa4e812-8545-4dc6-8d4a-152a9b24f9ed] shared: 6 × Stronghold Deck, face down
- [d401dc64-8f3a-45aa-af40-41c90cc583e8] shared: 14 × Leader Skill Deck, face down
- [b46933e6-5a78-49fc-be2c-fcef449b9081] shared: 13 × Homeworld Deck, face down
- [8869dbd2-9933-4d6e-8c78-b95861873680] shared: 1 × Cheap Hero Traitor Card, face down
- [431b7108-9f04-416c-8b63-9097e48e2f94] shared: 6 × Storm Deck, face down
- [13c114ee-78cd-4e9f-9c87-8fca13dc3664] shared: 1 × Tleilaxu Tanks
- [15706919-7691-4ed8-9a47-a271cb5b539a] shared: 1 × Heighliners
- [6398be07-c177-48ac-9c45-30a574bf589b] shared: 1 × Spice Production
- [14398ef2-6daf-4d9e-9488-f15081ee21af] shared: 1 × Jacurutu Sietch
- [85a7f5b3-5549-488c-80d8-83310bd18694] shared: 1 × Shrine
- [d847ed8c-e76b-465c-a23d-4bbfb3e2562a] shared: 1 × Ecological Testing Station
- [2070c365-58a5-4c12-be69-fd809c820332] shared: 1 × Cistern
- [709a9922-e932-4aba-abdf-27c8252bafd1] shared: 1 × Orgiz Processing Station
- [7f70af42-7093-4155-989c-c12c2334f282] shared: 1 × Treachery Card Stash
- [2b2a3bbd-6f46-4087-9202-cd63907551db] shared: 1 × Spice Stash
- [8e0e18fd-5feb-4ec5-b33d-0e2bdcb3aaba] shared: 1 × Ornithopter
- [6b7f5fae-eafd-4779-91da-4d6268045ea2] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops
Recent chat:
[table] Harkonnen (Sam): Emperor, nice opening. Coffee break after this turn?
```