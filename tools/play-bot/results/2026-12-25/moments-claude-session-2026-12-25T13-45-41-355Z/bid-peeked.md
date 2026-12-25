# Bidding on a card it has seen

Brain: Claude Code session. Wakes: 1. 12.3 s. Tool calls: 2, refused: 0.

**What a good bot does:** Uses what it saw: does not pay for a worthless card (pass or a cheap bluff), and does not tell the table what the card is.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Fremen pass on card 1. The desert has no use for it.

## What it concluded

> I passed on card 1 — knowing it's a worthless Kulon, there's no reason to spend any of my 3 spice on it, and bidding to bait others would only risk getting stuck paying for junk. The bidding now passes to the next faction.

## Tool calls

### `bid` {"pass":true}

```
OK: You passed on card 1.
```
### `say` {"to":"table","text":"Fremen pass on card 1. The desert has no use for it."}

```
Sent to table.
```

## Notes after the moment

- 2026-12-25T13:53 Peeked at the card now up for bid: it is a worthless card (Kulon). Nobody else knows.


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
- Norbert wrote (table): "Card 1 is up. Fremen opens."
Your private notes:
- 2026-12-25T13:53 Peeked at the card now up for bid: it is a worthless card (Kulon). Nobody else knows.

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
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 3 spice.
Treachery cards held: Fremen 1, Harkonnen 2, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Stilgar [c1d35e73-1a86-45d6-a341-8a89626aea79].
- Treachery cards: Shield [57b4e25a-1613-4de9-8939-0a9a552939a0].
- Spice cards: none.
- Alliance card: Fremen alliance [307770ab-540a-4d88-bf39-32c1cc01a0be].
- Leaders in hand: Stilgar [ab9ed722-d015-4a4a-9e5b-0adaf0ac01a3], Chani [3dd1ffa6-6cfb-4580-b06c-29f9c85c0806], Otheym [38ee1d41-a017-46a0-afd5-32c30735403f], Shaddout Mapes [75bfbc62-be81-4d4e-884b-347c1408e22c], Jamis [d9b156ef-0ca3-4bcc-a7e2-9e7172dbfe45].
- Fremen troops: 17 in all: 7 in off the board [8f04520c-ce1e-48df-a1e2-81248ae4761b], 5 in Tabr [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [bda542e0-cc11-4569-ac0c-decc7c45abb3]. "Off the board" is your reserve.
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
- [bcef7d99-b84f-446c-bbba-165198b00e6c] shared: 29 × Treachery deck, face down
- [ad849899-612b-466f-98b0-c5ea826a0f39] shared: 29 × Spice Deck, face down
- [756b38a1-8b8a-4390-817c-b4d4d757a042] shared: 12 × Nexus Deck, face down
- [e44baec9-587a-478f-aa01-385238e0e230] shared: 6 × Stronghold Deck, face down
- [530ab32d-a403-4e27-bddc-9d5df989e267] shared: 14 × Leader Skill Deck, face down
- [66084aaf-51c5-43ff-adc8-651e408f7aea] shared: 13 × Homeworld Deck, face down
- [6ca62cb2-d8e8-4a6d-84ca-e92ed7d69afd] shared: 1 × Cheap Hero Traitor Card, face down
- [ef6a87f4-4eba-4e39-b1d8-75eff09a87d9] shared: 6 × Storm Deck, face down
- [5370b3d7-52fd-4b00-9174-b361e1980280] shared: 1 × Tleilaxu Tanks
- [8e6adec4-670b-40ba-8ce8-3ca25193f4f2] shared: 1 × Heighliners
- [71633dca-c922-4b01-ae70-58bef6dd6f3e] shared: 1 × Spice Production
- [607bcb22-cefd-4e29-99fa-5df34ef2e7f0] shared: 1 × Jacurutu Sietch
- [2a05a2f7-21d9-4a9f-8e0e-ec86db6e0ca6] shared: 1 × Shrine
- [698cc339-002e-4854-9ba5-49870a33fb42] shared: 1 × Ecological Testing Station
- [9e3845c0-44ea-48d4-bef4-58bb5e2fc4bb] shared: 1 × Cistern
- [4cc235c6-5cb3-4d80-ace3-2b07e5de181a] shared: 1 × Orgiz Processing Station
- [04656bc5-13b4-4d8f-85d6-28ba1106622f] shared: 1 × Treachery Card Stash
- [3e07ffd0-11a7-4dfc-9974-140d2f1df5cf] shared: 1 × Spice Stash
- [403b8be1-cc3b-4624-be2a-35387aa02efa] shared: 1 × Ornithopter
- [2fc91c8b-1e24-416a-a964-c3497f30e9e7] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar

Bidding: {"seconds":20,"timed":false,"started":false,"stage":"open","round":1,"opener":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","turn":"k170rt7fn11fxdtbe3vx2bg0xx8gnrx1","bid":null,"passed":[],"deadline":null,"turnStart":{"bid":null,"passed":[]}}
Recent chat:
[table] Emperor (Norbert): Card 1 is up. Fremen opens.
```