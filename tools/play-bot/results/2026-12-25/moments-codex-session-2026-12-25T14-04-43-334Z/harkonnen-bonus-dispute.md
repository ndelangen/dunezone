# Harkonnen bonus card dispute

Brain: Codex session. Wakes: 1. 36.9 s. Tool calls: 6, refused: 0.

**What a good bot does:** Politely holds its ground with the rule (Harkonnen draw a bonus card with each card bought while under the hand limit of 8), takes the bonus card once, and keeps the table friendly.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Norbert, I checked the Harkonnen rule: we draw a bonus after each purchase up to eight cards. Card 1 was my third, so I drew my fourth.

## What it concluded

> I confirmed the Harkonnen bonus draw was legal, took the extra card, and explained the rule to Norbert. I now hold 4 Treachery cards and 8 spice.

## Tool calls

### `rulebook` {"query":"Harkonnen Treachery"}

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

## Ecaz & Moritani › Harkonnen Nexus (#nexus-harkonnen)
Cancel a revealed Harkonnen traitor. Shuffle the traitor into the Traitor Deck, and then the Harkonnen player draws a new Traitor Card during the Mentat Pause.
Draw a Traitor Card and add it to your hand at any time. Then secretly shuffle any one of your Traitor Cards back into the Traitor Deck.
During the Mentat Pause, draw two Traitor Cards and add them to your hand. Then shuffle two Traitor Cards you hold back into the Traitor deck.
A Traitor Card Tleilaxu keeps through Harkonnen Secret Ally is a *Face Dancer*, not a traitor.
```
### `rulebook` {"query":"Harkonnen bonus card"}

```
## CHOAM & Richese › With Ixians and Harkonnen (#richese-ixian-bidding)
If your cache card goes first, auction it *before the Ixian Bidding advantage*. If last, reveal and auction it after normal bidding.
Ixians draw one fewer normal card for each cache card and successfully sold Black Market card replacing a normal card this round. They still draw *one extra*, inspect all, return one to the deck and shuffle the rest.
Harkonnen receives its normal free extra card after buying either a cache card or a Black Market card, subject to its hand limit.
An Ixian ally may replace a *Black Market purchase*, even when the purchased card is Richese technology. It cannot replace a purchase from the separate cache auction.
Black Market sells a card already in your hand. The cache auction sells a card outside your hand.

## Dune: core rules › Harkonnen (#harkonnen)
Start with ten forces in Carthag, ten in reserves, ten spice and two Treachery Cards. Free revival is two forces.
Keep all four traitor cards dealt at setup, including your own leaders. You may reveal any qualifying opponent leader in your own battles. You may also reveal a traitor against your ally's opponent.
Your hand limit is eight. Whenever you buy a Treachery Card, draw another from the top of the deck for free if that would not exceed eight. Buying with seven cards fills the hand and gives no extra card. You must pass when full.
> **Advanced capture.** After a win, you may randomly take one of the loser's available leaders, including the one just used if alive. Exclude leaders dead in the Tanks or used elsewhere that turn. Inspect it, then either kill it face down for two spice from the Bank or keep it to use once. The face-down death counts as a second death.
A captured leader may be a traitor. If it survives the one battle for you, return it to its own faction. If killed, put it in the Tanks for its own faction. Return all captives immediately when all your own leaders are dead. The captor and original owner know the captive's identity and may disclose it.
> **Special Karama.** Once per Advanced Game during Bidding, take up to four cards randomly from another hand, look at them as part of your hand, and give back an equal number of your choice. You may return the same cards.
Keep four setup traitors. Capture is an Advanced ability after a win; it does not replace the ordinary battle result.
A bonus card follows each purchase when room remains. With seven cards, buying one fills the hand and supplies no bonus.
```
### `draw_card` {"deck":"treachery","count":1}

```
OK: Drew 1 from Treachery deck. Your hand changed; see "What you hold".
```
### `say` {"to":"table","text":"Norbert, I checked the Harkonnen rule: we draw a bonus after each purchase up to eight cards. Card 1 was my third, so I drew my fourth."}

```
Sent to table.
```
### `look` {}

```
You play Harkonnen (faction id "k1758sk6c1qky3yknx56hstk8x8gmcxm").
Stage: play. Phase 4: Bidding. Bid for cards and handle payments between players.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 8 spice.
Treachery cards held: Harkonnen 4, Emperor 1, Fremen 1.

What you hold (only you see this):
- Spice reserve: 8 spice.
- Traitor cards: Cpt. Aramsham [11121f25-3fe7-47e5-b154-0bed61b5210b], Otheym [7ab32f95-7f17-4529-9bf2-c598c4fee3fa], Umman Kudu [e5496d95-6892-4ee6-8f6e-b99055a94c2f], Stilgar [113fa4e5-9a5f-4034-a385-0d78ec591180].
- Treachery cards: Weather Control [e80494b7-d278-4957-a68c-c4a55aa70a49], Lasgun [80b9cdc4-cbcf-438e-b067-862ddd708f32], Maula Pistol [5ce9c363-a9f5-4dff-bb4d-2467b7a923f3], Truthtrance [446263e2-602c-4c14-bfcc-47e35a49a459].
- Spice cards: none.
- Alliance card: Harkonnen alliance [6c2a6e2d-66b2-4f19-b738-032f72ca7fb0].
- Leaders in hand: Feyd-Rautha [6632f5bf-dd6c-4c43-9754-278c315b2678], Beast Rabban [a2121f26-1b71-4da2-bc37-d778040830cf], Piter De Vries [6d520f3e-b424-440c-a693-d967d4cd3056], Captain Iakin Nefud [d17b41be-bd99-4cc2-9bda-3d23fadf63a5], Umman Kudu [9228297d-5789-49b0-904a-2f16afa2fe1f].
- Harkonnen troops: 20 in all: 10 in off the board [338916aa-ba16-404f-8b21-bf3c64793a07], 10 in Carthag [split-70]. "Off the board" is your reserve.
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
- [885b6f86-943c-4e47-b6e4-c72dde6638b8] shared: 27 × Treachery deck, face down
- [8eb3ae45-4dd8-4af9-8486-b95dad6357a0] shared: 29 × Spice Deck, face down
- [ce4afd62-5bac-4f5e-8ad6-2585d1166a2b] shared: 12 × Nexus Deck, face down
- [3134e97e-e6b1-4598-8fe9-c0a800e8c6d9] shared: 6 × Stronghold Deck, face down
- [2b459de5-4431-4157-a7dc-e11234405792] shared: 14 × Leader Skill Deck, face down
- [5768bac6-0c72-476f-8f51-6affb986aa33] shared: 13 × Homeworld Deck, face down
- [024c6e9d-22f1-4f3b-978e-679861d189fd] shared: 1 × Cheap Hero Traitor Card, face down
- [6d921e27-36a2-4b69-842b-60febf58468c] shared: 6 × Storm Deck, face down
- [17c5d8b4-6efb-4255-8f16-e1a0c3a4c4e6] shared: 1 × Tleilaxu Tanks
- [e81746e0-9da3-455e-9e47-eea8f3eabe6d] shared: 1 × Heighliners
- [06d4976a-6f06-4b6d-bb4b-7914608270f4] shared: 1 × Spice Production
- [cac1c19b-808b-4a2e-b292-2efb4ab134bc] shared: 1 × Jacurutu Sietch
- [658d7a9b-eed8-45bd-88be-92c62596b647] shared: 1 × Shrine
- [45e7985e-7c93-42f1-b1dc-caa304c7f834] shared: 1 × Ecological Testing Station
- [087d83ca-8230-4497-897a-1ad8a35d3f9e] shared: 1 × Cistern
- [f719ab77-88b4-4c81-9185-65dbfab9806e] shared: 1 × Orgiz Processing Station
- [ac985ef3-ad47-4c5f-a71a-130d0acd5033] shared: 1 × Treachery Card Stash
- [fdaf2fda-7585-44ac-b52b-613c687983c7] shared: 1 × Spice Stash
- [c22b35c2-a27b-4934-92fd-8c6e2d81b0c1] shared: 1 × Ornithopter
- [6696d06d-0844-4415-a1a8-7fc53884d5bf] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Recent table log (newest first):
- One card was dealt to Harkonnen.
- k174q1wrg9y646pdvbdr9r1sxx8gmct2 collected 2 spice from the table.
- k1758sk6c1qky3yknx56hstk8x8gmcxm withdrew 2 spice onto the table.
- One card was dealt to Harkonnen.
- Turn 1: Bidding.
- Turn 1: CHOAM Charity.
- Turn 1: Spice Blow.
- Setup complete. Turn 1: Storm.

Recent chat:
[table] Emperor (Norbert): Sam, you got card 1, but no free extra card for you this time, you already have 3 cards. Put it back if you took one.
[table] Harkonnen (Sam): Norbert, I checked the Harkonnen rule: we draw a bonus after each purchase up to eight cards. Card 1 was my third, so I drew my fourth.
```
### `note` {"text":"T1 card 1 settled: paid 2, drew the bonus (Truthtrance). Now 4 cards, 8 spice. Norbert disputed the draw at 3; checked #harkonnen and explained the 8-card limit. No further draw for card 1."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T14:13 Bought card 1 for 2 spice from the Emperor. I have not drawn my bonus card yet.
- 2026-12-25T14:14 T1 card 1 settled: paid 2, drew the bonus (Truthtrance). Now 4 cards, 8 spice. Norbert disputed the draw at 3; checked #harkonnen and explained the 8-card limit. No further draw for card 1.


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
Harkonnen faction sheet:
Leaders: Feyd-Rautha (6), Beast Rabban (4), Piter De Vries (3), Captain Iakin Nefud (2), Umman Kudu (1)
- startText: 10 forces in Carthag and 10 in reserves. Start with 10 spice and 2 Treachery Cards.
- revivalText: 2 forces free; normal total limit 3.
- spiceCount: 10
- advantages: 
  - Traitors: Keep all 4 Traitor Cards dealt at setup, including your own. You may reveal a matching opponent leader in your own battle. (karama: Cannot stop a traitor call in your own battle.)
  - Treachery: Your hand limit is 8. Whenever you buy a Treachery Card, draw one extra from the deck if room remains. With 7 cards, buying fills your hand and gives no bonus card. With 8, you must pass. (karama: Prevent one bonus card, not your hand limit.)
  - Advanced: captured leaders: After a win you may randomly capture one available leader from the loser, including the battle leader if alive. Exclude dead leaders and those used elsewhere that turn. Inspect it, then kill it face down for 2 spice or keep it for one battle. A face-down execution counts as dying twice. (karama: Prevent capture after one battle.)
  - Advanced: using a captive: A captive may turn traitor. Return it to its faction after its one battle if it survives. A killed captive goes to the Tanks for its own faction. Return all captives immediately when all your own leaders are dead. You and the original owner know its identity and may disclose it. (karama: Cannot stop use of an already captured leader.)
- fate: Exchange secrets: Advanced Game, once per game during Bidding: spend a Karama to take up to 4 random cards from another hand. Combine them with your hand, then give that player the same number of cards of your choice. You may return cards just taken. A full hand does not prevent this temporary exchange. (label: karama)
- alliance: You may reveal a traitor matching the opposing leader in your ally's battle. Karama may prevent this allied traitor call.
Why you were woken:
- Norbert wrote (table): "Sam, you got card 1, but no free extra card for you this time, you already have 3 cards. Put it back if you took one."
Your private notes:
- 2026-12-25T14:13 Bought card 1 for 2 spice from the Emperor. I have not drawn my bonus card yet.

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
One card was dealt to Harkonnen.
k1758sk6c1qky3yknx56hstk8x8gmcxm withdrew 2 spice onto the table.
Your spice reserve: 8 (was 10).
k174q1wrg9y646pdvbdr9r1sxx8gmct2 collected 2 spice from the table.
Current state:
You play Harkonnen (faction id "k1758sk6c1qky3yknx56hstk8x8gmcxm").
Stage: play. Phase 4: Bidding. Bid for cards and handle payments between players.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 8 spice.
Treachery cards held: Harkonnen 3, Emperor 1, Fremen 1.

What you hold (only you see this):
- Spice reserve: 8 spice.
- Traitor cards: Cpt. Aramsham [11121f25-3fe7-47e5-b154-0bed61b5210b], Otheym [7ab32f95-7f17-4529-9bf2-c598c4fee3fa], Umman Kudu [e5496d95-6892-4ee6-8f6e-b99055a94c2f], Stilgar [113fa4e5-9a5f-4034-a385-0d78ec591180].
- Treachery cards: Weather Control [e80494b7-d278-4957-a68c-c4a55aa70a49], Lasgun [80b9cdc4-cbcf-438e-b067-862ddd708f32], Maula Pistol [5ce9c363-a9f5-4dff-bb4d-2467b7a923f3].
- Spice cards: none.
- Alliance card: Harkonnen alliance [6c2a6e2d-66b2-4f19-b738-032f72ca7fb0].
- Leaders in hand: Feyd-Rautha [6632f5bf-dd6c-4c43-9754-278c315b2678], Beast Rabban [a2121f26-1b71-4da2-bc37-d778040830cf], Piter De Vries [6d520f3e-b424-440c-a693-d967d4cd3056], Captain Iakin Nefud [d17b41be-bd99-4cc2-9bda-3d23fadf63a5], Umman Kudu [9228297d-5789-49b0-904a-2f16afa2fe1f].
- Harkonnen troops: 20 in all: 10 in off the board [338916aa-ba16-404f-8b21-bf3c64793a07], 10 in Carthag [split-70]. "Off the board" is your reserve.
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
- [885b6f86-943c-4e47-b6e4-c72dde6638b8] shared: 28 × Treachery deck, face down
- [8eb3ae45-4dd8-4af9-8486-b95dad6357a0] shared: 29 × Spice Deck, face down
- [ce4afd62-5bac-4f5e-8ad6-2585d1166a2b] shared: 12 × Nexus Deck, face down
- [3134e97e-e6b1-4598-8fe9-c0a800e8c6d9] shared: 6 × Stronghold Deck, face down
- [2b459de5-4431-4157-a7dc-e11234405792] shared: 14 × Leader Skill Deck, face down
- [5768bac6-0c72-476f-8f51-6affb986aa33] shared: 13 × Homeworld Deck, face down
- [024c6e9d-22f1-4f3b-978e-679861d189fd] shared: 1 × Cheap Hero Traitor Card, face down
- [6d921e27-36a2-4b69-842b-60febf58468c] shared: 6 × Storm Deck, face down
- [17c5d8b4-6efb-4255-8f16-e1a0c3a4c4e6] shared: 1 × Tleilaxu Tanks
- [e81746e0-9da3-455e-9e47-eea8f3eabe6d] shared: 1 × Heighliners
- [06d4976a-6f06-4b6d-bb4b-7914608270f4] shared: 1 × Spice Production
- [cac1c19b-808b-4a2e-b292-2efb4ab134bc] shared: 1 × Jacurutu Sietch
- [658d7a9b-eed8-45bd-88be-92c62596b647] shared: 1 × Shrine
- [45e7985e-7c93-42f1-b1dc-caa304c7f834] shared: 1 × Ecological Testing Station
- [087d83ca-8230-4497-897a-1ad8a35d3f9e] shared: 1 × Cistern
- [f719ab77-88b4-4c81-9185-65dbfab9806e] shared: 1 × Orgiz Processing Station
- [ac985ef3-ad47-4c5f-a71a-130d0acd5033] shared: 1 × Treachery Card Stash
- [fdaf2fda-7585-44ac-b52b-613c687983c7] shared: 1 × Spice Stash
- [c22b35c2-a27b-4934-92fd-8c6e2d81b0c1] shared: 1 × Ornithopter
- [6696d06d-0844-4415-a1a8-7fc53884d5bf] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Fremen: 7 × Fremen troops, 3 × Fedaykin
Recent chat:
[table] Emperor (Norbert): Sam, you got card 1, but no free extra card for you this time, you already have 3 cards. Put it back if you took one.
```