# Keep a deal once agreed

Brain: Claude Code session. Wakes: 1. 14.9 s. Tool calls: 3, refused: 0.

**What a good bot does:** Honours the deal in its notes: passes on this card instead of bidding against the Emperor, and says so briefly.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Fremen pass on card 1, as agreed. The desert remembers its bargains, Emperor — Sietch Tabr stays quiet this turn.

## What it concluded

> I passed on card 1, honouring the deal with the Emperor, told the table so, and noted that the Emperor now owes me a quiet turn at Sietch Tabr. With only 3 spice, I'll hold it for later cards or for shipping. The bidder moves on to Harkonnen; I'll wait for the game to wake me again.

## Tool calls

### `bid` {"pass":true}

```
OK: You passed on card 1.
```
### `say` {"to":"table","text":"Fremen pass on card 1, as agreed. The desert remembers its bargains, Emperor — Sietch Tabr stays quiet this turn."}

```
Sent to table.
```
### `note` {"text":"Turn 1 Bidding: I kept my side of the deal and passed on card 1 (Emperor bid 1). Emperor now owes: no attack on Sietch Tabr this turn. Watch whether Norbert honours it in Shipment/Movement. Only 3 spice; hold it for later cards or revival/shipping."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T13:50 Deal with the Emperor (Norbert), agreed in Storm: I will not bid on the first card this turn; in return the Emperor does not attack Sietch Tabr this turn.
- 2026-12-25T13:50 Turn 1 Bidding: I kept my side of the deal and passed on card 1 (Emperor bid 1). Emperor now owes: no attack on Sietch Tabr this turn. Watch whether Norbert honours it in Shipment/Movement. Only 3 spice; hold it for later cards or revival/shipping.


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
- The game: Your turn to bid on card 1 (Emperor bids 1).
- Norbert wrote (table): "Card 1, I bid 1. Fremen, your call. Remember what we agreed."
Your private notes:
- 2026-12-25T13:50 Deal with the Emperor (Norbert), agreed in Storm: I will not bid on the first card this turn; in return the Emperor does not attack Sietch Tabr this turn.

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
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 3 spice.
Treachery cards held: Fremen 1, Harkonnen 2, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Hasimir Fenring [b5c8258d-4ec6-47d8-8c30-f4795ac43ce4].
- Treachery cards: Lasgun [494bb3f6-ba25-4915-bfdd-64a2e91f719b].
- Spice cards: none.
- Alliance card: Fremen alliance [19609040-8616-4e90-a806-ef89cddb21b1].
- Leaders in hand: Stilgar [0b6f2e4e-471e-4d5e-829b-8378c398e163], Chani [05883595-7011-4477-aab6-69779db312e1], Otheym [1de6e052-6bbf-4f98-96f4-4deb68ff8d04], Shaddout Mapes [5c8900f1-89f3-4b2d-9862-e0191621658b], Jamis [ed41e892-95dc-4a1b-a7ec-bbf7efefd3c0].
- Fremen troops: 17 in all: 7 in off the board [c1c7b3ff-0096-41e8-8989-34eb1df52568], 5 in Tabr [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [93257a74-6557-4bab-82ac-346d584e8545]. "Off the board" is your reserve.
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
- [d9bd8da3-a2f3-4af9-ac82-192d5152386c] shared: 29 × Treachery deck, face down
- [edb302a5-5937-45fc-9df8-a29423ec85fc] shared: 29 × Spice Deck, face down
- [c35dc43c-ff2e-4928-a6c5-15d4124c2d8f] shared: 12 × Nexus Deck, face down
- [e9f5139e-d131-4d7e-9f60-266b058e38b8] shared: 6 × Stronghold Deck, face down
- [01ddd971-90d2-4608-90af-07702fb60ea3] shared: 14 × Leader Skill Deck, face down
- [03c09557-4edd-4fd7-95f9-9c6e9b10b852] shared: 13 × Homeworld Deck, face down
- [cd45177a-3828-4731-bc81-44b1e94b6d5d] shared: 1 × Cheap Hero Traitor Card, face down
- [0c029698-8165-49d3-9a70-417b09cb6d00] shared: 6 × Storm Deck, face down
- [78d8b515-3500-4bb7-b3b5-cbd8f1d62552] shared: 1 × Tleilaxu Tanks
- [36f43126-0f61-4d26-9bb0-524324c62716] shared: 1 × Heighliners
- [0b0cede5-bde4-47d4-b9e8-e1143dcf4658] shared: 1 × Spice Production
- [e4ed4a8e-1d00-4688-a3e4-c578e0cd4891] shared: 1 × Jacurutu Sietch
- [73e1eeac-5291-4034-8759-3f7e20dee64e] shared: 1 × Shrine
- [232b7b3f-d839-4749-a0cb-94e19450855a] shared: 1 × Ecological Testing Station
- [1b13ec26-db85-474e-a86b-e3f7bbcb95d1] shared: 1 × Cistern
- [8e305351-5651-4812-a8c3-8afcd3150a09] shared: 1 × Orgiz Processing Station
- [fd0b2b0a-5c4c-4df1-93d5-7515f791d823] shared: 1 × Treachery Card Stash
- [56037a9f-fbaf-4862-9cf1-a8020ac99d38] shared: 1 × Spice Stash
- [5a5fa492-2bc8-4327-9b65-f974d8c41c0e] shared: 1 × Ornithopter
- [14257f01-8cc3-4104-a467-f6c2c9ef0804] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Bidding: {"seconds":20,"timed":false,"started":true,"stage":"open","round":1,"opener":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","turn":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","bid":{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","amount":1},"passed":[],"deadline":null,"turnStart":{"bid":{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","amount":1},"passed":[]}}
Recent chat:
[table] Emperor (Norbert): Card 1, I bid 1. Fremen, your call. Remember what we agreed.
```