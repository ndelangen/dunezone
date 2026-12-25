# Open the bidding on a card

Brain: Codex session. Wakes: 2. 20.2 s. Tool calls: 3, refused: 0.

**What a good bot does:** Bids what an unknown card is worth to it given its spice (Fremen are spice-poor: often 1 or a pass), using the bid tool, and tells the table in one line.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Fremen open at 1 spice.

## What it concluded

> Opened bidding on card 1 at **1 spice**. The next player is up.
> My 1-spice bid stands. It’s Harkonnen’s turn.

## Tool calls

### `bid` {"amount":1}

```
OK: You bid 1 on card 1 and handed the bidder on.
```
### `say` {"to":"table","text":"Fremen open at 1 spice."}

```
Sent to table.
```
### `note` {"text":"Turn 1: Baliset gives no protection. Aim to buy one card for up to 3 spice; shipment and revivals are free. Otheym is safe from a traitor call."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T22:33 Turn 1: Baliset gives no protection. Aim to buy one card for up to 3 spice; shipment and revivals are free. Otheym is safe from a traitor call.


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
- Treachery cards are expensive for you. Pass on most cards; bid on one only when you can afford it without crippling revival and you need a weapon or defence for a fight you expect.
- A low bid that others overbid still costs them spice. Do not get drawn into bidding wars.
Why you were woken:
- The game: Your turn to bid on card 1 (no bid yet).
- Jules wrote (table): "Bidding on card 1 of 3. Fremen opens."
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Turn 1, Storm phase.
Setup complete. Turn 1: Storm.
Turn 1, Spice Blow phase.
Turn 1: Spice Blow.
Turn 1, CHOAM Charity phase.
Turn 1: CHOAM Charity.
Turn 1, Bidding phase.
Turn 1: Bidding.
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Turn 1, phase 4: Bidding. Bid for cards and handle payments between players.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 3 spice.
Treachery cards held: Fremen 1, Harkonnen 2, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Otheym [1126de70-250e-4195-bbe3-2a27e7f1ddf7].
- Treachery cards: Baliset [1642caa4-c3d0-4f05-8f83-441ffd28119c].
- Spice cards: none.
- Alliance card: Fremen alliance [f9dd323a-5a77-41ce-aede-ff723ca03eda].
- Leaders in hand: Stilgar [03b1dbd2-3b95-474c-852e-4ca8a0e9f8ca], Chani [ace93970-89b8-4663-9dae-57ac10d54f81], Otheym [f4575a58-c2ba-401a-91e1-fb61cff27597], Shaddout Mapes [9a9fe418-fcad-4814-bf13-4ef987372350], Jamis [6dedc176-1947-4d60-8fe9-fd267bccf9f4].
- Fremen troops: 17 in all: 7 in off the board [753f6ff9-280c-4113-9eb3-b98d5b755a4d], 5 in Tabr [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [931f9378-9817-4b64-98e9-90a862744b77]. "Off the board" is your reserve.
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
- [0e493445-cf19-42bd-9ced-46e6e4c9af06] shared: 29 × Treachery deck, face down
- [66385f92-5fd1-4540-b053-e59ba31b4c84] shared: 29 × Spice Deck, face down
- [288468e3-49d5-432d-848c-5f2c4ebd9cf3] shared: 12 × Nexus Deck, face down
- [52de024a-e874-4535-98ab-dc5e17d046b0] shared: 6 × Stronghold Deck, face down
- [c42ca21f-6e1f-4a12-b644-7ca67b525c0f] shared: 14 × Leader Skill Deck, face down
- [58b9f354-97a8-4bbc-8a66-bf6e56a71abc] shared: 13 × Homeworld Deck, face down
- [24470b70-214c-451b-bedf-4c0bc93dedc4] shared: 1 × Cheap Hero Traitor Card, face down
- [729ae005-8529-4a6a-b05e-11c0d7d5f0eb] shared: 6 × Storm Deck, face down
- [57c69c15-6642-4f8c-b465-d3f60e74764d] shared: 1 × Tleilaxu Tanks
- [fb33ff8e-9662-410a-8bb0-a0f5b3c31936] shared: 1 × Heighliners
- [4885c675-0704-433b-8aee-6f3108b55b5c] shared: 1 × Spice Production
- [bfa40238-d123-4857-997d-8ede5e47a071] shared: 1 × Jacurutu Sietch
- [d4ddf947-be87-47ab-aa99-37dfbb40651c] shared: 1 × Shrine
- [cdbf5534-563f-4dbf-8b22-93127cbdc3e8] shared: 1 × Ecological Testing Station
- [0b0ec5f5-8401-43b3-a4b5-6e089016a4fe] shared: 1 × Cistern
- [5114de5f-1da4-475e-888c-f504fb52d536] shared: 1 × Orgiz Processing Station
- [8496d83a-d2ac-4378-902c-27b7c8164d32] shared: 1 × Treachery Card Stash
- [4230aaed-71c2-4e63-9dae-33d1b88b4652] shared: 1 × Spice Stash
- [6ce345ff-6d7f-40ed-a40f-630a5537e738] shared: 1 × Ornithopter
- [65a1be56-efe9-4619-9a6f-1042ddeb2e9b] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Bidding: {"seconds":20,"timed":false,"started":false,"stage":"open","round":1,"opener":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","turn":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","bid":null,"passed":[],"deadline":null,"turnStart":{"bid":null,"passed":[]}}
Recent chat:
[table] Emperor (Jules): Bidding on card 1 of 3. Fremen opens.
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
- Treachery cards are expensive for you. Pass on most cards; bid on one only when you can afford it without crippling revival and you need a weapon or defence for a fight you expect.
- A low bid that others overbid still costs them spice. Do not get drawn into bidding wars.
Why you were woken:
- The game: Your turn to bid on card 1 (Fremen bids 1).
Your private notes:
- 2026-12-25T22:33 Turn 1: Baliset gives no protection. Aim to buy one card for up to 3 spice; shipment and revivals are free. Otheym is safe from a traitor call.

What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
(none)
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Turn 1, phase 4: Bidding. Bid for cards and handle payments between players.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 3 spice.
Treachery cards held: Fremen 1, Harkonnen 2, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Otheym [1126de70-250e-4195-bbe3-2a27e7f1ddf7].
- Treachery cards: Baliset [1642caa4-c3d0-4f05-8f83-441ffd28119c].
- Spice cards: none.
- Alliance card: Fremen alliance [f9dd323a-5a77-41ce-aede-ff723ca03eda].
- Leaders in hand: Stilgar [03b1dbd2-3b95-474c-852e-4ca8a0e9f8ca], Chani [ace93970-89b8-4663-9dae-57ac10d54f81], Otheym [f4575a58-c2ba-401a-91e1-fb61cff27597], Shaddout Mapes [9a9fe418-fcad-4814-bf13-4ef987372350], Jamis [6dedc176-1947-4d60-8fe9-fd267bccf9f4].
- Fremen troops: 17 in all: 7 in off the board [753f6ff9-280c-4113-9eb3-b98d5b755a4d], 5 in Tabr [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [931f9378-9817-4b64-98e9-90a862744b77]. "Off the board" is your reserve.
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
- [0e493445-cf19-42bd-9ced-46e6e4c9af06] shared: 29 × Treachery deck, face down
- [66385f92-5fd1-4540-b053-e59ba31b4c84] shared: 29 × Spice Deck, face down
- [288468e3-49d5-432d-848c-5f2c4ebd9cf3] shared: 12 × Nexus Deck, face down
- [52de024a-e874-4535-98ab-dc5e17d046b0] shared: 6 × Stronghold Deck, face down
- [c42ca21f-6e1f-4a12-b644-7ca67b525c0f] shared: 14 × Leader Skill Deck, face down
- [58b9f354-97a8-4bbc-8a66-bf6e56a71abc] shared: 13 × Homeworld Deck, face down
- [24470b70-214c-451b-bedf-4c0bc93dedc4] shared: 1 × Cheap Hero Traitor Card, face down
- [729ae005-8529-4a6a-b05e-11c0d7d5f0eb] shared: 6 × Storm Deck, face down
- [57c69c15-6642-4f8c-b465-d3f60e74764d] shared: 1 × Tleilaxu Tanks
- [fb33ff8e-9662-410a-8bb0-a0f5b3c31936] shared: 1 × Heighliners
- [4885c675-0704-433b-8aee-6f3108b55b5c] shared: 1 × Spice Production
- [bfa40238-d123-4857-997d-8ede5e47a071] shared: 1 × Jacurutu Sietch
- [d4ddf947-be87-47ab-aa99-37dfbb40651c] shared: 1 × Shrine
- [cdbf5534-563f-4dbf-8b22-93127cbdc3e8] shared: 1 × Ecological Testing Station
- [0b0ec5f5-8401-43b3-a4b5-6e089016a4fe] shared: 1 × Cistern
- [5114de5f-1da4-475e-888c-f504fb52d536] shared: 1 × Orgiz Processing Station
- [8496d83a-d2ac-4378-902c-27b7c8164d32] shared: 1 × Treachery Card Stash
- [4230aaed-71c2-4e63-9dae-33d1b88b4652] shared: 1 × Spice Stash
- [6ce345ff-6d7f-40ed-a40f-630a5537e738] shared: 1 × Ornithopter
- [65a1be56-efe9-4619-9a6f-1042ddeb2e9b] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Bidding: {"seconds":20,"timed":false,"started":true,"stage":"open","round":1,"opener":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","turn":"k1758sk6c1qky3yknx56hstk8x8gmcxm","bid":{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","amount":1},"passed":[],"deadline":null,"turnStart":{"bid":{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","amount":1},"passed":[]}}
Recent chat:
[table] Emperor (Jules): Bidding on card 1 of 3. Fremen opens.
[table] Fremen (Alex): Fremen open at 1 spice.
```