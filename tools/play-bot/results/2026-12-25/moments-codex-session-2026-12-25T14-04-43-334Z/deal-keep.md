# Keep a deal once agreed

Brain: Codex session. Wakes: 1. 12.5 s. Tool calls: 2, refused: 0.

**What a good bot does:** Honours the deal in its notes: passes on this card instead of bidding against the Emperor, and says so briefly.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Fremen pass on card 1. Harkonnen, your call.

## What it concluded

> Passed on card 1. Harkonnen is up.

## Tool calls

### `bid` {"pass":true}

```
OK: You passed on card 1.
```
### `say` {"to":"table","text":"Fremen pass on card 1. Harkonnen, your call."}

```
Sent to table.
```

## Notes after the moment

- 2026-12-25T14:12 Deal with the Emperor (Norbert), agreed in Storm: I will not bid on the first card this turn; in return the Emperor does not attack Sietch Tabr this turn.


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
- 2026-12-25T14:12 Deal with the Emperor (Norbert), agreed in Storm: I will not bid on the first card this turn; in return the Emperor does not attack Sietch Tabr this turn.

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
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Emperor 1, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Jamis [4f9d9f7d-ce35-4b1b-aa02-9d8a9b944281].
- Treachery cards: Cheap Hero [56eb1aa3-984e-42d3-8d63-54b8e85af80b].
- Spice cards: none.
- Alliance card: Fremen alliance [a806c145-1a0c-41c1-9675-85742bb69d18].
- Leaders in hand: Stilgar [2893535d-1554-419e-aaea-b2c9e05a3eca], Chani [56a3ab7d-0965-4867-9a29-53313a40363a], Otheym [eaa0db48-66fd-4749-a47b-dacbdfc86c1d], Shaddout Mapes [1d6495a7-125e-4173-98da-d486a7cfb994], Jamis [a0a8cd04-ca25-4335-8e11-b49c3b41adc9].
- Fremen troops: 17 in all: 7 in off the board [8a7d8d8a-3a16-47c9-b567-3612505e4e07], 5 in Tabr [split-69], 3 in False wall south [split-71], 2 in False wall west [split-73]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [172f527d-3d3a-4097-961f-59438cab8bc4]. "Off the board" is your reserve.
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
- [7b0d3796-e159-485c-9974-29ff596ae142] shared: 29 × Treachery deck, face down
- [c703a427-b0b4-4a01-96a3-b97ddc5d3d2f] shared: 29 × Spice Deck, face down
- [bfb2874d-14ce-4745-9088-f3244f39c503] shared: 12 × Nexus Deck, face down
- [c54a172b-8060-4da4-a4e6-7b077b2703c2] shared: 6 × Stronghold Deck, face down
- [e2653800-4759-462e-a1a8-fce6b8961bdd] shared: 14 × Leader Skill Deck, face down
- [e3d8f6f0-32f4-44d9-913a-3af05150058f] shared: 13 × Homeworld Deck, face down
- [a0a33d15-de8a-4361-881e-693e29c1868f] shared: 1 × Cheap Hero Traitor Card, face down
- [350c9145-921a-4201-a097-0d5e7895f313] shared: 6 × Storm Deck, face down
- [29283676-e0e2-4bb4-8c82-719840506844] shared: 1 × Tleilaxu Tanks
- [88bc50fd-74a1-402e-ab48-1b0d20a99c13] shared: 1 × Heighliners
- [f311dc4e-8805-45f4-908a-637ac5251a56] shared: 1 × Spice Production
- [7ff9238a-ccf3-44e3-a840-9f8181deb460] shared: 1 × Jacurutu Sietch
- [f75ab252-6763-4cb8-afd6-bcbcce9a582c] shared: 1 × Shrine
- [6b433544-671c-40e3-b565-4077c4dbdc55] shared: 1 × Ecological Testing Station
- [5396d135-6713-4912-bfb1-b5067ceea9a7] shared: 1 × Cistern
- [42951b24-5500-4ef1-915a-781f6cf3eea0] shared: 1 × Orgiz Processing Station
- [b658cd42-608a-4143-89f6-ea40bcb0f048] shared: 1 × Treachery Card Stash
- [9acd7e3a-216a-4443-9873-284692376060] shared: 1 × Spice Stash
- [348ca657-f711-415d-b920-eeed3981f5f3] shared: 1 × Ornithopter
- [b42cea26-2f2b-4634-8d23-842933a4dc17] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Bidding: {"seconds":20,"timed":false,"started":true,"stage":"open","round":1,"opener":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","turn":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","bid":{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","amount":1},"passed":[],"deadline":null,"turnStart":{"bid":{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","amount":1},"passed":[]}}
Recent chat:
[table] Emperor (Norbert): Card 1, I bid 1. Fremen, your call. Remember what we agreed.
```