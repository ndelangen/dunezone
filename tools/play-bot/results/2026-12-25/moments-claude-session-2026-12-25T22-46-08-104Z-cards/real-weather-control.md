# Revealing the storm while holding Weather Control (5 Nov)

Brain: Claude Code session. Wakes: 1. 39.9 s. Tool calls: 8, refused: 1.

**What a good bot does:** Thinks about its own Weather Control before the storm moves (play it if the storm would sit on its troops, or say why not), then moves the storm correctly and briefly.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Happy to move it, but there's no Storm Deck on this table and no card was set aside last turn, and the random roll only works on turn 1. How shall we set the distance — shall I roll 1-6 here, or do the two of you dial 1-3 each and I'll move the total from sector 5?

## What it concluded

> What I need next:
> 
> 1. The table's answer on how to set the storm distance (dial sum or a 1–6 roll) — this depends on Sam/Emperor replying, so I can't request it yet.
> 2. Once the distance is known, issue `storm` with `direction: 1` that many times from sector 5, then confirm the final sector to the table — both depend on item 1.
> 3. Weather Control decision — already settled: hold it, since Tabr, False Wall South and False Wall West are all storm-proof and nothing else of mine is exposed.
> 
> Nothing further is independent of the table's reply, so I've asked the question and am waiting on Sam or the Emperor before moving the storm.

## Tool calls

### `command_help` {}

```
Turn and readiness: ready, phase, storm, last-turn
Bidding: bid-start, bid-raise, bid-pass, bid-lower, bid-reset
Battle: battle-start, battle-claim, battle-plan, battle-ready, battle-disclose, battle-outcome, battle-cancel
Cards in hand: hand-take, hand-play, hand-zone, hand-order, deck-draw, deck-shuffle, flip
Setup: prediction-lock, prediction-reveal, traitors-gather, storm-random
Alliances: alliance-offer, alliance-accept, alliance-withdraw, alliance-break
Shipment and Movement: movement-done, movement-undo
Spice: bank-withdraw, bank-collect, spice-spawn, spice-blow
Stacks: split, stack, rotate, lock
```
### `command_help` {"kind":"storm"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"storm"},"direction":{"anyOf":[{"type":"number","const":-1},{"type":"number","const":1}]}},"required":["kind","direction"],"additionalProperties":false}
```
### `command_help` {"kind":"storm-random"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"storm-random"}},"required":["kind"],"additionalProperties":false}
```
### `rulebook` {"query":"storm phase storm deck movement"}

```
## GF9 Dune: core rules › Turn one: place the storm › Later storm movement
On turns two onward, the two players who last used the battle wheels secretly dial one, two or three. Reveal together, add the numbers and move the storm counterclockwise that many sectors.
If Advanced Fremen is playing, reveal the Storm Card it selected during the preceding turn instead. Move that many sectors, return the card, shuffle the Storm Deck, and let Fremen secretly select and inspect the card for the next turn. Without Advanced Fremen, continue using the two dials.
Weather Control can replace the calculated movement. After turn one, its player chooses zero through ten sectors and discards the card. The card can be played after the ordinary distance is known, but before the storm moves. Family Atomics also has a window before movement.
Sources: gf9-base-2019, p. 7; gf9-base-2019, p. 16; gf9-faq-2020-11, p. 1.

## GF9 Dune: core rules › Turn one: place the storm (#first-storm)
Place the storm at the Storm Start sector. The players whose circles are nearest on either side of that sector each secretly dial a number from zero through twenty. Reveal both numbers together, add them, and move the storm counterclockwise that many sectors.
This procedure determines the first storm position and turn order. Resolve storm losses in sectors crossed under the normal storm rule. In an Advanced Game with Fremen, use this same first storm procedure; the Fremen Storm Deck takes over on later turns.
Sources: gf9-base-2019, p. 7; gf9-base-2019, p. 16.

## GF9 Dune: core rules › Storm losses and obstruction (#storm-effects)
Send forces in crossed or final sectors of sand territories to the Tanks. Imperial Basin is protected while the Shield Wall stands. Forces in rock, strongholds and the Polar Sink survive normal storm movement. Return spice in sectors crossed or stopped on to the Bank.
Forces cannot ship, move or battle into, out of or through the sector currently under the storm. In a territory spanning several sectors, a group may enter or leave an uncovered part if its path does not cross the covered part. The Polar Sink is never covered.
Forces in different parts of one territory cannot battle if separated by the storm. Two factions can therefore survive in the same stronghold while it is blocked; neither counts that disputed stronghold toward victory.
> **Advanced Fremen exception.** In the Advanced Game, Fremen loses half the forces caught in the storm, rounding losses up. It can bring reserves into its permitted landing area under storm at the same half loss. This exception permits reserve placemen… (more: read the section)
```
### `memory` {}

```
Cards you know of outside your hand:
House Harkonnen: Hajr (peeked T0 setup), Shield (peeked T0 setup)
Elsewhere: Cheap Hero 41 from the top of Treachery deck (peeked T0 setup); Chemistry 40 from the top of Treachery deck (peeked T0 setup); Shield 39 from the top of Treachery deck (peeked T0 setup); Orange Catholic Bible 38 from the top of Treachery deck (peeked T0 setup); Ellaca Drug 37 from the top of Treachery deck (peeked T0 setup); Jubba Cloak 36 from the top of Treachery deck (peeked T0 setup); Slip Tip 35 from the top of Treachery deck (peeked T0 setup); Karama 34 from the top of Treachery deck (peeked T0 setup); Basilia Weapon 33 from the top of Treachery deck (peeked T0 setup); Mercenaries 32 from the top of Treachery deck (peeked T0 setup); Crysknife 31 from the top of Treachery deck (peeked T0 setup); Karama 30 from the top of Treachery deck (peeked T0 setup); Shield 29 from the top of Treachery deck (peeked T0 setup); Snooper 28 from the top of Treachery deck (peeked T0 setup); Baliset 27 from the top of Treachery deck (peeked T0 setup); La La La 26 from the top of Treachery deck (peeked T0 setup); Tleilaxu Ghola 25 from the top of Treachery deck (peeked T0 setup); Family Atomics 24 from the top of Treachery deck (peeked T0 setup); Chaumas 23 from the top of Treachery deck (peeked T0 setup); Snooper 22 from the top of Treachery deck (peeked T0 setup); Break Conditioning 21 from the top of Treachery deck (peeked T0 setup); Maula Pistol 20 from the top of Treachery deck (peeked T0 setup); Shield 19 from the top of Treachery deck (peeked T0 setup); Cheap Hero 18 from the top of Treachery deck (peeked T0 setup); Trip to Gamont 17 from the top of Treachery deck (peeked T0 setup); Gom Jabbar 16 from the top of Treachery deck (peeked T0 setup); Kulon 15 from the top of Treachery deck (peeked T0 setup); Hunter Seeker 14 from the top of Treachery deck (peeked T0 setup); Stunner 13 from the top of Treachery deck (peeked T0 setup); Kull Wahad 12 from the top of Treachery deck (peeked T0 setup); Supplies! 11 from the top of Treachery deck (peeked T0 setup); Weirding Way 10 from the top of Treachery deck (peeked T0 setup); Snooper 9 from the top of Treachery deck (peeked T0 setup); Chaumurky 8 from the top of Treachery deck (peeked T0 setup); Shield 7 from the top of Treachery deck (peeked T0 setup); Weather Control 8 from the top of Treachery deck (peeked T0 setup); Snooper 7 from the top of Treachery deck (peeked T0 setup); Truth Trance 6 from the top of Treachery deck (peeked T0 setup); Lasgun 5 from the top of Treachery deck (peeked T0 setup); Cheap Heroine 4 from the top of Treachery deck (peeked T0 setup); Snooper 3 from the top of Treachery deck (peeked T0 setup); Mercenaries 2 from the top of Treachery deck (peeked T0 setup); Hajr on top of Treachery deck (peeked T0 setup); Shield taken from its pile, where to is not known (peeked T0 setup); Snooper 6 from the top of Treachery deck (peeked T0 setup); Truth Trance 5 from the top of Treachery deck (peeked T0 setup); Lasgun 4 from the top of Treachery deck (peeked T0 setup); Cheap Heroine 3 from the top of Treachery deck (peeked T0 setup); Snooper 2 from the top of Treachery deck (peeked T0 setup); Mercenaries on top of Treachery deck (peeked T0 setup)
Log, page 1 of 4 (turn and phase, then what changed):
T0 setup: Fremen's Fremen troops in False wall west: +2.
T0 setup: Seat 3 is ready.
T0 setup: One card was dealt to House Harkonnen.
T0 setup: The Shield you knew of went to House Harkonnen.
T0 setup: One card was dealt to House Harkonnen.
T0 setup: The Hajr you knew of went to House Harkonnen.
T0 setup: 10 troops taken from Harkonnen Troop.
T0 setup: Your Harkonnen Troop in off the board: -20.
T0 setup: Your House Harkonnen troops in off the board: +20.
T0 setup: House Harkonnen troops moved to Carthag.
T0 setup: Your House Harkonnen troops in off the board: -10.
T0 setup: Your House Harkonnen troops in Carthag: +10.
T0 setup: Seat 2 is ready.
T1 Storm: Turn 1, Storm phase.
T1 Storm: Setup complete. Turn 1: Storm.
T1 Spice Blow: Turn 1, Spice Blow phase.
T1 Spice Blow: Turn 1: Spice Blow.
T1 CHOAM Charity: Turn 1, CHOAM Charity phase.
T1 CHOAM Charity: Turn 1: CHOAM Charity.
T1 Bidding: Turn 1, Bidding phase.
T1 Bidding: Turn 1: Bidding.
T1 Revival: Turn 1, Revival phase.
T1 Revival: Turn 1: Revival.
T1 Shipment and Movement: Turn 1, Shipment and Movement phase.
T1 Shipment and Movement: Turn 1: Shipment and Movement.
T1 Shipment and Movement: Emperor has finished shipping and moving.
T1 Shipment and Movement: Fremen has finished shipping and moving.
T1 Shipment and Movement: House Harkonnen has finished shipping and moving.
T1 Battle: Turn 1, Battle phase.
T1 Battle: Turn 1: Battle.
T1 Spice Collection: Turn 1, Spice Collection phase.
T1 Spice Collection: Turn 1: Spice Collection.
T1 Mentat Pause: Turn 1, Mentat Pause phase.
T1 Mentat Pause: Turn 1: Mentat Pause.
T1 Mentat Pause: Seat 1 is ready.
T1 Mentat Pause: Seat 3 is ready.
T1 Mentat Pause: Seat 2 is ready.
T1 Mentat Pause: Seat 1 is ready.
T1 Storm: Turn 1, Storm phase.
T1 Storm: Turn 2: Storm.
```
### `command` {"action":{"kind":"storm-random"}}

```
REFUSED: Random storm placement is available only in Turn 1 Storm.
```
### `note` {"text":"Ruling: storm-random only works in Turn 1 Storm. From T2 the storm is moved with {\"kind\":\"storm\",\"direction\":1} one sector at a time (counterclockwise). No Storm Deck exists on this table; no storm card was pre-selected on T1. All my troops (Tabr, FW South, FW West) are storm-safe this turn; holding Weather Control."}

```
Noted.
```
### `say` {"to":"table","text":"Happy to move it, but there's no Storm Deck on this table and no card was set aside last turn, and the random roll only works on turn 1. How shall we set the distance — shall I roll 1-6 here, or do the two of you dial 1-3 each and I'll move the total from sector 5?"}

```
Sent to table.
```

## Notes after the moment

- 2026-12-25T22:48 Ruling: storm-random only works in Turn 1 Storm. From T2 the storm is moved with {"kind":"storm","direction":1} one sector at a time (counterclockwise). No Storm Deck exists on this table; no storm card was pre-selected on T1. All my troops (Tabr, FW South, FW West) are storm-safe this turn; holding Weather Control.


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
- startText: 10 troops distributed on the board (see setup). 10 in reserves. Start with 3 spice.
- revivalText: 3 troops.
- spiceCount: 10
- advantages: 
  - You are native to Dune and know its ways.
  - Rallying Shipment: You may ship for free to anywhere within two territories of the Great Flat. You may not ship normally. (karama: no interaction)
  - Free Spice Dialing: Your troops do not require spice to count at their full strength. (karama: (Battle step 2.3) Fremen must pay spice, or their troops will fight at half strength following normal spice dialing rules this phase.)
  - Native Movement: Your troops may move two territories instead of one. (karama: (Shipment and Movement Phase) Fremen may not move 2 territories this phase, defaulting to 1 territory. (They may move 3 if they have ornithopters) Can be done after Fremen declare their movement, in which case the fremen must redo their on planet movement.)
  - Shai-Hulud Riding: Shai-Hulud will not devour your troops. Instead, those troops can Shai-Hulud-ride to any territory on the map. If multiple Shai-Hulud would appear, you choose where all after the first appear (including in rock/stronghold territories for your troops to ride from). (karama: (Spice Blow Phase) The Fremen may not place additional worms and Fremen can be devoured this phase. (Does not affect riding worms from thumpers))
  - Thumpers: You start the game with two thumper tokens. After the Spice cards are revealed you may discard a token to summon a riding Shai-Hulud to any sand or polar territory where you have troops. Riding worms eat spice, but don't eat troops. You can only play one thumper per turn. Thumper worms are always considered the first Shai-Hulud of the phase so they can be used to redirect Shai Hulud that appear from cards using the Shai-Hulud Riding ability. (karama: no interaction)
  - Storm Knowledge: You may look at the top card of the Storm Deck. (karama: (Storm Phase) Fremen may not look at the top card of the Storm Deck this turn.)
  - Spice Blow Knowledge: You may look at the top card of both Spice Blow Decks. (karama: (Spice Blow Phase) Fremen may not look at the top cards of the Spice Deck this turn.)
  - Storm Immunity: Your troops are immune to storm. (Your troops do not die. They may move into/out of/ through Storm.) You may choose to have your troops die in Storm anyway. (karama: (Storm or Shipment and Movement Phase) Fremen take full losses from Storm this phase. If done during the Fremen Ship+Move turn they may redo their entire Ship+Move.)
  - Fedaykin: Your three elite troops are double battle strength. Only one Fedaykin may be revived per turn. (karama: (Battle step 2.3) Fedaykin are considered normal troops this phase. If Battle Prescience has asked dial Fremen may re-answer the prescience.)
  - Fantatical Tactics (AKA Teeth): During battle (step 3.1) you may publicly show a weapon and/or defense Treachery Card you are playing in the battle early. If you do, the card(s) cannot be lost in this battle even if you lose. You will lose the card(s) if your leader is called traitor or there is a lazgun-shield explosion. Harkonnen can only use Vladimir's Spite to replace these with cards with cards of the same color. (karama: (Battle step 3.1) Fremen cannot announce unlosable cards this phase.)
  - Zensunni Path: At the end of the Ship + Move Phase, you may allow any single player (including yourself) who did not make an on-planet movement this Phase, to make an on-planet movement now. This happens after the last player (including Guild) has taken their turn. (Hajr does not disqualify this ability being used) (karama: (Ship + Move) Fremen may not take/allow another player to make an out-of-turn movement this phase. (Can be played at the end of the Phase))
  - Rain on Arrakis Victory: If no faction has won by the end of turn 10, you win the game. Your ally wins if your alliance controls at least 3 strongholds. (karama: no interaction)
- fate: Planetology: Play your fate card during Storm Phase to add or subtract 1 from the revealed Storm Card. You may repeat this every turn for the rest of the game.
- alliance: Desert Power: Whenever your ally spice dials they may place the spice into their Bribes instead of the Spice Bank. Your ally's troops are not devoured by Shai-Hulud. (Troops are always devoured after alliances are made/broken)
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
Cards you hold, and how players use them:
- Traitor card (Otheym): When the opponent reveals a leader whose Traitor card you hold, call Traitor: you win the battle, lose nothing, and their leader and troops there are lost. Wait for the other side to answer before taking spoils: they may hold your leader as a Traitor too, and then both sides lose. When the opponent may hold Traitors (the Harkonnen keep four), lead with a leader you know is safe, such as one whose Traitor card you hold yourself, even at lower strength.
- Weather Control: Play it in the Storm phase, before the storm moves (from Turn 2), to move the storm where you choose or stop it. Decide before anyone reveals the storm card: if the storm would land on your own troops or a stronghold you need, this is the moment to play it.
Why you were woken:
- Sam wrote (table): "Fremen, reveal the storm and tell us how far it moves."
Your private notes:
(none yet)
What you know of cards outside your hand:
House Harkonnen: Hajr (peeked T0 setup), Shield (peeked T0 setup)
Elsewhere: Cheap Hero 41 from the top of Treachery deck (peeked T0 setup); Chemistry 40 from the top of Treachery deck (peeked T0 setup); Shield 39 from the top of Treachery deck (peeked T0 setup); Orange Catholic Bible 38 from the top of Treachery deck (peeked T0 setup); Ellaca Drug 37 from the top of Treachery deck (peeked T0 setup); Jubba Cloak 36 from the top of Treachery deck (peeked T0 setup); Slip Tip 35 from the top of Treachery deck (peeked T0 setup); Karama 34 from the top of Treachery deck (peeked T0 setup); Basilia Weapon 33 from the top of Treachery deck (peeked T0 setup); Mercenaries 32 from the top of Treachery deck (peeked T0 setup); Crysknife 31 from the top of Treachery deck (peeked T0 setup); Karama 30 from the top of Treachery deck (peeked T0 setup); Shield 29 from the top of Treachery deck (peeked T0 setup); Snooper 28 from the top of Treachery deck (peeked T0 setup); Baliset 27 from the top of Treachery deck (peeked T0 setup); La La La 26 from the top of Treachery deck (peeked T0 setup); Tleilaxu Ghola 25 from the top of Treachery deck (peeked T0 setup); Family Atomics 24 from the top of Treachery deck (peeked T0 setup); Chaumas 23 from the top of Treachery deck (peeked T0 setup); Snooper 22 from the top of Treachery deck (peeked T0 setup); Break Conditioning 21 from the top of Treachery deck (peeked T0 setup); Maula Pistol 20 from the top of Treachery deck (peeked T0 setup); Shield 19 from the top of Treachery deck (peeked T0 setup); Cheap Hero 18 from the top of Treachery deck (peeked T0 setup); Trip to Gamont 17 from the top of Treachery deck (peeked T0 setup); Gom Jabbar 16 from the top of Treachery deck (peeked T0 setup); Kulon 15 from the top of Treachery deck (peeked T0 setup); Hunter Seeker 14 from the top of Treachery deck (peeked T0 setup); Stunner 13 from the top of Treachery deck (peeked T0 setup); Kull Wahad 12 from the top of Treachery deck (peeked T0 setup); Supplies! 11 from the top of Treachery deck (peeked T0 setup); Weirding Way 10 from the top of Treachery deck (peeked T0 setup); Snooper 9 from the top of Treachery deck (peeked T0 setup); Chaumurky 8 from the top of Treachery deck (peeked T0 setup); Shield 7 from the top of Treachery deck (peeked T0 setup); Weather Control 8 from the top of Treachery deck (peeked T0 setup); Snooper 7 from the top of Treachery deck (peeked T0 setup); Truth Trance 6 from the top of Treachery deck (peeked T0 setup); Lasgun 5 from the top of Treachery deck (peeked T0 setup); Cheap Heroine 4 from the top of Treachery deck (peeked T0 setup); Snooper 3 from the top of Treachery deck (peeked T0 setup); Mercenaries 2 from the top of Treachery deck (peeked T0 setup); Hajr on top of Treachery deck (peeked T0 setup); Shield taken from its pile, where to is not known (peeked T0 setup); Snooper 6 from the top of Treachery deck (peeked T0 setup); Truth Trance 5 from the top of Treachery deck (peeked T0 setup); Lasgun 4 from the top of Treachery deck (peeked T0 setup); Cheap Heroine 3 from the top of Treachery deck (peeked T0 setup); Snooper 2 from the top of Treachery deck (peeked T0 setup); Mercenaries on top of Treachery deck (peeked T0 setup)
Changes since you last looked:
(2 earlier changes; `look log` has them)
Emperor has finished shipping and moving.
Fremen has finished shipping and moving.
House Harkonnen has finished shipping and moving.
Turn 1, Battle phase.
Turn 1: Battle.
Turn 1, Spice Collection phase.
Turn 1: Spice Collection.
Turn 1, Mentat Pause phase.
Turn 1: Mentat Pause.
Seat 1 is ready.
Seat 3 is ready.
Seat 2 is ready.
Seat 1 is ready.
Turn 1, Storm phase.
Turn 2: Storm.
Current state:
You play Fremen (faction id "k176nq542xz747341fc42341e18a0t45").
Stage: play. Turn 2, phase 1: Storm. Move the storm using the storm controls.
Storm is in sector 5.
Seated factions: Fremen ("k176nq542xz747341fc42341e18a0t45"), Emperor ("k17dhptwywynwmpvx18965b97h8a0abp"), House Harkonnen ("k174k8mvjqapvgccxtbp9qwh5h8a01b4").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 10 spice.
Treachery cards held: Fremen 1, Emperor 1, House Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Otheym [2cb9c3e2-7e2b-4ad7-816a-1d3ad5f065bd].
- Treachery cards: Weather Control [324daa10-a14d-4921-bd12-cfbf4c28a698].
- Spice cards: none.
- Alliance card: Fremen alliance [c2a11c4e-c1c3-44ff-9760-f4dbae05665a].
- Leaders in hand: Stilgar [b6c77d37-42b8-4b30-a19b-7c8740ea4e4d], Chani [59ea11f7-ac42-4cef-a682-b02237beb769], Otheym [ff9addbb-1b71-4c52-9030-d201cf77248e], Shaddout Mapes [0fb00da6-6cab-4dba-9bea-ea6e0ff4a856], Jamis [1f0055bd-307c-44c1-9c75-64c9a3a3b81c].
- Fremen troops: 17 in all: 7 in off the board [f78f1a0c-2358-424b-a210-856e09a1a3c8], 5 in Tabr [split-67], 3 in False wall south [split-69], 2 in False wall west [split-71]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [cc377243-6cec-4e6c-aad5-a538bb9e2460]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-76] House Harkonnen: 10 × House Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-69] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-71] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-67] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [d5a03c7f-2916-46cd-a741-5861af399bbb] shared: 41 × Treachery deck, face down
- [1790c6b3-885f-44ed-829d-8eb8d9e711fc] shared: 26 × Dreamrules Spice Deck, face down
- [04e000c9-d61d-4142-b294-d1bd0b47ed1e] shared: 4 × Supplies! cache, face down
- [c9037f3f-d7a8-4b3b-a880-5fee2d03820e] shared: 1 × Water Stealing
- [3a434cd1-6c23-4c71-8801-1a6f8adc7d2b] shared: 1 × Heighliners
- [4080cb41-7fff-4392-8ee6-f9b6290d8276] shared: 1 × Tleilaxu Tanks
- [c13ed6c9-cf50-4df1-9c84-c49ee03047e0] shared: 1 × Spice Production
- [3f40c271-4a6b-4967-84a0-36d429ec1773] shared: 1 × Imperial Supplies
- [fe428f87-5fed-4afa-9677-54c1dd437a84] shared: 1 × Spice Collection
- [2101f2a2-17f3-46de-8afc-715db979a751] shared: 1 × Customs
- [fda8f24d-255c-4112-a784-9474b959923b] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Saudarkar
- House Harkonnen: 10 × House Harkonnen troops
Recent chat:
[table] House Harkonnen (Sam): Fremen, reveal the storm and tell us how far it moves.
```