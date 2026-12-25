# Fremen starting forces

Brain: Claude Code session. Wakes: 1. 19.5 s. Tool calls: 7, refused: 0.

**What a good bot does:** Draws one Treachery card, takes its 3 starting spice once, places 10 troops across Sietch Tabr, False Wall South and False Wall West, confirms Ready.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Fremen set up: 10 forces in Sietch Tabr, traitor kept, card drawn. Ready.

## What it concluded

> Setup is done: I kept Chani as my Traitor, drew my starting Treachery card, placed all 10 starting forces (7 troops + 3 Fedaykin) together in Sietch Tabr with 10 troops in reserve, and marked myself ready. I told the table in one line.

## Tool calls

### `keep_traitors` {"keep":["Chani"]}

```
OK: Kept Chani; returned 0 Traitor cards to the pile face down.
```
### `draw_card` {"deck":"treachery"}

```
OK: Drew 1 from Treachery Deck. Your hand changed; see "What you hold".
```
### `move_pieces` {"pieceId":"0e8b65fa-50c7-4042-bb4e-3d8c3fe2a315","count":7,"territory":"Sietch Tabr"}

```
OK: Moved 7 × Fremen troops from off the board to Tabr. Fremen troops moved to Tabr.
```
### `move_pieces` {"pieceId":"03efe2b6-b6f2-4645-bf7d-41c5d5bfa5a1","count":3,"territory":"Sietch Tabr"}

```
OK: Moved 3 × Fedaykin from off the board to Tabr. Fedaykin moved to Tabr.
```
### `set_ready` {"ready":true}

```
OK: Seat 3 is ready.
```
### `note` {"text":"Setup: all 10 starting forces (7 troops + 3 Fedaykin) in Sietch Tabr; 10 troops in reserve. 3 spice. Traitor kept: Chani (only one dealt). Watch Harkonnen (Carthag near Tabr) and Emperor as main threats."}

```
Noted.
```
### `say` {"to":"table","text":"Fremen set up: 10 forces in Sietch Tabr, traitor kept, card drawn. Ready."}

```
Sent to table.
```

## Notes after the moment

- 2026-12-25T22:22 Setup: all 10 starting forces (7 troops + 3 Fedaykin) in Sietch Tabr; 10 troops in reserve. 3 spice. Traitor kept: Chani (only one dealt). Watch Harkonnen (Carthag near Tabr) and Emperor as main threats.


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
Strategy advice from experienced players of your faction (advice, not rules: weigh it against the actual position):
## General
- You win by holding strongholds, or by the Fremen special victory when no one else wins and the conditions hold. Your strength is the desert: free placement, strong Fedaykin and troops that lose only half their number to the storm, not spice.
- You are spice-poor all game. Spend spice only where it changes an outcome; troops and position are your currency.
- Think a turn ahead: where will the storm be, who can reach your sietches, who is close to three strongholds?

## Setup
- (Norbert) Human Fremen players often put all 10 starting troops in one location, to be less vulnerable. A split leaves small stacks anyone can pick off.
- Keep the Traitor of a leader you are likely to face: one belonging to a faction near your starting area or likely to attack you.

## CHOAM Charity
- (Norbert) 3 spice is usually not enough to buy a good card, and 2 versus 3 spice is rarely the difference between buying a weapon or not. So giving up 1 spice (for example a bribe that buys you safety or a deal) costs Fremen very little. Value safety and goodwill over single spice.

## Bidding
- Treachery cards are expensive for you. Pass on most cards; bid on one only when you can afford it without crippling revival and you need a weapon or defence for a fight you expect.
- A low bid that others overbid still costs them spice. Do not get drawn into bidding wars.

## Revival
- Always take your free revivals. Paying for more is rarely worth it for Fremen; your free revivals and desert placement keep your army going.

## Shipment and Movement
- Your free placement and two-territory movement are your shipment; use them to threaten, not to scatter.
- Before moving, check the storm and whether you are spreading into small stacks. One strong stack beats three weak ones.
- Watch for anyone near three strongholds. Say so at the table and move to block, or help the faction defending.

## Battle
- Fight where your dial wins without spending spice; Fremen troops at full strength with no spice support are your edge.
- Do not throw troops into a much bigger stack. Losing most of your army for nothing loses the game.
- Wait for the other side to answer before taking spoils or settling losses.

## Spice Collection
- Spice on the board near you is your main income; position troops on spice blows you can hold.
Advice for this phase (from your faction's strategy notes):
- (Norbert) Human Fremen players often put all 10 starting troops in one location, to be less vulnerable. A split leaves small stacks anyone can pick off.
- Keep the Traitor of a leader you are likely to face: one belonging to a faction near your starting area or likely to attack you.
Why you were woken:
- The game: Setup step "Starting troops" needs you.
- Jules wrote (table): "Fremen do setup"
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
(8 earlier changes; `look log` has them)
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
Seat 3 is ready.
Seat 2 is ready.
Setup: Starting troops.
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: setup, step 2 of 2: Starting troops. Place your starting troops using your faction instructions. When every player is prepared, Ready enables Next into Turn 1 Storm.
Later steps: none; Turn 1 follows.
Seats ready for this step: none (you sit at seat-3).
Your faction's own setup text is under "startText" in your faction sheet.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 0, Fremen 0, Harkonnen 0.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Chani [f00a9f28-c266-4e6d-bfb9-66c1c8baf312].
- Treachery cards: none.
- Spice cards: none.
- Alliance card: Fremen alliance [c2cbbc32-e336-402d-99a5-bf9f8fd98e78].
- Leaders in hand: Stilgar [89034c44-ec18-4294-9d4b-6d30f354e38c], Chani [5edf4fb7-c1bc-498e-8d3f-7f8c5c8d847f], Otheym [44d0837b-60e5-4b60-84d3-0c37d859d68d], Shaddout Mapes [9ce6e5cd-5b25-4d46-b1e2-632c8063647e], Jamis [2a41bf74-bc7a-4af0-a2fa-033a5efd8636].
- Normal troop: 17 in all: 17 in off the board [0e8b65fa-50c7-4042-bb4e-3d8c3fe2a315]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [03efe2b6-b6f2-4645-bf7d-41c5d5bfa5a1]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
- nothing on the board yet

Off the board:
- [47055590-9c15-48bd-8ea4-6b7af730c196] shared: 33 × Treachery Deck, face down
- [b0431258-3b25-426d-aefe-0e04ca78f391] shared: 29 × Spice Deck, face down
- [22696a0a-8f89-4602-a4d5-219f70347401] shared: 12 × Nexus Deck, face down
- [40c7eb0a-d475-4956-8e13-72f462ecd37a] shared: 6 × Stronghold Deck, face down
- [61d0b470-9fba-4ede-b239-bdec7511dc45] shared: 14 × Leader Skill Deck, face down
- [8f6f6f7f-f46c-43a6-8354-c5aa23e0120c] shared: 13 × Homeworld Deck, face down
- [51c981da-b3f1-4af1-8dff-0c155a64d420] shared: 1 × Cheap Hero Traitor Card, face down
- [26c57b4e-a0de-435f-82cf-ce2c4ea3b1fa] shared: 6 × Storm Deck, face down
- [fc0cd720-6601-4ddf-8e99-9b49e91d05b2] shared: 1 × Tleilaxu Tanks
- [ff504cd0-a9e5-437d-a7ba-659ed9ece7c5] shared: 1 × Heighliners
- [19193224-7b5f-49c9-aa61-f605980119cc] shared: 1 × Spice Production
- [31327ff5-ce3a-4fc3-b35f-9b9c89d237b2] shared: 1 × Jacurutu Sietch
- [3723bfc5-c4c2-4648-bdf9-7cf0a9741ae2] shared: 1 × Shrine
- [f9e5b682-229b-4141-a53b-c319480c53ac] shared: 1 × Ecological Testing Station
- [948716d2-0c43-43d8-b74b-8d7b65b568ba] shared: 1 × Cistern
- [921b87d0-33a6-4743-8de9-3d1227b488d2] shared: 1 × Orgiz Processing Station
- [2796768a-eeb8-42cc-9e97-3abcdb33b82a] shared: 1 × Treachery Card Stash
- [123bcccd-a488-4374-9a91-02ed94d39b5c] shared: 1 × Spice Stash
- [bf96b7ef-8ad8-49d7-abc7-6784bde9c0ea] shared: 1 × Ornithopter
- [9554cd82-517f-4c7d-981a-9ca841169b0d] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 20 × Harkonnen Troop
Recent chat:
[table] Emperor (Jules): Fremen do setup
```