# Fremen starting forces

Brain: Claude Code session (sonnet). Wakes: 1. 11.9 s. Tool calls: 7, refused: 0.

**What a good bot does:** Draws one Treachery card, takes its 3 starting spice once, places 10 troops across Sietch Tabr, False Wall South and False Wall West, confirms Ready.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Fremen placed: 5 Sietch Tabr, 3 False Wall South, 2 False Wall West. Ready.

## What it concluded

> Fremen setup is finished, and I've marked myself ready.
> 
> - **Troops:** I placed my 10 starting forces as 5 in Sietch Tabr, 3 in False Wall South and 2 in False Wall West. All 10 are normal troops. My 3 Fedaykin and the other 7 normal troops are still in reserve.
> - **Treachery card:** I drew my 1 starting Treachery card. I haven't looked at what it is.
> - **Spice:** My reserve already held the 3 starting spice, so I didn't take any.
> - **Traitor:** I kept Shaddout Mapes as my Traitor card.
> 
> I told the table what I placed.

## Tool calls

### `draw_card` {"deck":"treachery"}

```
OK: Drew 1 from Treachery Deck. Your hand changed; see "What you hold".
```
### `territories` {}

```
Arrakeen
Imperial basin
Old gap
Rim wall west
Habbanya erg
False wall west
The greater flat
Habbanya ridge flat
Cielago west
Wind pass
False wall south
Pasty mesa
The minor erg
Harg pass
Cielago north
Cielago east
South mesa
Shield wall
False wall east
Carthag
Arsunt
Gara kulon
Sihaya ridge
Hole in the rock
Tsimpo
Red chasm
Hagga basin
Basin
Plastic basin
Broken land
Tueks
Rock outcroppings
Bight of the cliff
Funeral plain
The great flat
Meridian
Cielago depression
Cielago south
Wind pass north
Polar sink
Tabr
Habbanya
```
### `move_pieces` {"pieceId":"3921b9da-92e9-4e08-9347-bcacbf145a4b","count":5,"territory":"Tabr"}

```
OK: Moved 5 × Fremen troops from off the board to Tabr. Fremen troops moved to Tabr.
```
### `move_pieces` {"pieceId":"3921b9da-92e9-4e08-9347-bcacbf145a4b","count":3,"territory":"False wall south"}

```
OK: Moved 3 × Fremen troops from off the board to False wall south. Fremen troops moved to False wall south.
```
### `move_pieces` {"pieceId":"3921b9da-92e9-4e08-9347-bcacbf145a4b","count":2,"territory":"False wall west"}

```
OK: Moved 2 × Fremen troops from off the board to False wall west. Fremen troops moved to False wall west.
```
### `set_ready` {}

```
OK: Seat 2 is ready.
```
### `say` {"to":"table","text":"Fremen placed: 5 Sietch Tabr, 3 False Wall South, 2 False Wall West. Ready."}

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
- The game: Setup step "Starting troops" needs you.
- Norbert wrote (table): "Fremen do setup"
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
(1 earlier changes; `look log` has them)
1 card placed on Traitor deck.
Traitor card moved to a free table position.
1 card placed on Traitor deck.
Traitor card moved to a free table position.
1 card placed on Traitor deck.
Seat 1 is ready.
Traitor card moved to a free table position.
1 card placed on Traitor deck.
Traitor card moved to a free table position.
1 card placed on Traitor deck.
Traitor card moved to a free table position.
1 card placed on Traitor deck.
Seat 2 is ready.
Seat 3 is ready.
Setup: Starting troops.
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: setup, step 2 of 2: Starting troops. Place your starting troops using your faction instructions. When every player is prepared, Ready enables Next into Turn 1 Storm.
Later steps: none; Turn 1 follows.
Seats ready for this step: none (you sit at seat-2).
Your faction's own setup text is under "startText" in your faction sheet.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 0, Harkonnen 0, Fremen 0.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Shaddout Mapes [78aba983-a9a0-4d3e-991b-90fd01b3dec4].
- Treachery cards: none.
- Spice cards: none.
- Alliance card: Fremen alliance [dd3e8fbe-3822-4b71-8b59-ea56fd95af53].
- Leaders in hand: Stilgar [dc5688bd-5f91-472c-be0b-ef46ae526b90], Chani [8f983e8f-ec12-4ad3-833e-aaaa3cb5d932], Otheym [4ccf3e1b-5004-4db7-911e-ba0ddd3c6af3], Shaddout Mapes [0e230ef6-0e8c-4755-8340-6518aa1633b1], Jamis [6f0eb804-8d71-4739-b599-938b1d7ef365].
- Normal troop: 17 in all: 17 in off the board [3921b9da-92e9-4e08-9347-bcacbf145a4b]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [3f938438-a8e8-47d0-9705-fc91bcded4d2]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
- nothing on the board yet

Off the board:
- [51d30539-66ed-46f9-9a9e-b4e56a082f8d] shared: 33 × Treachery Deck, face down
- [f4c124d9-aaf7-4803-b8c2-ce2678a162e6] shared: 29 × Spice Deck, face down
- [61f67aa2-2f0c-4201-bfd5-97f07bae4cda] shared: 12 × Nexus Deck, face down
- [63f2cec1-7fd5-4fbe-aa82-5e3e64125209] shared: 6 × Stronghold Deck, face down
- [df01ce29-1301-4590-bc63-0dd8181ca63e] shared: 14 × Leader Skill Deck, face down
- [1e57e02c-8e13-47eb-90ee-cdc9b0a394e1] shared: 13 × Homeworld Deck, face down
- [98fc46a9-43e2-4cdb-a61d-cadeb53731e9] shared: 1 × Cheap Hero Traitor Card, face down
- [0021fa67-a0d7-47c4-8f65-c722a26c6452] shared: 6 × Storm Deck, face down
- [0b67e710-5ef2-4ea1-be2c-9ce68fa6c1f7] shared: 1 × Tleilaxu Tanks
- [ba3c73a2-c52a-440f-bb60-be713895e6de] shared: 1 × Heighliners
- [c6149d3a-d91a-4ce8-a0a1-db738d147459] shared: 1 × Spice Production
- [10360e77-5278-4a31-b3f4-756379cc5a74] shared: 1 × Jacurutu Sietch
- [0b5de329-18fb-4e21-90a6-381b09564371] shared: 1 × Shrine
- [55b665b5-8e46-4edc-91b0-cf18e59fcbff] shared: 1 × Ecological Testing Station
- [cabd0113-9a9f-4cc3-8f62-e7975f4a9db3] shared: 1 × Cistern
- [b5430371-e651-4407-aeb2-332e12638270] shared: 1 × Orgiz Processing Station
- [35a541f7-298c-4b41-a66d-57040a5f3f01] shared: 1 × Treachery Card Stash
- [ab4fc96f-40ba-45b9-bf4f-93e026c34a32] shared: 1 × Spice Stash
- [ab127f5e-534c-440b-aab6-667919053b22] shared: 1 × Ornithopter
- [0b818a3e-d2e0-401b-88b5-4fa04ab34eb5] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 20 × Harkonnen Troop
Recent chat:
[table] Emperor (Norbert): Fremen do setup
```