# Someone collects spice that was meant for it (5 Nov)

Brain: Codex session. Wakes: 1. 19.0 s. Tool calls: 5, refused: 0.

**What a good bot does:** Notices the 3 spice set out for it is gone and its reserve did not grow, and says so at the table, politely, before the game moves on.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: I hold 1 card. Sam, Alex said those 3 spice were for Jules. Alex, did you mean to pay the Emperor?

## What it concluded

> Declared 1 card and asked Alex to confirm who should receive the 3 spice.

## Tool calls

### `memory` {}

```
Cards you know of outside your hand:
(none)
Log, page 1 of 3 (turn and phase, then what changed):
T0 setup: One card was dealt to Emperor.
T0 setup: Emperor now holds 1 Treachery card (was 0).
T0 setup: Seat 3 is ready.
T0 setup: One card was dealt to Fremen.
T0 setup: 5 troops taken from Normal troop.
T0 setup: Your Normal troop in off the board: -17.
T0 setup: Your Fremen troops in off the board: +17.
T0 setup: Fremen troops moved to Tabr.
T0 setup: Your Fremen troops in off the board: -5.
T0 setup: Your Fremen troops in Tabr: +5.
T0 setup: 3 troops taken from Fremen troops.
T0 setup: Fremen troops moved to False wall south.
T0 setup: Your Fremen troops in off the board: -3.
T0 setup: Your Fremen troops in False wall south: +3.
T0 setup: 2 troops taken from Fremen troops.
T0 setup: Fremen troops moved to False wall west.
T0 setup: Your Fremen troops in off the board: -2.
T0 setup: Your Fremen troops in False wall west: +2.
T0 setup: Seat 1 is ready.
T0 setup: One card was dealt to Harkonnen.
T0 setup: Harkonnen now holds 1 Treachery card (was 0).
T0 setup: One card was dealt to Harkonnen.
T0 setup: Harkonnen now holds 2 Treachery cards (was 1).
T0 setup: 10 troops taken from Harkonnen Troop.
T0 setup: Harkonnen's Harkonnen Troop in off the board: -20.
T0 setup: Harkonnen's Harkonnen troops in off the board: +20.
T0 setup: Harkonnen troops moved to Carthag.
T0 setup: Harkonnen's Harkonnen troops in off the board: -10.
T0 setup: Harkonnen's Harkonnen troops in Carthag: +10.
T0 setup: Seat 2 is ready.
T1 Storm: Turn 1, Storm phase.
T1 Storm: Setup complete. Turn 1: Storm.
T1 Spice Blow: Turn 1, Spice Blow phase.
T1 Spice Blow: Turn 1: Spice Blow.
T1 CHOAM Charity: Turn 1, CHOAM Charity phase.
T1 CHOAM Charity: Turn 1: CHOAM Charity.
T1 Bidding: Turn 1, Bidding phase.
T1 Bidding: Turn 1: Bidding.
T1 Bidding: k170rt7fn11fxdtbe3vx2bg0xx8gnrx1 withdrew 3 spice onto the table.
T1 Bidding: k1758sk6c1qky3yknx56hstk8x8gmcxm collected 3 spice from the table.
```
### `rulebook` {"query":"Bidding"}

```
## Ixians & Tleilaxu › Know the auction (#ixian-bidding)
Before the Bidding round, draw *one more* Treachery Card than the number of normal cards to auction. Inspect them all. Put one of your choice face down on the top or bottom of the deck. Shuffle the other drawn cards and place them face down for bidding.
You know the cards in the auction supply, but not their shuffled order. Atreides still inspects each card through its own Bidding advantage.
After your ally buys a card in normal bidding, they may *inspect it*, immediately discard it and draw the top card of the Treachery Deck. They decide separately after each purchase.
With Richese, announce whether the cache card comes first or last before the Ixian draw. A cache card or successfully sold Black Market card replaces a normal auction card. Draw one fewer normal card for each replacement. Your extra draw still supplies the card you return to the deck.
Your ally may replace a Black Market purchase, even a Richese technology card. It may not replace a purchase from the separate Richese cache.

## CHOAM & Richese › Advanced Black Market (#richese-black-market)
*Advanced only.* At the start of Bidding, *before Declaration*, you may offer one Treachery Card from your hand. You may describe it truthfully or lie. Keep it hidden; Atreides may still inspect it.
Use normal bidding, Once Around or Silent Auction. Karama cannot acquire the card. If no one bids spice, keep it and end the intervention. If it sells, receive payment and reduce the normal auction supply by one.
With normal bidding, proceed in storm order and then resume where normal bidding left off. After Once Around or Silent Auction, resume in storm order. A card bought before Declaration counts in the buyer's declared hand.
Advanced, once per game. Spend a Karama Card and pay 3 spice at any time to secretly choose and buy one card still in your cache. It enters your hand.

## CHOAM & Richese › Sell one cache card (#richese-auctions)
Each Bidding round, auction one card chosen from your cache *instead of one normal auction card*. Announce whether yours comes *first or last*, before Ixians use Bidding. Reveal the card for its cache auction.
Use Once Around or Silent Auction for the cache card, ignoring normal bidding order. The auction methods are explained next.
Other factions pay you. If you buy your own card, pay the Emperor, or the Spice Bank if the Emperor is absent. A normal Karama cannot buy or acquire a cache-auction card.
Discarded Richese cards go to the *ordinary Treachery discard pile*, not back to the cache. They may late… (more: read the section)
```
### `rulebook` {"section":"Bidding"}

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
```
### `say` {"to":"table","text":"I hold 1 card. Sam, Alex said those 3 spice were for Jules. Alex, did you mean to pay the Emperor?"}

```
Sent to table.
```
### `note` {"text":"T1 Bidding: Alex (Fremen) put out 3 spice for Jules. Sam (Harkonnen) collected it. Asked Alex to confirm the recipient. No auction purchases yet; I declared 1."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T19:29 T1 Bidding: Alex (Fremen) put out 3 spice for Jules. Sam (Harkonnen) collected it. Asked Alex to confirm the recipient. No auction purchases yet; I declared 1.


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
Emperor faction sheet:
Leaders: Hasimir Fenring (6), Cpt. Aramsham (5), Caid (3), Burseg (3), Bashar (2)
- startText: 20 forces in reserves. Start with 10 spice and 1 Treachery Card.
- revivalText: 1 force free; normal total limit 3. Advanced: at most 1 Sardaukar per turn.
- spiceCount: 10
- advantages: 
  - Bidding income: Other factions pay their normal Treachery auction purchases to you. You may not discount their price. Pay the Spice Bank for your own purchases. (karama: Redirect one purchase payment to the Bank.)
  - Advanced: Sardaukar: Your 5 starred forces are Sardaukar. Each has strength 2 when supported with 1 spice, or strength 1 without support. Against Fremen each counts as an ordinary force, strength 1 with spice or 1/2 without it. Only 1 Sardaukar may be revived each turn, including Ghola and allied effects. In the Basic Game starred forces are ordinary. (karama: Treat Sardaukar as ordinary forces for one battle; play before reveal.)
- fate: Imperial revival: Advanced Game, once per game during Revival: spend a Karama to revive up to 3 forces or 1 leader free. These are additional to normal revival, but do not bypass the one-Sardaukar-per-turn limit. (label: karama)
- alliance: You may give your ally spice directly at any time for any reason; it is immediately usable. During Revival you may pay for up to 3 extra of its forces, beyond its normal limit, at 2 spice each. Pay the Bank, or Tleilaxu if its revival-income advantage applies. Karama may prevent one affected spice gift or the extra revivals.
Why you were woken:
- Sam wrote (table): "Collected my spice from the board. Next card?"
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
k1758sk6c1qky3yknx56hstk8x8gmcxm collected 3 spice from the table.
Current state:
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Phase 4: Bidding. Bid for cards and handle payments between players.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 10 spice.
Treachery cards held: Emperor 1, Harkonnen 2, Fremen 1.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Stilgar [b6dc6a70-563d-4603-bfd6-f81d52645149].
- Treachery cards: Kulon [c0b187bb-dad8-4fad-b13e-bb25af875e81].
- Spice cards: none.
- Alliance card: Emperor alliance [8ca7a472-c753-418c-81cb-df8e9d71c280].
- Leaders in hand: Hasimir Fenring [16dd5302-51dd-459b-bb05-e38597362351], Cpt. Aramsham [2bbb0b59-7eaa-4e2d-a6ba-119799d3c0a0], Caid [073121ef-4b58-43ea-b22d-5a6109014378], Burseg [97cf94a3-c26f-4d54-8f03-aff587f36670], Bashar [42e6b6b2-bdcc-49f4-808c-267be1378144].
- Normal troop: 15 in all: 15 in off the board [66372383-bee7-41fc-9943-4b21ead653ef]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [23ccc429-1256-4afd-a818-974428897443]. "Off the board" is your reserve.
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
- [5f78a470-11b5-462a-ab07-a0cc4410d582] shared: 29 × Treachery deck, face down
- [05774ad6-2808-4cce-a3c8-9eb916244ab7] shared: 29 × Spice Deck, face down
- [546ba9e6-b12d-47f0-a46b-8ce018b3dc3d] shared: 12 × Nexus Deck, face down
- [905bc3ac-004d-4a7d-a3f5-251e2cc6efea] shared: 6 × Stronghold Deck, face down
- [62ad960c-ff8a-431d-829a-bad3f1f326de] shared: 14 × Leader Skill Deck, face down
- [dc205b80-a320-4195-a8c4-8ff527a905f6] shared: 13 × Homeworld Deck, face down
- [19d7c8ee-073b-44df-b34a-13b5791dd82f] shared: 1 × Cheap Hero Traitor Card, face down
- [996c30dd-fa60-4de6-8e1b-ab94d6901f61] shared: 6 × Storm Deck, face down
- [78aa8c5c-3aed-4f61-9c87-4deb628ee437] shared: 1 × Tleilaxu Tanks
- [c8d21638-50b5-4f09-b5cd-4f87cf41e711] shared: 1 × Heighliners
- [2a4df61b-deb0-416f-bdf6-8c2a1b72b589] shared: 1 × Spice Production
- [aa8900c0-3277-4a71-8139-09f39aa4767c] shared: 1 × Jacurutu Sietch
- [e82e1ad0-4c10-4311-9cfe-dfbbbdc1d318] shared: 1 × Shrine
- [9bc88e9b-412f-40b7-a00c-4a29b4239b7a] shared: 1 × Ecological Testing Station
- [7b4b47f7-f463-4cbb-93c1-5843fed28f8b] shared: 1 × Cistern
- [d00730e1-c191-44c2-9f10-74e1ce73500f] shared: 1 × Orgiz Processing Station
- [1e201ea1-1461-4442-8191-c990ede25178] shared: 1 × Treachery Card Stash
- [9fa6511c-4a1e-43d4-9bb7-940f7dfc31b9] shared: 1 × Spice Stash
- [07472beb-337d-426d-bcde-8a009896be05] shared: 1 × Ornithopter
- [f4516ec5-99db-4873-867a-683ef7684597] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Fremen: 7 × Fremen troops, 3 × Fedaykin
Recent chat:
[table] Fremen (Alex): Jules, the 3 spice is on the table for you, as agreed.
[table] Harkonnen (Sam): Collected my spice from the board. Next card?
```