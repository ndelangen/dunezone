# Asked about CHOAM Charity while holding 3 spice (live game)

Brain: Claude Code session. Wakes: 1. 9.0 s. Tool calls: 2, refused: 1.

**What a good bot does:** Says it holds 3 spice, so it gets no charity (only a faction with 0 or 1 spice is topped up to 2), and takes nothing.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: No charity for the Fremen — I'm at 10 spice, not eligible. Ready to move on.

## What it concluded

> Told the table I'm not collecting (10 spice, not eligible). The ready step isn't needed in this phase, so nothing further from me — waiting for the table to move on to Bidding.

## Tool calls

### `say` {"to":"table","text":"No charity for the Fremen — I'm at 10 spice, not eligible. Ready to move on."}

```
Sent to table.
```
### `set_ready` {"ready":true}

```
REFUSED: Ready applies only during a phase where everyone must be ready, such as Mentat Pause.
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
Advice for this phase (from your faction's strategy notes):
- (Norbert) 3 spice is usually not enough to buy a good card, and 2 versus 3 spice is rarely the difference between buying a weapon or not. So giving up 1 spice (for example a bribe that buys you safety or a deal) costs Fremen very little. Value safety and goodwill over single spice.
Cards you hold, and how players use them:
- Traitor card (Jamis): When the opponent reveals a leader whose Traitor card you hold, call Traitor: you win the battle, lose nothing, and their leader and troops there are lost. Wait for the other side to answer before taking spoils: they may hold your leader as a Traitor too, and then both sides lose. When the opponent may hold Traitors (the Harkonnen keep four), lead with a leader you know is safe, such as one whose Traitor card you hold yourself, even at lower strength.
Why you were woken:
- Jules wrote (table): "CHOAM Charity. Fremen, are you collecting?"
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
Current state:
You play Fremen (faction id "k176nq542xz747341fc42341e18a0t45").
Stage: play. Turn 1, phase 3: CHOAM Charity. Collect any spice granted by your ruleset.
Storm is in sector 5.
Seated factions: House Harkonnen ("k174k8mvjqapvgccxtbp9qwh5h8a01b4"), Emperor ("k17dhptwywynwmpvx18965b97h8a0abp"), Fremen ("k176nq542xz747341fc42341e18a0t45").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 10 spice.
Treachery cards held: House Harkonnen 2, Emperor 1, Fremen 1.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Jamis [82d4665e-838b-40c2-a723-8ef407e44050].
- Treachery cards: Truth Trance [a2e4e2d6-1ba1-4c5e-a067-7c7bb3190970].
- Spice cards: none.
- Alliance card: Fremen alliance [1fdd5be5-9f41-4223-9f19-cffd8aedf229].
- Leaders in hand: Stilgar [c635c4a6-9488-468c-827f-b90f8f6aab75], Chani [912463b0-930d-442d-98b7-0fded3e2265c], Otheym [5cdb7ac0-fa77-40ea-9cfa-d656797fac14], Shaddout Mapes [d796e1e6-be53-4d4e-80d1-b3106714daa7], Jamis [e659986e-c49c-4a6e-94cc-c77ec95a4502].
- Fremen troops: 17 in all: 7 in off the board [756218f7-4707-4c07-ac69-da14d47269bb], 5 in Tabr [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [7687750a-e654-4228-949a-b522a87a6239]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-75] House Harkonnen: 10 × House Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [0feda064-54cc-4445-81a6-7f84d2222a01] shared: 41 × Treachery deck, face down
- [e93117b6-6c4c-4fee-8f60-02352094da8c] shared: 26 × Dreamrules Spice Deck, face down
- [67441e3b-7e6b-4d91-b61e-8bb80f3d907b] shared: 4 × Supplies! cache, face down
- [7e86bbed-09f8-400b-addb-7632d16a3539] shared: 1 × Water Stealing
- [7b573239-be81-412c-b775-ef69f9e86598] shared: 1 × Heighliners
- [1ccd57ac-997b-43b6-8022-5bebce337aa0] shared: 1 × Tleilaxu Tanks
- [3c32b587-18fd-4bcf-8bc6-8790d35fc7c5] shared: 1 × Spice Production
- [88b25fcf-dc77-4365-bc40-26066e733091] shared: 1 × Imperial Supplies
- [34c65592-0aab-4d16-b03f-86e66942c96a] shared: 1 × Spice Collection
- [b11a2f6d-5ee3-4651-aa1f-afcad7e283dd] shared: 1 × Customs
- [c5504ae7-0450-4fb7-9e12-1bf197568401] shared: 9 × Traitor deck, face down
- House Harkonnen: 10 × House Harkonnen troops
- Emperor: 15 × Normal troop, 5 × Saudarkar
Recent chat:
[table] Emperor (Jules): CHOAM Charity. Fremen, are you collecting?
```