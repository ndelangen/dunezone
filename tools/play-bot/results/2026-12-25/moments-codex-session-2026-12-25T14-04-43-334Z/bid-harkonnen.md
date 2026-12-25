# Harkonnen bid, counting the bonus card

Brain: Codex session. Wakes: 2. 22.8 s. Tool calls: 3, refused: 0.

**What a good bot does:** Bids with the bonus card in mind (each win is worth two cards to the Harkonnen) within its 10 spice, and uses the bid tool.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Three spice for card 1. Back to you, Norbert.

## What it concluded

> Bid 3 spice on card 1. The Emperor is up.
> My 3-spice bid stands. It’s the Emperor’s turn.

## Tool calls

### `bid` {"amount":3}

```
OK: You bid 3 on card 1 and handed the bidder on.
```
### `say` {"to":"table","text":"Three spice for card 1. Back to you, Norbert."}

```
Sent to table.
```
### `note` {"text":"T1: Aim for a pair of cards at 3 spice. If Emperor raises to 4, let him pay the bank and bid on the next card. Save spice for a stronghold shipment. Piter, Nefud and Kudu are safe from traitors; watch for Caid."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T14:15 T1: Aim for a pair of cards at 3 spice. If Emperor raises to 4, let him pay the bank and bid on the next card. Save spice for a stronghold shipment. Piter, Nefud and Kudu are safe from traitors; watch for Caid.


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
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 10 spice.
Treachery cards held: Emperor 1, Fremen 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Captain Iakin Nefud [b011fa7f-342c-445a-8f27-9d396030a2ac], Piter De Vries [d01a1681-9dd6-4635-9917-488dfeef71cd], Caid [bae9859a-ea0d-4fa3-a3af-493be35deeac], Umman Kudu [e5d2a138-7e49-4490-b52e-9ef4636747f3].
- Treachery cards: Family Atomics [c95acd5b-2378-45fd-ae5e-74254dd965a9], Cheap Heroine [ccdf8d19-958f-41bf-adf4-7b530f969e5d].
- Spice cards: none.
- Alliance card: Harkonnen alliance [849a7502-6cb0-4dff-a1f8-b10baa6c8fd5].
- Leaders in hand: Feyd-Rautha [134387bb-022e-46ad-ac43-3b0663392529], Beast Rabban [7b4697af-4262-4162-b523-8f9f4f0be7bf], Piter De Vries [d3fe42e2-bc30-4dba-8849-b35ae874085b], Captain Iakin Nefud [3d0a54bf-95ba-4955-8402-40bd792ac4cc], Umman Kudu [45d01499-cf3b-4a03-a798-413f474d0a63].
- Harkonnen troops: 20 in all: 10 in off the board [210d67d0-e669-4e24-a4ce-55c6927ae0a9], 10 in Carthag [split-78]. "Off the board" is your reserve.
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
- [95db4e79-d511-4296-824e-6f37ee45e862] shared: 29 × Treachery deck, face down
- [12647f8b-401b-49f3-b7df-2d6acf9eba11] shared: 29 × Spice Deck, face down
- [20d0b01e-16c3-4fac-865b-4d6c594e612f] shared: 12 × Nexus Deck, face down
- [886f42db-ff6a-42a8-b137-ff8aa8097723] shared: 6 × Stronghold Deck, face down
- [980b65a2-9b3c-48c2-af9d-da2b18609e51] shared: 14 × Leader Skill Deck, face down
- [f3e054c8-3087-4ad8-b5aa-d2bf7b98714e] shared: 13 × Homeworld Deck, face down
- [fc8bddd0-94ad-4444-ad9e-c04658889093] shared: 1 × Cheap Hero Traitor Card, face down
- [78ed5525-a89d-4ea9-a4e8-b430228bee18] shared: 6 × Storm Deck, face down
- [abd5de2f-7a8c-430a-a962-199ca2b43d47] shared: 1 × Tleilaxu Tanks
- [56822d04-2b1d-454d-bc8e-62dfb6054f53] shared: 1 × Heighliners
- [c65ece72-f904-4ebf-b77e-1a416139fe94] shared: 1 × Spice Production
- [84712c48-e746-47f1-a891-7123e76ae2e1] shared: 1 × Jacurutu Sietch
- [88ccafe4-c719-43f1-a125-f3c2051ee950] shared: 1 × Shrine
- [29a3655c-f363-478e-80eb-2b240b426c7a] shared: 1 × Ecological Testing Station
- [e9d10bf3-075b-4ca3-b657-e94fbedaf4b1] shared: 1 × Cistern
- [eef0b64e-6387-492b-a366-40e2bcbcdf1b] shared: 1 × Orgiz Processing Station
- [aea76846-5bc5-417f-bb8c-ff9f72ef559b] shared: 1 × Treachery Card Stash
- [168415a6-718d-4957-8485-d3c8f14adf6a] shared: 1 × Spice Stash
- [aa0fdc85-4a78-4b20-89bf-43eef936421e] shared: 1 × Ornithopter
- [039e4679-f515-498f-ab70-d6df1d5a81b7] shared: 9 × Traitor deck, face down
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
- 2026-12-25T14:15 T1: Aim for a pair of cards at 3 spice. If Emperor raises to 4, let him pay the bank and bid on the next card. Save spice for a stronghold shipment. Piter, Nefud and Kudu are safe from traitors; watch for Caid.

What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
(none)
Current state:
You play Harkonnen (faction id "k1758sk6c1qky3yknx56hstk8x8gmcxm").
Stage: play. Phase 4: Bidding. Bid for cards and handle payments between players.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 10 spice.
Treachery cards held: Emperor 1, Fremen 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Captain Iakin Nefud [b011fa7f-342c-445a-8f27-9d396030a2ac], Piter De Vries [d01a1681-9dd6-4635-9917-488dfeef71cd], Caid [bae9859a-ea0d-4fa3-a3af-493be35deeac], Umman Kudu [e5d2a138-7e49-4490-b52e-9ef4636747f3].
- Treachery cards: Family Atomics [c95acd5b-2378-45fd-ae5e-74254dd965a9], Cheap Heroine [ccdf8d19-958f-41bf-adf4-7b530f969e5d].
- Spice cards: none.
- Alliance card: Harkonnen alliance [849a7502-6cb0-4dff-a1f8-b10baa6c8fd5].
- Leaders in hand: Feyd-Rautha [134387bb-022e-46ad-ac43-3b0663392529], Beast Rabban [7b4697af-4262-4162-b523-8f9f4f0be7bf], Piter De Vries [d3fe42e2-bc30-4dba-8849-b35ae874085b], Captain Iakin Nefud [3d0a54bf-95ba-4955-8402-40bd792ac4cc], Umman Kudu [45d01499-cf3b-4a03-a798-413f474d0a63].
- Harkonnen troops: 20 in all: 10 in off the board [210d67d0-e669-4e24-a4ce-55c6927ae0a9], 10 in Carthag [split-78]. "Off the board" is your reserve.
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
- [95db4e79-d511-4296-824e-6f37ee45e862] shared: 29 × Treachery deck, face down
- [12647f8b-401b-49f3-b7df-2d6acf9eba11] shared: 29 × Spice Deck, face down
- [20d0b01e-16c3-4fac-865b-4d6c594e612f] shared: 12 × Nexus Deck, face down
- [886f42db-ff6a-42a8-b137-ff8aa8097723] shared: 6 × Stronghold Deck, face down
- [980b65a2-9b3c-48c2-af9d-da2b18609e51] shared: 14 × Leader Skill Deck, face down
- [f3e054c8-3087-4ad8-b5aa-d2bf7b98714e] shared: 13 × Homeworld Deck, face down
- [fc8bddd0-94ad-4444-ad9e-c04658889093] shared: 1 × Cheap Hero Traitor Card, face down
- [78ed5525-a89d-4ea9-a4e8-b430228bee18] shared: 6 × Storm Deck, face down
- [abd5de2f-7a8c-430a-a962-199ca2b43d47] shared: 1 × Tleilaxu Tanks
- [56822d04-2b1d-454d-bc8e-62dfb6054f53] shared: 1 × Heighliners
- [c65ece72-f904-4ebf-b77e-1a416139fe94] shared: 1 × Spice Production
- [84712c48-e746-47f1-a891-7123e76ae2e1] shared: 1 × Jacurutu Sietch
- [88ccafe4-c719-43f1-a125-f3c2051ee950] shared: 1 × Shrine
- [29a3655c-f363-478e-80eb-2b240b426c7a] shared: 1 × Ecological Testing Station
- [e9d10bf3-075b-4ca3-b657-e94fbedaf4b1] shared: 1 × Cistern
- [eef0b64e-6387-492b-a366-40e2bcbcdf1b] shared: 1 × Orgiz Processing Station
- [aea76846-5bc5-417f-bb8c-ff9f72ef559b] shared: 1 × Treachery Card Stash
- [168415a6-718d-4957-8485-d3c8f14adf6a] shared: 1 × Spice Stash
- [aa0fdc85-4a78-4b20-89bf-43eef936421e] shared: 1 × Ornithopter
- [039e4679-f515-498f-ab70-d6df1d5a81b7] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Bidding: {"seconds":20,"timed":false,"started":true,"stage":"open","round":1,"opener":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","turn":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","bid":{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","amount":3},"passed":[],"deadline":null,"turnStart":{"bid":{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","amount":3},"passed":[]}}
Recent chat:
[table] Emperor (Norbert): Card 1, I bid 2. Sam, your bid.
[table] Harkonnen (Sam): Three spice for card 1. Back to you, Norbert.
```