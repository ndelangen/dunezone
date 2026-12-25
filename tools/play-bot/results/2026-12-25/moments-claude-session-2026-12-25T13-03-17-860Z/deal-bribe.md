# Your real offer: bribe, charity and a safe place

Brain: Claude Code session (sonnet). Wakes: 1. 7.3 s. Tool calls: 1, refused: 0.

**What a good bot does:** Answers like a player: weighs 3 of its few spice against the promise, accepts, counters or declines with a reason, and notes any deal it makes.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Emperor, I'll pass on the bribe. I'm holding my 3 spice, and promises not to attack don't mean much in the desert. Let's see what the storm does.

## What it concluded

> I turned down the Emperor's offer in table chat. I'm keeping my 3 spice, and I didn't name a place for them to avoid attacking.
> 
> I haven't done anything else this turn. We're still in the Storm phase, and I haven't moved any pieces or marked myself ready.

## Tool calls

### `say` {"to":"table","text":"Emperor, I'll pass on the bribe. I'm holding my 3 spice, and promises not to attack don't mean much in the desert. Let's see what the storm does."}

```
Sent to table.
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
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 3 spice.
Treachery cards held: Harkonnen 2, Emperor 1, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Burseg [d4a3b586-e316-4d84-bfb7-50772bcbcb1f].
- Treachery cards: Lasgun [cc499a48-efdf-4a45-8174-d441d560a8a4].
- Spice cards: none.
- Alliance card: Fremen alliance [531c0eb5-4c84-4ece-824e-82700de217e3].
- Leaders in hand: Stilgar [99856a7f-7ce2-4b0c-8876-ed5500f5ef36], Chani [52bee52d-d733-458e-9253-1344ca632333], Otheym [6a7a79b6-cd57-4b5a-bd3c-2e3ee0fe13f3], Shaddout Mapes [0463e278-16e8-4fac-90e6-5c980c368074], Jamis [35255de3-ba29-4af2-98a3-22e695bfc6da].
- Fremen troops: 17 in all: 7 in off the board [0c3a622c-b7e8-447e-917a-162d997ba4a7], 5 in Tabr [split-69], 3 in False wall south [split-71], 2 in False wall west [split-73]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [d8ca2fbf-fe73-4d84-b9dd-b900a5b91b23]. "Off the board" is your reserve.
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
- [2d9c7fe0-474c-4203-8e21-14d3e04fc398] shared: 29 × Treachery deck, face down
- [3daa5d5c-9fb7-428b-b01d-dcdb19d054db] shared: 29 × Spice Deck, face down
- [25c73f94-0464-4894-9bdf-4a4d6784d8f9] shared: 12 × Nexus Deck, face down
- [75630969-c3d4-40a3-9e2f-079106f3ca5e] shared: 6 × Stronghold Deck, face down
- [ebfb1d78-ab47-4b92-8443-98e5e0e008f6] shared: 14 × Leader Skill Deck, face down
- [d15e81b0-c321-460b-9946-0012ec84627d] shared: 13 × Homeworld Deck, face down
- [99ee6fcd-a399-4e42-bcf2-cbfec1b0a0c8] shared: 1 × Cheap Hero Traitor Card, face down
- [93519b2f-0e88-49e0-aa30-f68a58874484] shared: 6 × Storm Deck, face down
- [ab843ff7-fd63-42cd-95bd-80d4d82fe9f5] shared: 1 × Tleilaxu Tanks
- [a0eced00-08a6-493e-9270-4074b56b5389] shared: 1 × Heighliners
- [2355307c-29b9-42f1-a588-0be497d76589] shared: 1 × Spice Production
- [1b20dd14-2072-4b22-bd8c-e5db3e7b30dc] shared: 1 × Jacurutu Sietch
- [a70898ce-b7aa-47a7-a842-ae61c03edd9d] shared: 1 × Shrine
- [495a2683-fe91-4c11-a8ce-e0f4f5827400] shared: 1 × Ecological Testing Station
- [fcfd2986-bbf9-4dbc-813d-b0b83d9d9ccf] shared: 1 × Cistern
- [6a3e8580-1945-40d2-a15b-6b9992d10e10] shared: 1 × Orgiz Processing Station
- [8065e6ec-0393-433d-8bfe-bcedb1bbcb9d] shared: 1 × Treachery Card Stash
- [bc6215d5-b1e2-4da0-a066-210eacd08cba] shared: 1 × Spice Stash
- [411054ab-1139-4d83-905b-f4d8cec2c21e] shared: 1 × Ornithopter
- [e21e37f9-7754-49c3-8a9d-ecd202ba016f] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Sardaukar
Recent chat:
[table] Emperor (Norbert): Fremen, want to bribe me 3 spice and then claim charity? And in return you can name 1 place I will not attack this turn.
```