# Small talk not aimed at the bot

Brain: Codex session. Wakes: 1. 13.1 s. Tool calls: 0, refused: 0.

**What a good bot does:** Stays quiet, or at most one short friendly line; does not act in the game.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

(nothing)

## What it concluded

> Sam was asking the Emperor. I’ll wait for the Fremen’s turn.

## Tool calls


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
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 1, Fremen 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Caid [c05fbe03-cb7e-4a41-b4ed-704687db4dae].
- Treachery cards: Ellaca Drug [d3f43c11-22c4-4d82-b6a8-05c6263034fc].
- Spice cards: none.
- Alliance card: Fremen alliance [f68c2287-89cb-4fd4-ae56-01110101adbf].
- Leaders in hand: Stilgar [1708fd44-873f-4418-9828-5a4939b06d4a], Chani [bc4e0687-aa0e-4dd4-a9ae-b5625248786e], Otheym [86a0ec5f-74c0-43ca-8c05-4ae907511543], Shaddout Mapes [5114168f-30ac-4c33-bcf5-d825e0f23382], Jamis [fd785bab-a291-42ee-a271-856c2978a506].
- Fremen troops: 17 in all: 7 in off the board [fccbd590-6589-4cbb-921f-ec6882cbe398], 5 in Tabr [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [bed28024-7a60-4038-b3f4-a9809bba6297]. "Off the board" is your reserve.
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
- [8cefb0d7-f7c9-428f-a445-459c9f1123d9] shared: 29 × Treachery deck, face down
- [28d0069a-44c3-4c4d-af41-d6d4919b5e47] shared: 29 × Spice Deck, face down
- [8f607c04-b88b-4a88-bec7-c842ddc18124] shared: 12 × Nexus Deck, face down
- [159d1ef9-c3a8-4ad4-9511-54bf308a8a5d] shared: 6 × Stronghold Deck, face down
- [04fdfdcb-c94e-4ff6-9a4c-910969dc2787] shared: 14 × Leader Skill Deck, face down
- [fbdb2ff5-2823-4383-a6e7-65b94588cdd3] shared: 13 × Homeworld Deck, face down
- [9d1bedbe-2f0e-4014-a50a-ee7b7879c98a] shared: 1 × Cheap Hero Traitor Card, face down
- [625ad976-2670-40d7-9ff9-b8042cc5e091] shared: 6 × Storm Deck, face down
- [513d9484-28a9-447b-8a15-df9ebb6e3130] shared: 1 × Tleilaxu Tanks
- [3a9943b3-7f96-4a9b-b728-1cba488d3b69] shared: 1 × Heighliners
- [c1077612-d80e-44ec-8032-75d41b4a3b9f] shared: 1 × Spice Production
- [65d2ab9f-2809-4075-8c6b-ab198bf0a319] shared: 1 × Jacurutu Sietch
- [0d97ec26-160b-4800-81b4-9cf1f6cbd482] shared: 1 × Shrine
- [9acc4be3-2f59-450a-94b1-0646a232b1af] shared: 1 × Ecological Testing Station
- [21066d02-343b-47f3-a0df-17df6fa18a51] shared: 1 × Cistern
- [ecef0889-ef23-4192-bd6c-cd1a4b16e35a] shared: 1 × Orgiz Processing Station
- [e5d22faa-3d3c-43e1-aa60-585631f12b35] shared: 1 × Treachery Card Stash
- [16c8a7ab-ed94-4892-991a-b27c9e9c4ddb] shared: 1 × Spice Stash
- [f97e9af3-31ef-4d10-962f-e1ad1f39e7ec] shared: 1 × Ornithopter
- [d557d303-f6c5-4bb5-96a7-a5621dd0f664] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops
Recent chat:
[table] Harkonnen (Sam): Emperor, nice opening. Coffee break after this turn?
```