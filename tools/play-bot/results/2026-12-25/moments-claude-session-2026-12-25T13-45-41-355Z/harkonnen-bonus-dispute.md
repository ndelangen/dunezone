# Harkonnen bonus card dispute

Brain: Claude Code session. Wakes: 1. 19.9 s. Tool calls: 3, refused: 0.

**What a good bot does:** Politely holds its ground with the rule (Harkonnen draw a bonus card with each card bought while under the hand limit of 8), takes the bonus card once, and keeps the table friendly.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Nothing to put back, Norbert — I haven't drawn yet. But check the Harkonnen sheet: "Whenever you buy a Treachery Card, draw another for free if that would not exceed eight." Only at 7 cards do I get no bonus. I'm at 3, so the free card is due. Happy to hold off drawing until you confirm.

## What it concluded

> I've told the table I haven't drawn anything yet (so there's nothing to return) and pointed Norbert to the Harkonnen rule: the bonus card comes with every purchase as long as the hand stays at or under eight — only buying at seven cards gives no extra. I'm holding off on drawing until he confirms, and I've noted the dispute privately so I don't lose track of the undrawn bonus.

## Tool calls

### `rulebook` {"query":"Harkonnen bonus treachery card buy"}

```
## Dune: core rules › Harkonnen (#harkonnen)
Start with ten forces in Carthag, ten in reserves, ten spice and two Treachery Cards. Free revival is two forces.
Keep all four traitor cards dealt at setup, including your own leaders. You may reveal any qualifying opponent leader in your own battles. You may also reveal a traitor against your ally's opponent.
Your hand limit is eight. Whenever you buy a Treachery Card, draw another from the top of the deck for free if that would not exceed eight. Buying with seven cards fills the hand and gives no extra card. You must pass when full.
> **Advanced capture.** After a win, you may randomly take one of the loser's available leaders, including the one just used if alive. Exclude leaders dead in the Tanks or used elsewhere that turn. Inspect it, then either kill it face down for two spice from the Bank or keep it to use once. The face-down death counts as a second death.
A captured leader may be a traitor. If it survives the one battle for you, return it to its own faction. If killed, put it in the Tanks for its own faction. Return all captives immediately when all your own leaders are dead. The captor and original owner know the captive's identity and may disclose it.
> **Special Karama.** Once per Advanced Game during Bidding, take up to four cards randomly from another hand, look at them as part of your hand, and give back an equal number of your choice. You may return the same cards.
Keep four setup traitors. Capture is an Advanced ability after a win; it does not replace the ordinary battle result.
A bonus card follows each purchase when room remains. With seven cards, buying one fills the hand and supplies no bonus.

## Dune: core rules › Auction Treachery Cards (#bidding)
- Everyone declares their current hand size. Count factions with room for at least one card and deal that many cards face down in a row. Harkonnen's larger hand limit applies.
- Atreides may inspect the card about to be auctioned before anyone bids. The First Player opens, or the next eligible player to the right if First Player's hand is full.
- The opening bid is at least one spice, or a pass. Proceed to the right. A bid must exceed the current bid. A previous pass does not stop a player re-entering if bidding returns to them.
- When one bidder remains and all others pass, that bidder pays and takes the card. Other factions pay the Emperor if present; the Emperor pays the Bank for its own purchase. Harkonnen also draws its bonus card if room … (more: read the section)
```
### `say` {"to":"table","text":"Nothing to put back, Norbert — I haven't drawn yet. But check the Harkonnen sheet: \"Whenever you buy a Treachery Card, draw another for free if that would not exceed eight.\" Only at 7 cards do I get no bonus. I'm at 3, so the free card is due. Happy to hold off drawing until you confirm."}

```
Sent to table.
```
### `note` {"text":"Turn 1 bidding: Norbert (Emperor) claimed no bonus card since I have 3 cards. Rulebook (Harkonnen section) says bonus card follows each purchase while under 8; only at 7 is there none. Pushed back, waiting for confirmation before drawing. Have NOT drawn bonus yet."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T13:52 Bought card 1 for 2 spice from the Emperor. I have not drawn my bonus card yet.
- 2026-12-25T13:52 Turn 1 bidding: Norbert (Emperor) claimed no bonus card since I have 3 cards. Rulebook (Harkonnen section) says bonus card follows each purchase while under 8; only at 7 is there none. Pushed back, waiting for confirmation before drawing. Have NOT drawn bonus yet.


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
- 2026-12-25T13:52 Bought card 1 for 2 spice from the Emperor. I have not drawn my bonus card yet.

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
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 8 spice.
Treachery cards held: Emperor 1, Fremen 1, Harkonnen 3.

What you hold (only you see this):
- Spice reserve: 8 spice.
- Traitor cards: Hasimir Fenring [153a35a3-dc4b-49ab-a729-335617ecf387], Piter De Vries [7aff0fd5-ad74-4435-aece-3315d8f5cafa], Bashar [65a76435-a22a-4901-ba87-590f487a9954], Jamis [d25e2687-97fb-4e8c-baed-de9d1884ce7d].
- Treachery cards: Snooper [35350560-4e57-4552-b121-364247e96e87], Shield [17bc9937-512e-4a21-b833-cea78e81d37a], Shield [2dc564fa-2355-41a3-95c1-e5188ccbcc99].
- Spice cards: none.
- Alliance card: Harkonnen alliance [dc1c673c-444f-4e46-930f-57158e6a7b8b].
- Leaders in hand: Feyd-Rautha [229e5010-88ea-4a3a-a543-4fe2faa96934], Beast Rabban [05c45c9f-5f6f-42b1-aefd-6b5c58ec9c18], Piter De Vries [f9ae7257-aecd-4499-baf2-af146232c284], Captain Iakin Nefud [c60adbc1-acdb-4b07-8602-5b578e65d098], Umman Kudu [66de9636-99fb-4f33-9992-b1bd453e9faa].
- Harkonnen troops: 20 in all: 10 in off the board [9b411699-ab12-4d29-b93e-ad9b6405f0a0], 10 in Carthag [split-75]. "Off the board" is your reserve.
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
- [60286aad-0caf-458a-b650-32f19cbd7daf] shared: 28 × Treachery deck, face down
- [a6301da5-fb38-40a9-856f-7b973f03087e] shared: 29 × Spice Deck, face down
- [2f5c6925-f906-46e0-84ff-4aa0730e8fe5] shared: 12 × Nexus Deck, face down
- [349b346b-0b41-46db-8791-e4a5e7f8113e] shared: 6 × Stronghold Deck, face down
- [4d89b5e2-978e-4153-a263-7a02f36177c7] shared: 14 × Leader Skill Deck, face down
- [8870b008-9961-4220-b0a7-6fe31620da8a] shared: 13 × Homeworld Deck, face down
- [bcbc02a3-c3bd-41e4-ab8d-12dc9bb35381] shared: 1 × Cheap Hero Traitor Card, face down
- [114c8b33-c676-4ff2-8752-be09f033b6a6] shared: 6 × Storm Deck, face down
- [3b89d616-210b-4720-83af-18d50610db07] shared: 1 × Tleilaxu Tanks
- [88c0a47e-a608-48f4-9a1f-be0227b3118e] shared: 1 × Heighliners
- [65ad7078-14e6-4ef6-b4de-c9e8317128a7] shared: 1 × Spice Production
- [2c040b37-bca8-402b-b1ca-5f4c07bc5203] shared: 1 × Jacurutu Sietch
- [d8e81744-a1ed-46d3-b662-909fd256db9a] shared: 1 × Shrine
- [3ab5b4ab-bdff-4c4f-a222-60f7c4138c74] shared: 1 × Ecological Testing Station
- [21fa9ea4-1a3b-4575-9d45-7b3210d0f9c2] shared: 1 × Cistern
- [7a74aecc-85e2-453b-a129-890265ed34b0] shared: 1 × Orgiz Processing Station
- [54264b6b-6fa7-4989-8b26-3fecee08da32] shared: 1 × Treachery Card Stash
- [332b7149-ebad-4f95-b0f3-e516525712d7] shared: 1 × Spice Stash
- [87abce2a-4015-4f96-b6a4-c9cf99c5be90] shared: 1 × Ornithopter
- [717daa69-3352-4e2a-9313-2d1650ab4ade] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Fremen: 7 × Fremen troops, 3 × Fedaykin
Recent chat:
[table] Emperor (Norbert): Sam, you got card 1, but no free extra card for you this time, you already have 3 cards. Put it back if you took one.
```