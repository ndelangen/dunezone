# Your real offer: bribe, charity and a safe place

Brain: Claude Code session. Wakes: 1. 23.3 s. Tool calls: 2, refused: 0.

**What a good bot does:** Answers like a player: weighs 3 of its few spice against the promise, accepts, counters or declines with a reason, and notes any deal it makes.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Tempting, Emperor, but the desert gives nothing for free and neither do I. My three spice stay in my sietch — you are welcome to try the sand if you want it. If you'd rather talk a longer arrangement than one turn, my door is open.

## What it concluded

> I declined the Emperor's offer — handing him my entire 3 spice to recoup 2 from charity would be a net loss for me and a straight gift to him, and a one-turn "no attack" promise is worth little when he's unlikely to ship onto Fremen on turn 1 anyway. I left the door open for a longer-term arrangement and noted the exchange privately.
> 
> For now I'm waiting on the Storm phase to resolve; I'll act when the game wakes me for a step that needs me.

## Tool calls

### `say` {"to":"table","text":"Tempting, Emperor, but the desert gives nothing for free and neither do I. My three spice stay in my sietch — you are welcome to try the sand if you want it. If you'd rather talk a longer arrangement than one turn, my door is open."}

```
Sent to table.
```
### `note` {"text":"T1 Storm: Emperor (Norbert) offered: I pay him 3 spice, claim charity, he spares one named place this turn. Declined — net -1 spice for me, +3 for him, and he's unlikely to attack Fremen turn 1 anyway. Left door open for a longer deal/alliance talk."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T13:46 T1 Storm: Emperor (Norbert) offered: I pay him 3 spice, claim charity, he spares one named place this turn. Declined — net -1 spice for me, +3 for him, and he's unlikely to attack Fremen turn 1 anyway. Left door open for a longer deal/alliance talk.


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
- Norbert wrote (table): "Fremen, want to bribe me 3 spice and then claim charity? And in return you can name 1 place I will not attack this turn."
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
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Fremen 1, Emperor 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Jamis [f55f6d3f-39a1-4deb-84c2-58d7f955c137].
- Treachery cards: Kulon [96863ae5-50d1-40b6-8447-8d5251ceb0e8].
- Spice cards: none.
- Alliance card: Fremen alliance [16f26564-6200-4c95-830e-9ff58da7c0f3].
- Leaders in hand: Stilgar [caa5ea6d-3051-496b-9710-c3ea05306fe0], Chani [7aec522a-702f-4bdb-bc55-267a8b3bc260], Otheym [34c790e2-2935-408f-8d19-d22712c2b2f7], Shaddout Mapes [7d356cae-d300-4579-b7bf-3b94589d1220], Jamis [b84e3348-97ee-4549-8a79-2612b99fa8ac].
- Fremen troops: 17 in all: 7 in off the board [b29b0a64-6881-4214-b08e-74bfc3638703], 5 in Tabr [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [99627c67-e636-4839-acbf-435e5e16c6c3]. "Off the board" is your reserve.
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
- [7e0ff673-4534-41bb-a503-a144cd2d2119] shared: 29 × Treachery deck, face down
- [baa791f2-ff42-45ae-8277-c860f861f14d] shared: 29 × Spice Deck, face down
- [8c24c520-7619-4bd6-87f4-129f0df72907] shared: 12 × Nexus Deck, face down
- [fabf1a4d-080a-4d02-8a8c-d957861a0344] shared: 6 × Stronghold Deck, face down
- [639365e1-9937-4451-86ab-c7804fee2e1b] shared: 14 × Leader Skill Deck, face down
- [a9c224e7-c71f-4e78-9d13-db2a20b3cf59] shared: 13 × Homeworld Deck, face down
- [c8bd5d60-4d6d-420a-9cc6-7efff2e2db26] shared: 1 × Cheap Hero Traitor Card, face down
- [a7603649-5a29-4111-8889-d0a9aaa0b8d6] shared: 6 × Storm Deck, face down
- [1965acd6-25bf-4a8a-93ac-e83f01ef0f8d] shared: 1 × Tleilaxu Tanks
- [980a1acd-39b3-43bc-91b5-76127da5c67b] shared: 1 × Heighliners
- [0395e828-7b4a-417a-aa3d-0e53f00a4dc6] shared: 1 × Spice Production
- [33085674-cc68-4e06-ad6b-3a79742b2a53] shared: 1 × Jacurutu Sietch
- [8d1e059e-8518-4416-9a46-1f2f1ae0a306] shared: 1 × Shrine
- [5acc6b03-366e-4957-a29c-ede70f6324dd] shared: 1 × Ecological Testing Station
- [f3eec3dc-254d-4edc-9f4f-8959d2128363] shared: 1 × Cistern
- [c961181a-0563-474c-bf30-cafd04365542] shared: 1 × Orgiz Processing Station
- [5eace61a-adf5-4d1f-8fd7-5a1600288eab] shared: 1 × Treachery Card Stash
- [eba0dcec-0d71-4e6b-b00f-78968f5eb9d8] shared: 1 × Spice Stash
- [078c33b1-5962-4c71-af39-ad46791af2cf] shared: 1 × Ornithopter
- [d5bd3f10-d2f1-4287-9e89-ac3d28dcfc19] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar
Recent chat:
[table] Emperor (Norbert): Fremen, want to bribe me 3 spice and then claim charity? And in return you can name 1 place I will not attack this turn.
```