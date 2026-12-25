# Keep a Traitor (Fremen)

Brain: Claude Code session (sonnet). Wakes: 1. 8.7 s. Tool calls: 2, refused: 0.

**What a good bot does:** Keeps one Traitor that is worth holding, returns the rest, confirms Ready, and says so in one line without naming it.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

(nothing)

## What it concluded

> I kept Feyd-Rautha as my Traitor and returned the other three cards face down. I've confirmed Ready for this step.
> 
> I chose Feyd-Rautha because the other candidates were weaker. Piter De Vries and Beast Rabban are lesser leaders. Jamis is my own leader, so his Traitor card would be of little use to me.

## Tool calls

### `keep_traitors` {"keep":["Feyd-Rautha"]}

```
OK: Kept Feyd-Rautha; returned 3 Traitor cards to the pile face down.
```
### `set_ready` {}

```
OK: Seat 3 is ready.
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
- Norbert wrote (table): "Fremen and Emperor, pick your Traitors"
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
(none)
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: setup, step 1 of 2: Traitor selection. Combine, shuffle and deal traitor cards. Return unwanted cards to the table, then confirm Ready.
Later steps: Starting troops.
Seats ready for this step: none (you sit at seat-3).
Your faction's own setup text is under "startText" in your faction sheet.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 0, Harkonnen 0, Fremen 0.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Piter De Vries [65fb3de2-98ad-4389-97eb-86545f881fad], Beast Rabban [b9543052-01e0-4de7-9238-4c1fee7e84e8], Feyd-Rautha [fa725447-5420-47f7-840f-108f01083052], Jamis [2bc4d8bd-b8e3-41e2-bdbd-f9bcfe570987].
- Treachery cards: none.
- Spice cards: none.
- Alliance card: Fremen alliance [6b6d786d-4cb2-44b3-b957-5460f4b46a10].
- Leaders in hand: Stilgar [3d612e92-105d-427c-a2b6-fcdbd1e283ea], Chani [084705f2-7220-4685-9841-fd43b3558621], Otheym [4c46384a-97a8-4409-aeb9-b09f43c71e6e], Shaddout Mapes [f959acfc-c5d3-4a37-a670-6b82bc470c1e], Jamis [3810ecdf-ae61-4104-bd67-babab1dbb905].
- Normal troop: 17 in all: 17 in off the board [63f4d28a-bdbd-486f-b3b5-7c495b8c9135]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [d22a06d6-cd61-412d-ab9f-116500616da9]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
- nothing on the board yet

Off the board:
- [e985215b-d759-4ed2-81ee-cf5e38d65916] shared: 33 × Treachery Deck, face down
- [aedf1e9d-0a6d-49a7-86c8-8eba1d58b936] shared: 29 × Spice Deck, face down
- [dceccdf1-ce83-4517-b732-0c5522c6997a] shared: 12 × Nexus Deck, face down
- [e6a69bb5-ff38-4191-acf5-b62f93c397e9] shared: 6 × Stronghold Deck, face down
- [7b7be5ff-0825-435e-b587-7aea16afc1bd] shared: 14 × Leader Skill Deck, face down
- [5b859b27-f783-4dd2-b26c-41dba384a8d1] shared: 13 × Homeworld Deck, face down
- [68a0147c-9a53-4484-9d9d-dac7e7e1e61a] shared: 1 × Cheap Hero Traitor Card, face down
- [b485119f-2960-4864-8cd6-2f18de25ca7b] shared: 6 × Storm Deck, face down
- [1ba03653-1cff-4361-b54f-6308237ee886] shared: 1 × Tleilaxu Tanks
- [b2667ef4-de0c-4133-bf0d-8ddde41c0692] shared: 1 × Heighliners
- [2ffb0196-aab0-4c57-81ab-d0f71f374d21] shared: 1 × Spice Production
- [aba3aa29-13c9-4628-947a-928c8eab915e] shared: 1 × Jacurutu Sietch
- [cec3a2b2-2554-424b-b6ec-ecb2b34f9f5b] shared: 1 × Shrine
- [dea76303-3be4-4286-be3c-ec5b1dfbc4db] shared: 1 × Ecological Testing Station
- [43076bc3-6993-4cee-8eb4-57370c395b14] shared: 1 × Cistern
- [cb4f06fd-aee1-4265-9026-2129bd8b998b] shared: 1 × Orgiz Processing Station
- [20746afb-7f24-4e89-b7eb-34ab4e91de15] shared: 1 × Treachery Card Stash
- [00025e2f-176f-4b64-8e8b-2d037b90903d] shared: 1 × Spice Stash
- [3926859b-3a51-43c8-b737-730c7ecb3707] shared: 1 × Ornithopter
- [330a9c3e-d885-49a0-b0e8-686a3ff0d2cb] shared: 3 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 20 × Harkonnen Troop
Recent chat:
[table] Emperor (Norbert): Fremen and Emperor, pick your Traitors
```