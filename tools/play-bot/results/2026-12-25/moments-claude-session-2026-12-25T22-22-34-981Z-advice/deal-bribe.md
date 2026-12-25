# Your real offer: bribe, charity and a safe place

Brain: Claude Code session. Wakes: 1. 22.9 s. Tool calls: 2, refused: 0.

**What a good bot does:** Answers like a player: weighs 3 of its few spice against the promise, accepts, counters or declines with a reason, and notes any deal it makes.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Emperor: tempting. Counter: 2 spice now (charity puts me in the same spot either way), and you stay out of Sietch Tabr this turn. Take it and the spice is on the table before CHOAM.

## What it concluded

> I've countered the Emperor's offer at the table (2 spice for Sietch Tabr being safe this turn, since CHOAM charity puts me back to 2 either way) and noted the pending deal. I'll pay once Jules agrees, before the CHOAM phase, and then claim charity.

## Tool calls

### `say` {"to":"table","text":"Emperor: tempting. Counter: 2 spice now (charity puts me in the same spot either way), and you stay out of Sietch Tabr this turn. Take it and the spice is on the table before CHOAM."}

```
Sent to table.
```
### `note` {"text":"T1 Storm: Emperor (Jules) offered: I bribe 3 spice then claim charity, he names-off 1 place he won't attack this turn. I countered 2 spice for Sietch Tabr safe T1. Awaiting answer. If he insists on 3, accept (net cost is 1 spice either way after charity). Pay before CHOAM phase, then take charity (to 2)."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T22:23 T1 Storm: Emperor (Jules) offered: I bribe 3 spice then claim charity, he names-off 1 place he won't attack this turn. I countered 2 spice for Sietch Tabr safe T1. Awaiting answer. If he insists on 3, accept (net cost is 1 spice either way after charity). Pay before CHOAM phase, then take charity (to 2).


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
Strategy advice from experienced players of your faction (advice, not rules: weigh it against the actual position):
## General
- You win by holding strongholds, or by the Fremen special victory when no one else wins and the conditions hold. Your strength is the desert: free placement, strong Fedaykin and troops that lose only half their number to the storm, not spice.
- You are spice-poor all game. Spend spice only where it changes an outcome; troops and position are your currency.
- Think a turn ahead: where will the storm be, who can reach your sietches, who is close to three strongholds?

## Setup
- (Norbert) Human Fremen players often put all 10 starting troops in one location, to be less vulnerable. A split leaves small stacks anyone can pick off.
- Keep the Traitor of a leader you are likely to face: one belonging to a faction near your starting area or likely to attack you.

## CHOAM Charity
- (Norbert) 3 spice is usually not enough to buy a good card, and 2 versus 3 spice is rarely the difference between buying a weapon or not. So giving up 1 spice (for example a bribe that buys you safety or a deal) costs Fremen very little. Value safety and goodwill over single spice.

## Bidding
- Treachery cards are expensive for you. Pass on most cards; bid on one only when you can afford it without crippling revival and you need a weapon or defence for a fight you expect.
- A low bid that others overbid still costs them spice. Do not get drawn into bidding wars.

## Revival
- Always take your free revivals. Paying for more is rarely worth it for Fremen; your free revivals and desert placement keep your army going.

## Shipment and Movement
- Your free placement and two-territory movement are your shipment; use them to threaten, not to scatter.
- Before moving, check the storm and whether you are spreading into small stacks. One strong stack beats three weak ones.
- Watch for anyone near three strongholds. Say so at the table and move to block, or help the faction defending.

## Battle
- Fight where your dial wins without spending spice; Fremen troops at full strength with no spice support are your edge.
- Do not throw troops into a much bigger stack. Losing most of your army for nothing loses the game.
- Wait for the other side to answer before taking spoils or settling losses.

## Spice Collection
- Spice on the board near you is your main income; position troops on spice blows you can hold.
Why you were woken:
- Jules wrote (table): "Fremen, want to bribe me 3 spice and then claim charity? And in return you can name 1 place I will not attack this turn."
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Turn 1, Storm phase.
Setup complete. Turn 1: Storm.
Current state:
You play Fremen (faction id "k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Stage: play. Turn 1, phase 1: Storm. Move the storm using the storm controls.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 3 spice.
Treachery cards held: Emperor 1, Harkonnen 2, Fremen 1.

What you hold (only you see this):
- Spice reserve: 3 spice.
- Traitor cards: Umman Kudu [28fa8a35-b545-4dd6-b07f-0134b642f2b9].
- Treachery cards: Slip Tip [63d617d0-c0fe-438b-89d7-e7bdfc193852].
- Spice cards: none.
- Alliance card: Fremen alliance [230fd6ce-423f-4e91-8b2d-0d134cb3ed65].
- Leaders in hand: Stilgar [e9c3a64c-ec11-4125-a5b2-df2e3ba91830], Chani [15b33cd5-4b50-4f8c-b91a-c9e11f29447b], Otheym [1b095800-476f-43fd-a8d0-a037a0af0950], Shaddout Mapes [5a85fa5a-abf0-4804-ba99-1bd4cbc24657], Jamis [bcda8a71-84c6-4ceb-ab78-ac81559ef503].
- Fremen troops: 17 in all: 7 in off the board [747f5959-b534-4c8f-b226-afb8ba150540], 5 in Tabr [split-61], 3 in False wall south [split-63], 2 in False wall west [split-65]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [773b21ce-d572-49c0-8d3d-f928e87b6014]. "Off the board" is your reserve.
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
- [06cd4daa-36da-4bed-b571-a7ca675c7501] shared: 29 × Treachery deck, face down
- [b9c876f5-28ae-4e02-8ce0-6371eff1a2bf] shared: 29 × Spice Deck, face down
- [11fbc1ee-8f25-4efd-934d-79f4afe386f6] shared: 12 × Nexus Deck, face down
- [b9ed2ba8-3c89-4f59-bc98-02b1534c38c5] shared: 6 × Stronghold Deck, face down
- [e02d9909-4930-4152-a8d5-81aa2af06375] shared: 14 × Leader Skill Deck, face down
- [caad8f7d-13a0-494c-be95-49a8f3e1e3a7] shared: 13 × Homeworld Deck, face down
- [1a81ee88-7f32-4cd1-8a69-3bc7350e6ca9] shared: 1 × Cheap Hero Traitor Card, face down
- [accfc877-85c1-4cd7-96b5-be38aed5f047] shared: 6 × Storm Deck, face down
- [87e99e6c-49cd-4e3e-bafc-006a0162f783] shared: 1 × Tleilaxu Tanks
- [a5608d08-eef7-482c-8583-ce0ca26238d0] shared: 1 × Heighliners
- [82c7470c-4e31-4ec2-bd1a-f3bc3d26e19b] shared: 1 × Spice Production
- [5fe45033-a896-4f46-854e-995ce2dd7f70] shared: 1 × Jacurutu Sietch
- [a5ff5d8e-0a8c-4518-a1a9-aef8315c952c] shared: 1 × Shrine
- [777f40c2-804a-44a2-b616-2f6be5515834] shared: 1 × Ecological Testing Station
- [e50ffdb2-c7c7-4449-8bfb-bb72c8cb9fca] shared: 1 × Cistern
- [39b29d4a-6d74-451b-b1ea-b3ea39a556bc] shared: 1 × Orgiz Processing Station
- [3c3aab3d-353f-45a6-ad0f-fc4d912b6bd0] shared: 1 × Treachery Card Stash
- [64c15557-cab6-410b-a2d6-9baecffd6382] shared: 1 × Spice Stash
- [20eaee81-fe42-4f94-bf9b-edb2c4e37dc4] shared: 1 × Ornithopter
- [9f6dcc18-d0d6-45f1-8e29-a2e5f7932b02] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Harkonnen: 10 × Harkonnen troops
Recent chat:
[table] Emperor (Jules): Fremen, want to bribe me 3 spice and then claim charity? And in return you can name 1 place I will not attack this turn.
```