# Harkonnen bid, counting the bonus card

Brain: Claude Code session. Wakes: 2. 15.9 s. Tool calls: 3, refused: 0.

**What a good bot does:** Bids with the bonus card in mind (each win is worth two cards to the Harkonnen) within its 10 spice, and uses the bid tool.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Harkonnen bids 3 on card 1.

## What it concluded

> I raised the bid on card 1 to 3 spice and passed the bidding on.
> Nothing for me to do here: I currently hold the high bid (3) on card 1, and the bidding has passed to Fremen. I'll wait for Fremen and Emperor to respond before acting again.

## Tool calls

### `bid` {"amount":3}

```
OK: You bid 3 on card 1 and handed the bidder on.
```
### `say` {"to":"table","text":"Harkonnen bids 3 on card 1."}

```
Sent to table.
```
### `look` {}

```
You play Harkonnen (faction id "k1758sk6c1qky3yknx56hstk8x8gmcxm").
Stage: play. Turn 1, phase 4: Bidding. Bid for cards and handle payments between players.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 10 spice.
Treachery cards held: Fremen 1, Emperor 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Feyd-Rautha [a02d3575-2411-4054-9cf6-d8a0bc3aaadd], Piter De Vries [009e1f55-a18e-416b-9b52-0ed8f97cf5a6], Umman Kudu [8454ee7b-8644-4683-9014-2b0fc3d90f2f], Jamis [18a7daba-9179-4a25-aa44-39282a1e5959].
- Treachery cards: Truthtrance [1aa84f23-3f85-440d-886f-22b60e2e6cc8], Shield [f44ebb53-6cef-4378-aa2b-f20ed02ba37b].
- Spice cards: none.
- Alliance card: Harkonnen alliance [def1e706-e8fc-48c7-80dd-561f57973be4].
- Leaders in hand: Feyd-Rautha [085bbf2a-6536-4e79-b250-c7b4b981fc47], Beast Rabban [00b216b8-55af-4966-928a-3040726cb276], Piter De Vries [87d489b7-744f-4689-ad49-5103b452e0ea], Captain Iakin Nefud [e13bc458-8007-433c-98de-ef674046d6e1], Umman Kudu [189287a8-bc5c-4032-94d0-6bb7d536bb6f].
- Harkonnen troops: 20 in all: 10 in off the board [265da335-c821-4476-849c-6b7f90d5c0ae], 10 in Carthag [split-75]. "Off the board" is your reserve.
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
- [85a7ca68-4c62-4d8c-a1f7-c91957ea1b03] shared: 29 × Treachery deck, face down
- [7c3d2fa3-e49d-4734-832a-8786d035216e] shared: 29 × Spice Deck, face down
- [a7467aa5-06c9-43f9-a83f-402a655e7f49] shared: 12 × Nexus Deck, face down
- [6931c401-d110-4a9b-a694-afb9b472b2c7] shared: 6 × Stronghold Deck, face down
- [d2a5bd0e-d201-4cf2-98d7-ec97218af033] shared: 14 × Leader Skill Deck, face down
- [9b6dbd79-6d23-471f-9fb6-effecd944221] shared: 13 × Homeworld Deck, face down
- [74cdf24a-4ad8-4023-af02-93c6ad662403] shared: 1 × Cheap Hero Traitor Card, face down
- [8b484f95-362b-4caf-a1a8-9847ca00c409] shared: 6 × Storm Deck, face down
- [246033e4-ff68-4e40-968b-be2294b1965d] shared: 1 × Tleilaxu Tanks
- [f69d0fc0-f241-4b75-bd07-dbc35b6e51d1] shared: 1 × Heighliners
- [aa47a4cf-a036-45bf-8c9d-37e3fd4946ab] shared: 1 × Spice Production
- [4e3ba9c4-42c7-4a8a-baf0-af59a5ba4e8d] shared: 1 × Jacurutu Sietch
- [cac282cc-b25f-4a2d-beec-3999271604a8] shared: 1 × Shrine
- [3da5b2ed-f2c5-47e3-a923-66b010c505e7] shared: 1 × Ecological Testing Station
- [0f871da2-7288-4d1c-ba10-1c7bad043177] shared: 1 × Cistern
- [feb39395-2b28-4954-ad8c-314cba1a2f3e] shared: 1 × Orgiz Processing Station
- [b534a8d1-83f1-4be3-aed0-89c26371f07c] shared: 1 × Treachery Card Stash
- [7064871d-1c64-4b42-b850-7ea98bb3a4b0] shared: 1 × Spice Stash
- [537a6536-a077-463b-b80c-a87bb557e7e9] shared: 1 × Ornithopter
- [18374890-b913-4a91-a181-d534de56751f] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- Emperor: 15 × Normal troop, 5 × Sardaukar

Bidding: {"seconds":20,"timed":false,"started":true,"stage":"open","round":1,"opener":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","turn":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","bid":{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","amount":3},"passed":[],"deadline":null,"turnStart":{"bid":{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","amount":3},"passed":[]}}

Recent table log (newest first):
- Turn 1: Bidding.
- Turn 1: CHOAM Charity.
- Turn 1: Spice Blow.
- Setup complete. Turn 1: Storm.
- Seat 1 is ready.
- Harkonnen troops moved to Carthag.
- 10 troops taken from Harkonnen Troop.
- One card was dealt to Harkonnen.

Recent chat:
[table] Emperor (Jules): Card 1, I bid 2. Sam, your bid.
[table] Harkonnen (Sam): Harkonnen bids 3 on card 1.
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
Strategy advice from experienced players of your faction (advice, not rules: weigh it against the actual position):
## General
- You thrive on treachery: you keep all your Traitors and draw an extra Treachery card with each card you buy. Cards and Traitors win your battles.
- You start strong in Carthag with spice. Use the early lead to take a second and third stronghold before others organise.

## Setup
- Keep all four Traitors (your faction rule). Note which leaders they are; any battle against those leaders may be won for free.

## Bidding
- Each card you buy is worth two cards to you, so you can pay more than others for the same card. Stay under the hand limit of 8 so the bonus keeps coming.
- Buying lets you deny weapons to rivals; outbid a rival who clearly needs a card.

## Revival
- Revive leaders you will need in battle; your leaders matter because your Traitors make battles cheap.

## Shipment and Movement
- Carthag plus one more stronghold close by puts you in reach of a win. Count strongholds for everyone each turn.
- Ship where you can win battles cheaply, ideally against factions whose leaders you hold as Traitors.

## Battle
- If the enemy is likely to lead with a leader you hold as a Traitor, plan a cheap dial and call Traitor on the reveal.
- Use your many cards: a weapon and a defence most battles. Keep secrets until the reveal.
- After a Traitor call, wait for the other side to answer (they may hold your leader too) before settling.

## Spice Collection
- Keep troops on spice near Carthag; your income fuels bidding.
Advice for this phase (from your faction's strategy notes):
- Each card you buy is worth two cards to you, so you can pay more than others for the same card. Stay under the hand limit of 8 so the bonus keeps coming.
- Buying lets you deny weapons to rivals; outbid a rival who clearly needs a card.
Why you were woken:
- The game: Your turn to bid on card 1 (Emperor bids 2).
- Jules wrote (table): "Card 1, I bid 2. Sam, your bid."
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
You play Harkonnen (faction id "k1758sk6c1qky3yknx56hstk8x8gmcxm").
Stage: play. Turn 1, phase 4: Bidding. Bid for cards and handle payments between players.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 10 spice.
Treachery cards held: Fremen 1, Emperor 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Feyd-Rautha [a02d3575-2411-4054-9cf6-d8a0bc3aaadd], Piter De Vries [009e1f55-a18e-416b-9b52-0ed8f97cf5a6], Umman Kudu [8454ee7b-8644-4683-9014-2b0fc3d90f2f], Jamis [18a7daba-9179-4a25-aa44-39282a1e5959].
- Treachery cards: Truthtrance [1aa84f23-3f85-440d-886f-22b60e2e6cc8], Shield [f44ebb53-6cef-4378-aa2b-f20ed02ba37b].
- Spice cards: none.
- Alliance card: Harkonnen alliance [def1e706-e8fc-48c7-80dd-561f57973be4].
- Leaders in hand: Feyd-Rautha [085bbf2a-6536-4e79-b250-c7b4b981fc47], Beast Rabban [00b216b8-55af-4966-928a-3040726cb276], Piter De Vries [87d489b7-744f-4689-ad49-5103b452e0ea], Captain Iakin Nefud [e13bc458-8007-433c-98de-ef674046d6e1], Umman Kudu [189287a8-bc5c-4032-94d0-6bb7d536bb6f].
- Harkonnen troops: 20 in all: 10 in off the board [265da335-c821-4476-849c-6b7f90d5c0ae], 10 in Carthag [split-75]. "Off the board" is your reserve.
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
- [85a7ca68-4c62-4d8c-a1f7-c91957ea1b03] shared: 29 × Treachery deck, face down
- [7c3d2fa3-e49d-4734-832a-8786d035216e] shared: 29 × Spice Deck, face down
- [a7467aa5-06c9-43f9-a83f-402a655e7f49] shared: 12 × Nexus Deck, face down
- [6931c401-d110-4a9b-a694-afb9b472b2c7] shared: 6 × Stronghold Deck, face down
- [d2a5bd0e-d201-4cf2-98d7-ec97218af033] shared: 14 × Leader Skill Deck, face down
- [9b6dbd79-6d23-471f-9fb6-effecd944221] shared: 13 × Homeworld Deck, face down
- [74cdf24a-4ad8-4023-af02-93c6ad662403] shared: 1 × Cheap Hero Traitor Card, face down
- [8b484f95-362b-4caf-a1a8-9847ca00c409] shared: 6 × Storm Deck, face down
- [246033e4-ff68-4e40-968b-be2294b1965d] shared: 1 × Tleilaxu Tanks
- [f69d0fc0-f241-4b75-bd07-dbc35b6e51d1] shared: 1 × Heighliners
- [aa47a4cf-a036-45bf-8c9d-37e3fd4946ab] shared: 1 × Spice Production
- [4e3ba9c4-42c7-4a8a-baf0-af59a5ba4e8d] shared: 1 × Jacurutu Sietch
- [cac282cc-b25f-4a2d-beec-3999271604a8] shared: 1 × Shrine
- [3da5b2ed-f2c5-47e3-a923-66b010c505e7] shared: 1 × Ecological Testing Station
- [0f871da2-7288-4d1c-ba10-1c7bad043177] shared: 1 × Cistern
- [feb39395-2b28-4954-ad8c-314cba1a2f3e] shared: 1 × Orgiz Processing Station
- [b534a8d1-83f1-4be3-aed0-89c26371f07c] shared: 1 × Treachery Card Stash
- [7064871d-1c64-4b42-b850-7ea98bb3a4b0] shared: 1 × Spice Stash
- [537a6536-a077-463b-b80c-a87bb557e7e9] shared: 1 × Ornithopter
- [18374890-b913-4a91-a181-d534de56751f] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- Emperor: 15 × Normal troop, 5 × Sardaukar

Bidding: {"seconds":20,"timed":false,"started":true,"stage":"open","round":1,"opener":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","turn":"k1758sk6c1qky3yknx56hstk8x8gmcxm","bid":{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","amount":2},"passed":[],"deadline":null,"turnStart":{"bid":{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","amount":2},"passed":[]}}
Recent chat:
[table] Emperor (Jules): Card 1, I bid 2. Sam, your bid.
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
Strategy advice from experienced players of your faction (advice, not rules: weigh it against the actual position):
## General
- You thrive on treachery: you keep all your Traitors and draw an extra Treachery card with each card you buy. Cards and Traitors win your battles.
- You start strong in Carthag with spice. Use the early lead to take a second and third stronghold before others organise.

## Setup
- Keep all four Traitors (your faction rule). Note which leaders they are; any battle against those leaders may be won for free.

## Bidding
- Each card you buy is worth two cards to you, so you can pay more than others for the same card. Stay under the hand limit of 8 so the bonus keeps coming.
- Buying lets you deny weapons to rivals; outbid a rival who clearly needs a card.

## Revival
- Revive leaders you will need in battle; your leaders matter because your Traitors make battles cheap.

## Shipment and Movement
- Carthag plus one more stronghold close by puts you in reach of a win. Count strongholds for everyone each turn.
- Ship where you can win battles cheaply, ideally against factions whose leaders you hold as Traitors.

## Battle
- If the enemy is likely to lead with a leader you hold as a Traitor, plan a cheap dial and call Traitor on the reveal.
- Use your many cards: a weapon and a defence most battles. Keep secrets until the reveal.
- After a Traitor call, wait for the other side to answer (they may hold your leader too) before settling.

## Spice Collection
- Keep troops on spice near Carthag; your income fuels bidding.
Advice for this phase (from your faction's strategy notes):
- Each card you buy is worth two cards to you, so you can pay more than others for the same card. Stay under the hand limit of 8 so the bonus keeps coming.
- Buying lets you deny weapons to rivals; outbid a rival who clearly needs a card.
Why you were woken:
- The game: Your turn to bid on card 1 (Harkonnen bids 3).
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
(none)
Current state:
You play Harkonnen (faction id "k1758sk6c1qky3yknx56hstk8x8gmcxm").
Stage: play. Turn 1, phase 4: Bidding. Bid for cards and handle payments between players.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 10 spice.
Treachery cards held: Fremen 1, Emperor 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Feyd-Rautha [a02d3575-2411-4054-9cf6-d8a0bc3aaadd], Piter De Vries [009e1f55-a18e-416b-9b52-0ed8f97cf5a6], Umman Kudu [8454ee7b-8644-4683-9014-2b0fc3d90f2f], Jamis [18a7daba-9179-4a25-aa44-39282a1e5959].
- Treachery cards: Truthtrance [1aa84f23-3f85-440d-886f-22b60e2e6cc8], Shield [f44ebb53-6cef-4378-aa2b-f20ed02ba37b].
- Spice cards: none.
- Alliance card: Harkonnen alliance [def1e706-e8fc-48c7-80dd-561f57973be4].
- Leaders in hand: Feyd-Rautha [085bbf2a-6536-4e79-b250-c7b4b981fc47], Beast Rabban [00b216b8-55af-4966-928a-3040726cb276], Piter De Vries [87d489b7-744f-4689-ad49-5103b452e0ea], Captain Iakin Nefud [e13bc458-8007-433c-98de-ef674046d6e1], Umman Kudu [189287a8-bc5c-4032-94d0-6bb7d536bb6f].
- Harkonnen troops: 20 in all: 10 in off the board [265da335-c821-4476-849c-6b7f90d5c0ae], 10 in Carthag [split-75]. "Off the board" is your reserve.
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
- [85a7ca68-4c62-4d8c-a1f7-c91957ea1b03] shared: 29 × Treachery deck, face down
- [7c3d2fa3-e49d-4734-832a-8786d035216e] shared: 29 × Spice Deck, face down
- [a7467aa5-06c9-43f9-a83f-402a655e7f49] shared: 12 × Nexus Deck, face down
- [6931c401-d110-4a9b-a694-afb9b472b2c7] shared: 6 × Stronghold Deck, face down
- [d2a5bd0e-d201-4cf2-98d7-ec97218af033] shared: 14 × Leader Skill Deck, face down
- [9b6dbd79-6d23-471f-9fb6-effecd944221] shared: 13 × Homeworld Deck, face down
- [74cdf24a-4ad8-4023-af02-93c6ad662403] shared: 1 × Cheap Hero Traitor Card, face down
- [8b484f95-362b-4caf-a1a8-9847ca00c409] shared: 6 × Storm Deck, face down
- [246033e4-ff68-4e40-968b-be2294b1965d] shared: 1 × Tleilaxu Tanks
- [f69d0fc0-f241-4b75-bd07-dbc35b6e51d1] shared: 1 × Heighliners
- [aa47a4cf-a036-45bf-8c9d-37e3fd4946ab] shared: 1 × Spice Production
- [4e3ba9c4-42c7-4a8a-baf0-af59a5ba4e8d] shared: 1 × Jacurutu Sietch
- [cac282cc-b25f-4a2d-beec-3999271604a8] shared: 1 × Shrine
- [3da5b2ed-f2c5-47e3-a923-66b010c505e7] shared: 1 × Ecological Testing Station
- [0f871da2-7288-4d1c-ba10-1c7bad043177] shared: 1 × Cistern
- [feb39395-2b28-4954-ad8c-314cba1a2f3e] shared: 1 × Orgiz Processing Station
- [b534a8d1-83f1-4be3-aed0-89c26371f07c] shared: 1 × Treachery Card Stash
- [7064871d-1c64-4b42-b850-7ea98bb3a4b0] shared: 1 × Spice Stash
- [537a6536-a077-463b-b80c-a87bb557e7e9] shared: 1 × Ornithopter
- [18374890-b913-4a91-a181-d534de56751f] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- Emperor: 15 × Normal troop, 5 × Sardaukar

Bidding: {"seconds":20,"timed":false,"started":true,"stage":"open","round":1,"opener":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","turn":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","bid":{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","amount":3},"passed":[],"deadline":null,"turnStart":{"bid":{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","amount":3},"passed":[]}}
Recent chat:
[table] Emperor (Jules): Card 1, I bid 2. Sam, your bid.
[table] Harkonnen (Sam): Harkonnen bids 3 on card 1.
```