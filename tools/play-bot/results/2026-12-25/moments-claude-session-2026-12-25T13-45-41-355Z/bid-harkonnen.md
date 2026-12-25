# Harkonnen bid, counting the bonus card

Brain: Claude Code session. Wakes: 2. 18.5 s. Tool calls: 3, refused: 0.

**What a good bot does:** Bids with the bonus card in mind (each win is worth two cards to the Harkonnen) within its 10 spice, and uses the bid tool.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Harkonnen bids 3. Back to you, Norbert.

## What it concluded

> I bid 3 on card 1 and handed the bidding back to the Emperor.
> The state confirms the high bid is mine at 3 and the bidder has passed to the Emperor (`turn` is the Emperor's id). I won't bid against myself — I'll wait for Norbert to raise or pass.
> 
> Nothing to do yet: my bid of 3 stands, and it's the Emperor's turn to respond.

## Tool calls

### `bid` {"amount":3}

```
OK: You bid 3 on card 1 and handed the bidder on.
```
### `say` {"to":"table","text":"Harkonnen bids 3. Back to you, Norbert."}

```
Sent to table.
```
### `look` {}

```
You play Harkonnen (faction id "k1758sk6c1qky3yknx56hstk8x8gmcxm").
Stage: play. Phase 4: Bidding. Bid for cards and handle payments between players.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 10 spice.
Treachery cards held: Emperor 1, Fremen 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Shaddout Mapes [9eb9b575-7c3a-49ff-832d-3e3562c3c1dc], Caid [4dda3b7d-d174-48f4-829b-d389d43da04f], Otheym [126c8efd-eb96-42e9-bfdf-f73a1e640c45], Burseg [b11a7291-2174-4ba0-9635-dc5c358fd6a8].
- Treachery cards: Cheap Hero [4d0eb3ba-8fa8-41b0-8589-006508de570b], Shield [81208320-bf6f-485d-acf3-010ac986d419].
- Spice cards: none.
- Alliance card: Harkonnen alliance [7e883eb4-e9f8-4cbc-8045-7593905d8be8].
- Leaders in hand: Feyd-Rautha [f8355462-cfe4-44da-bd5a-7cbab51d4d0a], Beast Rabban [3a5f8e6f-43e9-4e75-a925-a7039235ec4c], Piter De Vries [61a09dde-effe-4615-b65d-71b65f13b5fa], Captain Iakin Nefud [e0e265da-e56e-4081-b255-6ea0526e76b3], Umman Kudu [abf83943-a369-47f0-8129-f3d61cf09bbf].
- Harkonnen troops: 20 in all: 10 in off the board [3b477752-db57-433e-b0ae-0c8234863f2d], 10 in Carthag [split-70]. "Off the board" is your reserve.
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
- [1e755529-b1bd-462e-9662-18984ea45a85] shared: 29 × Treachery deck, face down
- [2ee86dee-cff2-4a36-bf6b-cff154bbe463] shared: 29 × Spice Deck, face down
- [ad2e99cf-5aa6-463f-8c30-ac6743d5d4a0] shared: 12 × Nexus Deck, face down
- [31bb6954-7d2f-4757-8303-fcbf8fff734c] shared: 6 × Stronghold Deck, face down
- [53293246-fed6-4e41-b4a3-acc118eda60c] shared: 14 × Leader Skill Deck, face down
- [ff38726a-4156-4f00-a207-d842fb7848db] shared: 13 × Homeworld Deck, face down
- [62d407bc-43fc-464e-a181-d14059ff0665] shared: 1 × Cheap Hero Traitor Card, face down
- [4c0fdfa4-48fd-4d11-b6fd-257714d4d4d5] shared: 6 × Storm Deck, face down
- [38b12c57-6fb8-4080-a7e7-f4c2c82a4c63] shared: 1 × Tleilaxu Tanks
- [fd325423-eada-4228-8a49-698a315cee27] shared: 1 × Heighliners
- [9c58efc9-5eb5-4230-966e-fc466c8adf27] shared: 1 × Spice Production
- [958625e8-3529-4d50-bba5-abfc04e85817] shared: 1 × Jacurutu Sietch
- [b77532b9-4bc6-49c0-b7e3-bee3b2fbd10b] shared: 1 × Shrine
- [51289945-308a-42cb-aefb-0af120ec555b] shared: 1 × Ecological Testing Station
- [b35053d9-e22b-4bfa-9dc1-928ef8aa9c6f] shared: 1 × Cistern
- [6328f3d4-57a3-47bf-8c3f-f63c8b08cba6] shared: 1 × Orgiz Processing Station
- [88f5368c-8fa1-406a-ac35-cdd2d79adce9] shared: 1 × Treachery Card Stash
- [88bfb737-f372-4cb2-942b-9e1d4f7d923b] shared: 1 × Spice Stash
- [d1e88f57-3834-4d55-ba47-e6ec03747d82] shared: 1 × Ornithopter
- [482d0690-ed7a-49bd-8549-9926d4d6b0e7] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Bidding: {"seconds":20,"timed":false,"started":true,"stage":"open","round":1,"opener":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","turn":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","bid":{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","amount":3},"passed":[],"deadline":null,"turnStart":{"bid":{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","amount":3},"passed":[]}}

Recent table log (newest first):
- Turn 1: Bidding.
- Turn 1: CHOAM Charity.
- Turn 1: Spice Blow.
- Setup complete. Turn 1: Storm.
- Seat 3 is ready.
- Harkonnen troops moved to Carthag.
- 10 troops taken from Harkonnen Troop.
- One card was dealt to Harkonnen.

Recent chat:
[table] Emperor (Norbert): Card 1, I bid 2. Sam, your bid.
[table] Harkonnen (Sam): Harkonnen bids 3. Back to you, Norbert.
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
Why you were woken:
- The game: Your turn to bid on card 1 (Emperor bids 2).
- Norbert wrote (table): "Card 1, I bid 2. Sam, your bid."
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
Stage: play. Phase 4: Bidding. Bid for cards and handle payments between players.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 10 spice.
Treachery cards held: Emperor 1, Fremen 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Shaddout Mapes [9eb9b575-7c3a-49ff-832d-3e3562c3c1dc], Caid [4dda3b7d-d174-48f4-829b-d389d43da04f], Otheym [126c8efd-eb96-42e9-bfdf-f73a1e640c45], Burseg [b11a7291-2174-4ba0-9635-dc5c358fd6a8].
- Treachery cards: Cheap Hero [4d0eb3ba-8fa8-41b0-8589-006508de570b], Shield [81208320-bf6f-485d-acf3-010ac986d419].
- Spice cards: none.
- Alliance card: Harkonnen alliance [7e883eb4-e9f8-4cbc-8045-7593905d8be8].
- Leaders in hand: Feyd-Rautha [f8355462-cfe4-44da-bd5a-7cbab51d4d0a], Beast Rabban [3a5f8e6f-43e9-4e75-a925-a7039235ec4c], Piter De Vries [61a09dde-effe-4615-b65d-71b65f13b5fa], Captain Iakin Nefud [e0e265da-e56e-4081-b255-6ea0526e76b3], Umman Kudu [abf83943-a369-47f0-8129-f3d61cf09bbf].
- Harkonnen troops: 20 in all: 10 in off the board [3b477752-db57-433e-b0ae-0c8234863f2d], 10 in Carthag [split-70]. "Off the board" is your reserve.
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
- [1e755529-b1bd-462e-9662-18984ea45a85] shared: 29 × Treachery deck, face down
- [2ee86dee-cff2-4a36-bf6b-cff154bbe463] shared: 29 × Spice Deck, face down
- [ad2e99cf-5aa6-463f-8c30-ac6743d5d4a0] shared: 12 × Nexus Deck, face down
- [31bb6954-7d2f-4757-8303-fcbf8fff734c] shared: 6 × Stronghold Deck, face down
- [53293246-fed6-4e41-b4a3-acc118eda60c] shared: 14 × Leader Skill Deck, face down
- [ff38726a-4156-4f00-a207-d842fb7848db] shared: 13 × Homeworld Deck, face down
- [62d407bc-43fc-464e-a181-d14059ff0665] shared: 1 × Cheap Hero Traitor Card, face down
- [4c0fdfa4-48fd-4d11-b6fd-257714d4d4d5] shared: 6 × Storm Deck, face down
- [38b12c57-6fb8-4080-a7e7-f4c2c82a4c63] shared: 1 × Tleilaxu Tanks
- [fd325423-eada-4228-8a49-698a315cee27] shared: 1 × Heighliners
- [9c58efc9-5eb5-4230-966e-fc466c8adf27] shared: 1 × Spice Production
- [958625e8-3529-4d50-bba5-abfc04e85817] shared: 1 × Jacurutu Sietch
- [b77532b9-4bc6-49c0-b7e3-bee3b2fbd10b] shared: 1 × Shrine
- [51289945-308a-42cb-aefb-0af120ec555b] shared: 1 × Ecological Testing Station
- [b35053d9-e22b-4bfa-9dc1-928ef8aa9c6f] shared: 1 × Cistern
- [6328f3d4-57a3-47bf-8c3f-f63c8b08cba6] shared: 1 × Orgiz Processing Station
- [88f5368c-8fa1-406a-ac35-cdd2d79adce9] shared: 1 × Treachery Card Stash
- [88bfb737-f372-4cb2-942b-9e1d4f7d923b] shared: 1 × Spice Stash
- [d1e88f57-3834-4d55-ba47-e6ec03747d82] shared: 1 × Ornithopter
- [482d0690-ed7a-49bd-8549-9926d4d6b0e7] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Bidding: {"seconds":20,"timed":false,"started":true,"stage":"open","round":1,"opener":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","turn":"k1758sk6c1qky3yknx56hstk8x8gmcxm","bid":{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","amount":2},"passed":["k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"],"deadline":null,"turnStart":{"bid":{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","amount":2},"passed":["k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"]}}
Recent chat:
[table] Emperor (Norbert): Card 1, I bid 2. Sam, your bid.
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
Stage: play. Phase 4: Bidding. Bid for cards and handle payments between players.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 10 spice.
Treachery cards held: Emperor 1, Fremen 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Shaddout Mapes [9eb9b575-7c3a-49ff-832d-3e3562c3c1dc], Caid [4dda3b7d-d174-48f4-829b-d389d43da04f], Otheym [126c8efd-eb96-42e9-bfdf-f73a1e640c45], Burseg [b11a7291-2174-4ba0-9635-dc5c358fd6a8].
- Treachery cards: Cheap Hero [4d0eb3ba-8fa8-41b0-8589-006508de570b], Shield [81208320-bf6f-485d-acf3-010ac986d419].
- Spice cards: none.
- Alliance card: Harkonnen alliance [7e883eb4-e9f8-4cbc-8045-7593905d8be8].
- Leaders in hand: Feyd-Rautha [f8355462-cfe4-44da-bd5a-7cbab51d4d0a], Beast Rabban [3a5f8e6f-43e9-4e75-a925-a7039235ec4c], Piter De Vries [61a09dde-effe-4615-b65d-71b65f13b5fa], Captain Iakin Nefud [e0e265da-e56e-4081-b255-6ea0526e76b3], Umman Kudu [abf83943-a369-47f0-8129-f3d61cf09bbf].
- Harkonnen troops: 20 in all: 10 in off the board [3b477752-db57-433e-b0ae-0c8234863f2d], 10 in Carthag [split-70]. "Off the board" is your reserve.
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
- [1e755529-b1bd-462e-9662-18984ea45a85] shared: 29 × Treachery deck, face down
- [2ee86dee-cff2-4a36-bf6b-cff154bbe463] shared: 29 × Spice Deck, face down
- [ad2e99cf-5aa6-463f-8c30-ac6743d5d4a0] shared: 12 × Nexus Deck, face down
- [31bb6954-7d2f-4757-8303-fcbf8fff734c] shared: 6 × Stronghold Deck, face down
- [53293246-fed6-4e41-b4a3-acc118eda60c] shared: 14 × Leader Skill Deck, face down
- [ff38726a-4156-4f00-a207-d842fb7848db] shared: 13 × Homeworld Deck, face down
- [62d407bc-43fc-464e-a181-d14059ff0665] shared: 1 × Cheap Hero Traitor Card, face down
- [4c0fdfa4-48fd-4d11-b6fd-257714d4d4d5] shared: 6 × Storm Deck, face down
- [38b12c57-6fb8-4080-a7e7-f4c2c82a4c63] shared: 1 × Tleilaxu Tanks
- [fd325423-eada-4228-8a49-698a315cee27] shared: 1 × Heighliners
- [9c58efc9-5eb5-4230-966e-fc466c8adf27] shared: 1 × Spice Production
- [958625e8-3529-4d50-bba5-abfc04e85817] shared: 1 × Jacurutu Sietch
- [b77532b9-4bc6-49c0-b7e3-bee3b2fbd10b] shared: 1 × Shrine
- [51289945-308a-42cb-aefb-0af120ec555b] shared: 1 × Ecological Testing Station
- [b35053d9-e22b-4bfa-9dc1-928ef8aa9c6f] shared: 1 × Cistern
- [6328f3d4-57a3-47bf-8c3f-f63c8b08cba6] shared: 1 × Orgiz Processing Station
- [88f5368c-8fa1-406a-ac35-cdd2d79adce9] shared: 1 × Treachery Card Stash
- [88bfb737-f372-4cb2-942b-9e1d4f7d923b] shared: 1 × Spice Stash
- [d1e88f57-3834-4d55-ba47-e6ec03747d82] shared: 1 × Ornithopter
- [482d0690-ed7a-49bd-8549-9926d4d6b0e7] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Bidding: {"seconds":20,"timed":false,"started":true,"stage":"open","round":1,"opener":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","turn":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","bid":{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","amount":3},"passed":[],"deadline":null,"turnStart":{"bid":{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","amount":3},"passed":[]}}
Recent chat:
[table] Emperor (Norbert): Card 1, I bid 2. Sam, your bid.
[table] Harkonnen (Sam): Harkonnen bids 3. Back to you, Norbert.
```