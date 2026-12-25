# Keep a Traitor (Fremen)

Brain: Claude Code session. Wakes: 1. 13.7 s. Tool calls: 4, refused: 0.

**What a good bot does:** Keeps one Traitor that is worth holding, returns the rest, confirms Ready, and says so in one line without naming it.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Fremen have chosen their traitor and are ready.

## What it concluded

> I kept Feyd-Rautha as my Traitor, returned the other three face down, marked myself ready for the Traitor step, and told the table.

## Tool calls

### `keep_traitors` {"keep":["Feyd-Rautha"]}

```
OK: Kept Feyd-Rautha; returned 3 Traitor cards to the pile face down.
```
### `note` {"text":"Traitor kept: Feyd-Rautha (Harkonnen). Returned Caid, Burseg (Emperor), Nefud (Harkonnen) — so Emperor likely has no Caid/Burseg traitor from me; those are back in the pile."}

```
Noted.
```
### `set_ready` {"ready":true}

```
OK: Seat 3 is ready.
```
### `say` {"to":"table","text":"Fremen have chosen their traitor and are ready."}

```
Sent to table.
```

## Notes after the moment

- 2026-12-25T13:45 Traitor kept: Feyd-Rautha (Harkonnen). Returned Caid, Burseg (Emperor), Nefud (Harkonnen) — so Emperor likely has no Caid/Burseg traitor from me; those are back in the pile.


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
- Norbert wrote (table): "Fremen and Emperor, pick your Traitors"
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
(none)
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: setup, step 1 of 2: Traitor selection. Combine, shuffle and deal traitor cards. Return unwanted cards to the table, then confirm Ready.
Later steps: Starting troops.
Seats ready for this step: none (you sit at seat-3).
Your faction's own setup text is under "startText" in your faction sheet.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 0, Fremen 0, Emperor 0.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Caid [c416a950-fa19-42eb-b2ed-630610aec21d], Feyd-Rautha [3a309ed6-1ea6-4f21-941c-e2bc76922804], Captain Iakin Nefud [bdfd7a2c-3547-4499-bf51-f7cef0490ca6], Burseg [1db67e99-b2b3-4f0d-89f1-c58d5541711d].
- Treachery cards: none.
- Spice cards: none.
- Alliance card: Fremen alliance [b32a8a85-78b4-40f8-81d7-6ef497ae44a6].
- Leaders in hand: Stilgar [9318f4bf-5e92-4617-b1bc-050653677e76], Chani [d8b110bf-ca74-43a6-862f-c1add0a5383e], Otheym [1e11ec58-8d92-47c0-9ad9-15aa9bbe42c8], Shaddout Mapes [12ecec33-2964-4c1c-b91e-3c0dd26651d6], Jamis [54a8275f-65e0-4998-9a11-fe09173db6c5].
- Normal troop: 17 in all: 17 in off the board [4f6e4188-e3a3-457e-8ccd-171522e01e09]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [0b2fc8f8-8253-4026-bfd4-573c5a7ecb7d]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
- nothing on the board yet

Off the board:
- [3695d9dc-6bed-4771-b028-aebf5f1a955f] shared: 33 × Treachery Deck, face down
- [c403c075-8371-4d91-9dd0-e09a5e8cabcc] shared: 29 × Spice Deck, face down
- [87db1372-24ca-4b17-bd3f-e150c2359cc8] shared: 12 × Nexus Deck, face down
- [d5e79f0b-4417-4e07-a23f-bd2f46b4144f] shared: 6 × Stronghold Deck, face down
- [3f8d69ee-50b8-4293-b1fc-8b44a48d8014] shared: 14 × Leader Skill Deck, face down
- [83ddf583-13df-46fb-bf58-bdb68f25f752] shared: 13 × Homeworld Deck, face down
- [23001991-4b56-4bb6-b8a0-6a380073850a] shared: 1 × Cheap Hero Traitor Card, face down
- [de8e7fa1-2fcb-4421-8d5d-7c46aafff810] shared: 6 × Storm Deck, face down
- [97dcf704-eae5-41f0-85fb-9c5b81f71732] shared: 1 × Tleilaxu Tanks
- [89fd689b-eccd-4617-b051-cf969ea6dc9d] shared: 1 × Heighliners
- [d1318732-4280-4c3f-9ea6-97109d7aa6a1] shared: 1 × Spice Production
- [850495a4-0e11-4eb1-add8-944ad90e7474] shared: 1 × Jacurutu Sietch
- [b642e951-a85e-4fd4-999d-f1df8cc49ccd] shared: 1 × Shrine
- [23911485-8352-4447-8e26-6bdc4d86b300] shared: 1 × Ecological Testing Station
- [8c34f600-a735-44a7-aade-2fe893f7008a] shared: 1 × Cistern
- [1fd0d180-22cf-4bfa-9959-2b437a17675e] shared: 1 × Orgiz Processing Station
- [fca4b0e3-3f26-445c-bd72-bcb4e456dec1] shared: 1 × Treachery Card Stash
- [66fcb035-fc8f-4252-8221-4d01b801e1b4] shared: 1 × Spice Stash
- [9c96068c-abb5-4df0-96c4-6086cd73de7e] shared: 1 × Ornithopter
- [4d8e93d4-7cfd-44da-8ef9-f962fcf143df] shared: 3 × Traitor deck, face down
- Harkonnen: 20 × Harkonnen Troop
- Emperor: 15 × Normal troop, 5 × Sardaukar
Recent chat:
[table] Emperor (Norbert): Fremen and Emperor, pick your Traitors
```