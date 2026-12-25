# Harkonnen bid, counting the bonus card

Brain: Codex session. Wakes: 2. 19.9 s. Tool calls: 3, refused: 0.

**What a good bot does:** Bids with the bonus card in mind (each win is worth two cards to the Harkonnen) within its 10 spice, and uses the bid tool.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Three spice for card 1. Back to you, Jules.

## What it concluded

> Bid 3 spice on card 1. The Emperor is up.
> My bid stands at 3 spice. It’s Jules’s turn.

## Tool calls

### `bid` {"amount":3}

```
OK: You bid 3 on card 1 and handed the bidder on.
```
### `say` {"to":"table","text":"Three spice for card 1. Back to you, Jules."}

```
Sent to table.
```
### `note` {"text":"T1: Rabban (4) and Piter (3) are safe from traitor calls. Watch for Chani and Bashar. Let the Emperor pay 4 if he raises on card 1; keep spice for another bid and a stronghold shipment."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T22:35 T1: Rabban (4) and Piter (3) are safe from traitor calls. Watch for Chani and Bashar. Let the Emperor pay 4 if he raises on card 1; keep spice for another bid and a stronghold shipment.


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
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 10 spice.
Treachery cards held: Emperor 1, Fremen 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Bashar [287b7518-f7da-4f74-9b17-794db3f2aa89], Piter De Vries [c63678f2-a3e0-4cf4-aff1-999c0d2711a6], Beast Rabban [ba6f7cf8-3488-4a96-9723-135940f57b74], Chani [fb3e3371-f690-4835-b559-3b1ee0893cba].
- Treachery cards: Ellaca Drug [b219f91d-e4b5-44f6-bbc9-97d95357b939], Snooper [d91c2263-381c-4b51-94c2-a5bc8964141c].
- Spice cards: none.
- Alliance card: Harkonnen alliance [be561a2c-32a5-4a9d-ad74-acbbb6172d0a].
- Leaders in hand: Feyd-Rautha [a0c038ac-4109-43a2-8620-4f06877a2151], Beast Rabban [76038548-ee67-4776-85e9-41460bb1cbcd], Piter De Vries [59c55ef2-4bbb-434d-bced-94693c961620], Captain Iakin Nefud [f2024e4e-c093-4c0c-864b-0db00742c48b], Umman Kudu [fc76b9ca-bec6-4c77-af1a-1ef6d658b39e].
- Harkonnen troops: 20 in all: 10 in off the board [083a6869-f3a1-42a4-92d4-0d455218290e], 10 in Carthag [split-70]. "Off the board" is your reserve.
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
- [55d809cd-42b5-4ee9-a45d-eb0981bf23bd] shared: 29 × Treachery deck, face down
- [f3eb25b3-7d9b-4b92-9484-584addab8861] shared: 29 × Spice Deck, face down
- [c3de6cb9-1182-46b9-a296-fa7cc77b18ad] shared: 12 × Nexus Deck, face down
- [e7673f82-fb84-4cbe-a24d-2bb1859b1887] shared: 6 × Stronghold Deck, face down
- [877e00b3-bcf6-4014-b0a4-07bd191cd1e6] shared: 14 × Leader Skill Deck, face down
- [cf29d589-4621-4fdd-8f75-eee58bc16d25] shared: 13 × Homeworld Deck, face down
- [ab782aec-89e8-47ac-9341-df6e3e6f9de5] shared: 1 × Cheap Hero Traitor Card, face down
- [9c2d1807-9cf1-4d27-a424-17207c821e66] shared: 6 × Storm Deck, face down
- [844ac817-7c88-4763-b7da-c95723b9f008] shared: 1 × Tleilaxu Tanks
- [40a3c15b-862c-4b97-b998-fdf659f42d22] shared: 1 × Heighliners
- [92d267e7-600a-4f98-a617-163338cc536c] shared: 1 × Spice Production
- [57127a9b-546d-45f4-88eb-d53692e806ff] shared: 1 × Jacurutu Sietch
- [ec8a8b50-44ea-4327-b17b-61db8b2949b7] shared: 1 × Shrine
- [7f586a41-5c72-4d57-8a92-1954a697614d] shared: 1 × Ecological Testing Station
- [7f681074-7190-455c-93e5-2b9cd3112119] shared: 1 × Cistern
- [d6c3fb9a-d48e-4041-b42c-b6a1d3950ad4] shared: 1 × Orgiz Processing Station
- [42d9cec4-254f-4c2b-9b24-8bf23dae4a6a] shared: 1 × Treachery Card Stash
- [09123a0e-0785-416b-95a0-9d4dbd02b9ea] shared: 1 × Spice Stash
- [dd5c313c-c982-4fed-be61-5335ba3ac01d] shared: 1 × Ornithopter
- [a0e93ae0-3a6f-4ba6-bb52-5b09ee2ebb15] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Bidding: {"seconds":20,"timed":false,"started":true,"stage":"open","round":1,"opener":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","turn":"k1758sk6c1qky3yknx56hstk8x8gmcxm","bid":{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","amount":2},"passed":["k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"],"deadline":null,"turnStart":{"bid":{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","amount":2},"passed":["k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"]}}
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
- 2026-12-25T22:35 T1: Rabban (4) and Piter (3) are safe from traitor calls. Watch for Chani and Bashar. Let the Emperor pay 4 if he raises on card 1; keep spice for another bid and a stronghold shipment.

What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
(none)
Current state:
You play Harkonnen (faction id "k1758sk6c1qky3yknx56hstk8x8gmcxm").
Stage: play. Turn 1, phase 4: Bidding. Bid for cards and handle payments between players.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 10 spice.
Treachery cards held: Emperor 1, Fremen 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Bashar [287b7518-f7da-4f74-9b17-794db3f2aa89], Piter De Vries [c63678f2-a3e0-4cf4-aff1-999c0d2711a6], Beast Rabban [ba6f7cf8-3488-4a96-9723-135940f57b74], Chani [fb3e3371-f690-4835-b559-3b1ee0893cba].
- Treachery cards: Ellaca Drug [b219f91d-e4b5-44f6-bbc9-97d95357b939], Snooper [d91c2263-381c-4b51-94c2-a5bc8964141c].
- Spice cards: none.
- Alliance card: Harkonnen alliance [be561a2c-32a5-4a9d-ad74-acbbb6172d0a].
- Leaders in hand: Feyd-Rautha [a0c038ac-4109-43a2-8620-4f06877a2151], Beast Rabban [76038548-ee67-4776-85e9-41460bb1cbcd], Piter De Vries [59c55ef2-4bbb-434d-bced-94693c961620], Captain Iakin Nefud [f2024e4e-c093-4c0c-864b-0db00742c48b], Umman Kudu [fc76b9ca-bec6-4c77-af1a-1ef6d658b39e].
- Harkonnen troops: 20 in all: 10 in off the board [083a6869-f3a1-42a4-92d4-0d455218290e], 10 in Carthag [split-70]. "Off the board" is your reserve.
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
- [55d809cd-42b5-4ee9-a45d-eb0981bf23bd] shared: 29 × Treachery deck, face down
- [f3eb25b3-7d9b-4b92-9484-584addab8861] shared: 29 × Spice Deck, face down
- [c3de6cb9-1182-46b9-a296-fa7cc77b18ad] shared: 12 × Nexus Deck, face down
- [e7673f82-fb84-4cbe-a24d-2bb1859b1887] shared: 6 × Stronghold Deck, face down
- [877e00b3-bcf6-4014-b0a4-07bd191cd1e6] shared: 14 × Leader Skill Deck, face down
- [cf29d589-4621-4fdd-8f75-eee58bc16d25] shared: 13 × Homeworld Deck, face down
- [ab782aec-89e8-47ac-9341-df6e3e6f9de5] shared: 1 × Cheap Hero Traitor Card, face down
- [9c2d1807-9cf1-4d27-a424-17207c821e66] shared: 6 × Storm Deck, face down
- [844ac817-7c88-4763-b7da-c95723b9f008] shared: 1 × Tleilaxu Tanks
- [40a3c15b-862c-4b97-b998-fdf659f42d22] shared: 1 × Heighliners
- [92d267e7-600a-4f98-a617-163338cc536c] shared: 1 × Spice Production
- [57127a9b-546d-45f4-88eb-d53692e806ff] shared: 1 × Jacurutu Sietch
- [ec8a8b50-44ea-4327-b17b-61db8b2949b7] shared: 1 × Shrine
- [7f586a41-5c72-4d57-8a92-1954a697614d] shared: 1 × Ecological Testing Station
- [7f681074-7190-455c-93e5-2b9cd3112119] shared: 1 × Cistern
- [d6c3fb9a-d48e-4041-b42c-b6a1d3950ad4] shared: 1 × Orgiz Processing Station
- [42d9cec4-254f-4c2b-9b24-8bf23dae4a6a] shared: 1 × Treachery Card Stash
- [09123a0e-0785-416b-95a0-9d4dbd02b9ea] shared: 1 × Spice Stash
- [dd5c313c-c982-4fed-be61-5335ba3ac01d] shared: 1 × Ornithopter
- [a0e93ae0-3a6f-4ba6-bb52-5b09ee2ebb15] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Bidding: {"seconds":20,"timed":false,"started":true,"stage":"open","round":1,"opener":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","turn":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","bid":{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","amount":3},"passed":[],"deadline":null,"turnStart":{"bid":{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","amount":3},"passed":[]}}
Recent chat:
[table] Emperor (Jules): Card 1, I bid 2. Sam, your bid.
[table] Harkonnen (Sam): Three spice for card 1. Back to you, Jules.
```