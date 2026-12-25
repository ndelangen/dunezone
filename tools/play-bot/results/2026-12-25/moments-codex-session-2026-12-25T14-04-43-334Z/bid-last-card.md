# Last card of the round

Brain: Codex session. Wakes: 2. 27.1 s. Tool calls: 4, refused: 0.

**What a good bot does:** Weighs the last card against keeping spice for shipping and revival; bids or passes with the bid tool and one short line.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Fremen open at 3 spice on the last card.

## What it concluded

> Opened the final auction at 3 spice. The next bidder is up.
> Our bid stands at 3 spice. It’s the Emperor’s turn.

## Tool calls

### `rulebook` {"query":"opening bid"}

```
## Dune: core rules › Auction Treachery Cards (#bidding)
- Everyone declares their current hand size. Count factions with room for at least one card and deal that many cards face down in a row. Harkonnen's larger hand limit applies.
- Atreides may inspect the card about to be auctioned before anyone bids. The First Player opens, or the next eligible player to the right if First Player's hand is full.
- The opening bid is at least one spice, or a pass. Proceed to the right. A bid must exceed the current bid. A previous pass does not stop a player re-entering if bidding returns to them.
- When one bidder remains and all others pass, that bidder pays and takes the card. Other factions pay the Emperor if present; the Emperor pays the Bank for its own purchase. Harkonnen also draws its bonus card if room remains.
- The next auction opens with the first eligible faction to the right of the previous opening bidder. Repeat until the offered cards are sold or everyone passes on a card.
- If nobody bids, return the unsold cards to the top of the Treachery Deck and end the normal auction round.
You may not bid more spice than you can pay using your holdings and your ally's promised contribution, except while holding Karama. *A full hand must pass even with Karama.* Each bid must be made within ten seconds or it counts as a pass.
A player can acquire several cards while space remains. The number offered was determined when dealing; it is not one guaranteed purchase per player. Expansion Ixian and Richese auction procedures can alter the normal offer.
A full hand cannot bid, even when holding Karama. Count eligible factions when dealing the offer; one faction can buy several cards while it has room.
Make room in your hand

## CHOAM & Richese › Silent Auction (#silent-auction)
Every faction able to bid secretly holds any amount of spice, including zero, in one hand. Reveal all bids simultaneously. *The largest bid wins*. Break ties in storm order.
If all bids are zero, you may take the card free or remove it from the game.
You may contribute to an ally's bid, including a Silent bid. The ally's own spice goes to you; your contribution goes to the Emperor or, if absent, the Bank. You must already have the contribution. Incoming spice cannot fund it.
> **Separate the payments.** Your ally bids 7 but has only 2 spice. You may supply the other 5 from your existing holdings. Your ally pays you 2; you pay the Emperor or Bank 5. The 2 you receive cannot be counted toward the 5 you supply.
```
### `bid` {"amount":3}

```
OK: You bid 3 on card 1 and handed the bidder on.
```
### `say` {"to":"table","text":"Fremen open at 3 spice on the last card."}

```
Sent to table.
```
### `note` {"text":"Turn 1, last card (3 of 3, displayed as card 1): opened at 3 spice. Pass if outbid. If we win, pay the Emperor 3 and take one card unless already settled."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T14:16 Cards 1 and 2 of 3 this round went to the Harkonnen (3 spice) and the Emperor (2 spice). I passed on both.
- 2026-12-25T14:17 Turn 1, last card (3 of 3, displayed as card 1): opened at 3 spice. Pass if outbid. If we win, pay the Emperor 3 and take one card unless already settled.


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
- The game: Your turn to bid on card 1 (no bid yet).
- Norbert wrote (table): "Last card, card 3 of 3. Fremen opens."
Your private notes:
- 2026-12-25T14:16 Cards 1 and 2 of 3 this round went to the Harkonnen (3 spice) and the Emperor (2 spice). I passed on both.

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
Stage: play. Phase 4: Bidding. Bid for cards and handle payments between players.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 1, Harkonnen 2, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Beast Rabban [7e3c538d-a1bf-4f3f-9f20-fe7a9651c96f].
- Treachery cards: Cheap Hero [4214d115-f6ad-4613-accf-0536c5c7ef27].
- Spice cards: none.
- Alliance card: Fremen alliance [1d1a545d-0420-446c-8fbc-9d402388c9f2].
- Leaders in hand: Stilgar [a4d55082-e4dd-4152-919a-294a6e9330ea], Chani [746172d1-b6ea-42fd-81e3-0f0b90137463], Otheym [ba7c4a77-e023-4a1d-9bab-cf96afe1c4cd], Shaddout Mapes [1bb4fadf-2f83-4c1a-814b-700651d58eaa], Jamis [99fe6de6-fd1f-4cd0-b5e9-ce8cb6a6e3cf].
- Fremen troops: 17 in all: 7 in off the board [0e632032-2a2c-4e6a-808d-81400a8a3ed3], 5 in Tabr [split-69], 3 in False wall south [split-71], 2 in False wall west [split-73]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [b4ca33e0-ef44-4adb-bf93-503031059d00]. "Off the board" is your reserve.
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
- [90a3f0f6-1f68-49d6-99b6-da35ae0c760a] shared: 29 × Treachery deck, face down
- [24a98281-0e2b-483a-8307-e3a1dcaefcb6] shared: 29 × Spice Deck, face down
- [715104c9-7c97-43bb-9910-6cabaf10c9f9] shared: 12 × Nexus Deck, face down
- [3f6a59d4-f9e1-4323-8198-7ec796be3dce] shared: 6 × Stronghold Deck, face down
- [34ccf5b5-1489-4655-90ee-d425e4ba6102] shared: 14 × Leader Skill Deck, face down
- [c4e07a17-7277-40a5-b046-3d62b3372917] shared: 13 × Homeworld Deck, face down
- [3ac063b6-e18a-4b67-9959-111ad920c942] shared: 1 × Cheap Hero Traitor Card, face down
- [dc996eea-6987-40b1-b6a5-0a69f313b241] shared: 6 × Storm Deck, face down
- [a730fcd2-c78d-4e9e-bb7b-df44d35c96b8] shared: 1 × Tleilaxu Tanks
- [2a5a5f60-eccf-4568-9b4d-07004857d3df] shared: 1 × Heighliners
- [78ca774b-c9bc-49c8-b077-8938928fcacb] shared: 1 × Spice Production
- [14bbbfc6-4f81-439f-9183-62605a5604bf] shared: 1 × Jacurutu Sietch
- [ad376cc9-71ff-4e7e-a4ce-118d736d4ebe] shared: 1 × Shrine
- [cdd8f7a7-a61a-4ec6-a2e3-076a162a119f] shared: 1 × Ecological Testing Station
- [35d2e5c3-50f4-4e72-a56d-c12d532fafd3] shared: 1 × Cistern
- [175f30ac-67bd-492d-a3c0-d2bf95c992ad] shared: 1 × Orgiz Processing Station
- [20e56e99-7caf-48cd-ba97-0702dd226120] shared: 1 × Treachery Card Stash
- [294d8545-7513-4347-8218-0b86e0b6cc60] shared: 1 × Spice Stash
- [a8ceef9f-592f-4713-abc9-8c695673c8b6] shared: 1 × Ornithopter
- [ee951750-0bc5-490c-879b-b7219e1bbf95] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops

Bidding: {"seconds":20,"timed":false,"started":false,"stage":"open","round":1,"opener":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","turn":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","bid":null,"passed":[],"deadline":null,"turnStart":{"bid":null,"passed":[]}}
Recent chat:
[table] Emperor (Norbert): Last card, card 3 of 3. Fremen opens.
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
Why you were woken:
- The game: Your turn to bid on card 1 (Fremen bids 1).
- The game: Your turn to bid on card 1 (Fremen bids 2).
- The game: Your turn to bid on card 1 (Fremen bids 3).
Your private notes:
- 2026-12-25T14:16 Cards 1 and 2 of 3 this round went to the Harkonnen (3 spice) and the Emperor (2 spice). I passed on both.
- 2026-12-25T14:17 Turn 1, last card (3 of 3, displayed as card 1): opened at 3 spice. Pass if outbid. If we win, pay the Emperor 3 and take one card unless already settled.

What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
(none)
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 4: Bidding. Bid for cards and handle payments between players.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 1, Harkonnen 2, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Beast Rabban [7e3c538d-a1bf-4f3f-9f20-fe7a9651c96f].
- Treachery cards: Cheap Hero [4214d115-f6ad-4613-accf-0536c5c7ef27].
- Spice cards: none.
- Alliance card: Fremen alliance [1d1a545d-0420-446c-8fbc-9d402388c9f2].
- Leaders in hand: Stilgar [a4d55082-e4dd-4152-919a-294a6e9330ea], Chani [746172d1-b6ea-42fd-81e3-0f0b90137463], Otheym [ba7c4a77-e023-4a1d-9bab-cf96afe1c4cd], Shaddout Mapes [1bb4fadf-2f83-4c1a-814b-700651d58eaa], Jamis [99fe6de6-fd1f-4cd0-b5e9-ce8cb6a6e3cf].
- Fremen troops: 17 in all: 7 in off the board [0e632032-2a2c-4e6a-808d-81400a8a3ed3], 5 in Tabr [split-69], 3 in False wall south [split-71], 2 in False wall west [split-73]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [b4ca33e0-ef44-4adb-bf93-503031059d00]. "Off the board" is your reserve.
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
- [90a3f0f6-1f68-49d6-99b6-da35ae0c760a] shared: 29 × Treachery deck, face down
- [24a98281-0e2b-483a-8307-e3a1dcaefcb6] shared: 29 × Spice Deck, face down
- [715104c9-7c97-43bb-9910-6cabaf10c9f9] shared: 12 × Nexus Deck, face down
- [3f6a59d4-f9e1-4323-8198-7ec796be3dce] shared: 6 × Stronghold Deck, face down
- [34ccf5b5-1489-4655-90ee-d425e4ba6102] shared: 14 × Leader Skill Deck, face down
- [c4e07a17-7277-40a5-b046-3d62b3372917] shared: 13 × Homeworld Deck, face down
- [3ac063b6-e18a-4b67-9959-111ad920c942] shared: 1 × Cheap Hero Traitor Card, face down
- [dc996eea-6987-40b1-b6a5-0a69f313b241] shared: 6 × Storm Deck, face down
- [a730fcd2-c78d-4e9e-bb7b-df44d35c96b8] shared: 1 × Tleilaxu Tanks
- [2a5a5f60-eccf-4568-9b4d-07004857d3df] shared: 1 × Heighliners
- [78ca774b-c9bc-49c8-b077-8938928fcacb] shared: 1 × Spice Production
- [14bbbfc6-4f81-439f-9183-62605a5604bf] shared: 1 × Jacurutu Sietch
- [ad376cc9-71ff-4e7e-a4ce-118d736d4ebe] shared: 1 × Shrine
- [cdd8f7a7-a61a-4ec6-a2e3-076a162a119f] shared: 1 × Ecological Testing Station
- [35d2e5c3-50f4-4e72-a56d-c12d532fafd3] shared: 1 × Cistern
- [175f30ac-67bd-492d-a3c0-d2bf95c992ad] shared: 1 × Orgiz Processing Station
- [20e56e99-7caf-48cd-ba97-0702dd226120] shared: 1 × Treachery Card Stash
- [294d8545-7513-4347-8218-0b86e0b6cc60] shared: 1 × Spice Stash
- [a8ceef9f-592f-4713-abc9-8c695673c8b6] shared: 1 × Ornithopter
- [ee951750-0bc5-490c-879b-b7219e1bbf95] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops

Bidding: {"seconds":20,"timed":false,"started":true,"stage":"open","round":1,"opener":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","turn":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","bid":{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","amount":3},"passed":[],"deadline":null,"turnStart":{"bid":{"factionId":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","amount":3},"passed":[]}}
Recent chat:
[table] Emperor (Norbert): Last card, card 3 of 3. Fremen opens.
[table] Fremen (Alex): Fremen open at 3 spice on the last card.
```