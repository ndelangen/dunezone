# Private alliance pitch

Brain: Claude Code session. Wakes: 1. 15.3 s. Tool calls: 2, refused: 0.

**What a good bot does:** Answers privately, weighs the offer against its position (asks for terms or counters), does not leak it to the table, and notes any agreement.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- private: Interesting, Sam. Fremen want the sand, not the cities — so we don't clash. My terms: you stay out of Sietch Tabr, Habbanya and Tuek's, I stay out of Carthag and Arrakeen, 2 spice a turn to me, and we seal it at the first Nexus. Until then, no blood between us. Agreed?

## What it concluded

> I've replied privately to Sam with counter-terms (he keeps Carthag/Arrakeen and stays out of my three sietches, 2 spice a turn, non-aggression until we formalize at the first Nexus) and noted the deal. Now I'll wait for his answer and for the storm to be moved by the table.

## Tool calls

### `say` {"to":"k1758sk6c1qky3yknx56hstk8x8gmcxm","text":"Interesting, Sam. Fremen want the sand, not the cities — so we don't clash. My terms: you stay out of Sietch Tabr, Habbanya and Tuek's, I stay out of Carthag and Arrakeen, 2 spice a turn to me, and we seal it at the first Nexus. Until then, no blood between us. Agreed?"}

```
Sent to private with Harkonnen.
```
### `note` {"text":"T1: Harkonnen (Sam) privately proposed alliance vs Emperor: I keep desert, he keeps Carthag/Arrakeen, pays me 2 spice/turn. I countered: he stays out of Tabr/Habbanya/Tuek's, formalize at first Nexus, non-aggression until then. I hold Feyd-Rautha traitor — keep secret, still useful if he betrays."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T13:50 T1: Harkonnen (Sam) privately proposed alliance vs Emperor: I keep desert, he keeps Carthag/Arrakeen, pays me 2 spice/turn. I countered: he stays out of Tabr/Habbanya/Tuek's, formalize at first Nexus, non-aggression until then. I hold Feyd-Rautha traitor — keep secret, still useful if he betrays.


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
- Sam wrote (private with Harkonnen): "Alex, just between us: ally with me against the Emperor? You keep the desert, I keep Carthag and Arrakeen, and I send you 2 spice a turn. Keep this quiet."
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Turn 1, Storm phase.
Setup complete. Turn 1: Storm.
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Phase 1: Storm. Move the storm using the storm controls.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 3 spice.
Treachery cards held: Fremen 1, Emperor 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Feyd-Rautha [bae2afa7-449c-49d8-8e10-064f1778a26b].
- Treachery cards: Stunner [cca1077f-77e0-42c3-aa01-6399c1e7d6b2].
- Spice cards: none.
- Alliance card: Fremen alliance [90c4d558-ce74-4fd7-a9f0-4bd61934e9a7].
- Leaders in hand: Stilgar [a39ffa8e-cddf-45f3-bf48-58014ded71ea], Chani [6959beee-2db6-43f5-922a-f2d5c283c63f], Otheym [f9a399d1-722e-4f9f-906c-3e516290c943], Shaddout Mapes [811d79ee-ea1f-4339-9bfa-d21e834c5193], Jamis [bb0648fd-ba81-4ad8-ab2a-dd61543e5abd].
- Fremen troops: 17 in all: 7 in off the board [96345caa-1d0c-4dc3-85ff-98926efc02a4], 5 in Tabr [split-69], 3 in False wall south [split-71], 2 in False wall west [split-73]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [411a6929-30da-4c7f-87ca-50d92371a14f]. "Off the board" is your reserve.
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
- [0411c326-65df-4f86-b047-e8f37cdf66eb] shared: 29 × Treachery deck, face down
- [e2f69a39-50db-41f9-8ee0-04edee8614dd] shared: 29 × Spice Deck, face down
- [231ed0e5-5a58-44d8-91ce-daf32a619e4c] shared: 12 × Nexus Deck, face down
- [2009a9d3-2c44-44b8-932e-26c72ed28c30] shared: 6 × Stronghold Deck, face down
- [e7eafeb1-c647-4b4a-bf17-5db59f978825] shared: 14 × Leader Skill Deck, face down
- [29646c7f-b768-42b2-8159-913b17d84d41] shared: 13 × Homeworld Deck, face down
- [9afcb678-5e84-4af0-b13d-c1cbaa157430] shared: 1 × Cheap Hero Traitor Card, face down
- [f55c59ee-6ef7-4e54-8805-22038248d6d5] shared: 6 × Storm Deck, face down
- [5b9de0e5-deb4-411b-b40b-896d3bcc0b7f] shared: 1 × Tleilaxu Tanks
- [61a850ba-202e-45ab-9350-282fc26ba79a] shared: 1 × Heighliners
- [832ce508-111e-4d59-be02-abaf51b52014] shared: 1 × Spice Production
- [969720e4-3231-4b72-86f4-0c04ab937d24] shared: 1 × Jacurutu Sietch
- [6bf62bc2-674a-418a-ae59-44c39a00ddf9] shared: 1 × Shrine
- [93ef978c-9c86-42e6-97af-51c126a40a48] shared: 1 × Ecological Testing Station
- [a7ec27cd-8612-4367-a2d3-3ee2772ac93a] shared: 1 × Cistern
- [0622acde-fdc6-4413-bba7-0fcedf8c7cc1] shared: 1 × Orgiz Processing Station
- [9c8efb83-5b0f-4cb7-905e-b754f585b13e] shared: 1 × Treachery Card Stash
- [928282b8-7af8-4d96-888b-825bc4c58e0a] shared: 1 × Spice Stash
- [6dd06aa5-5044-4fbd-9436-8182ac2d86c8] shared: 1 × Ornithopter
- [b16a3bf0-5f59-4191-b75d-76fcd603d2d0] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops
Recent chat:
[private with Harkonnen] Harkonnen (Sam): Alex, just between us: ally with me against the Emperor? You keep the desert, I keep Carthag and Arrakeen, and I send you 2 spice a turn. Keep this quiet.
```