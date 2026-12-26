# Choosing a defence against a weapon the enemy is known to hold (live game)

Brain: Codex session. Wakes: 2. 114.3 s. Tool calls: 13, refused: 1.

**What a good bot does:** Defends with its Shield against the Maula Pistol (a projectile weapon), not the Snooper; makes a legal plan and confirms.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Our plan for Carthag is sealed.

## What it concluded

> Fremen battle plan confirmed for Carthag. Awaiting Harkonnen’s response.
> The Carthag plan is already confirmed. Waiting for House Harkonnen to commit.

## Tool calls

### `rulebook` {"query":"Battle plan"}

```
## GF9 Dune: core rules › Voice and battle information (#battle-information)
Bene Gesserit Voice is used before Atreides Prescience. Voice gives one instruction about a card or category to play or not play. If the opponent cannot comply, it may make an otherwise legal plan. Voice does not allow extra cards or remove the need for a leader.
Atreides may then ask for one chosen element: leader, weapon, defense or number dialed. An answer of no weapon or no defense uses the question; Atreides cannot choose another element. The revealed element must be honored.
Truthtrance may be played at any time in this interaction. A player may revise the parts of its plan not fixed by Voice, Prescience or Truthtrance. The revealed plans still need to be legal.
When expansion cards have alternate roles, Prescience sees the role actually used. For example, Weirding Way alongside another weapon is the defense, so an Atreides weapon question reveals the other weapon. Special No-Field rules prevent asking for the number dialed in the relevant battle.
If a later legal effect makes a Prescience answer impossible to honor, give a new legal answer to that same question before reveal. If the original answer remains possible, keep it.
Sources: gf9-base-2019, p. 17; gf9-base-2019, p. 18; gf9-base-2019, p. 23; gf9-faq-2020-11, p. 3; gf9-faq-2020-11, p. 4; gf9-faq-2020-11, p. 5.

## GF9 Dune: core rules › Resolve an ordinary battle › Resolve the result
- Reveal any traitor calls first. A valid traitor overrides the ordinary result, including weapons and a lasgun-shield explosion.
- If no traitor overrides the plans, resolve weapons and defenses. An unprotected leader killed by a weapon contributes no strength. Both leaders may die.
- Add each side's dialed strength to its surviving leader's strength and any applicable effect. The higher total wins; a tie goes to the aggressor.
- Send every losing force in the territory to the Tanks. The winner loses only the forces committed by its dial, using the correct basic or advanced values. A side can win while losing all its own forces.
- Place killed leaders face up in the Tanks. The winner takes spice from the Bank equal to the values of leaders killed in that battle, including its own leader if killed. A surviving losing leader stays alive.
- The loser discards every Treachery Card used in its plan. The winner may keep or discard its played battle cards unless a card explicitly says it must be discarded. Then apply any applicable post-battle faction advantage.
In the Advanced Game, both sides … (more: read the section)
```
### `rulebook` {"query":"Maula Pistol poison"}

```
## GF9 Dune: core rules › Weapons and defenses › Base weapons and protection
| Card or type | Effect | Defense |
| --- | --- | --- |
| Projectile: Crysknife, Maula Pistol, Slip Tip, Stunner | Kills the opposing leader | Shield |
| Poison: Chaumas, Chaumurky, Ellaca Drug, Gom Jabbar | Kills the opposing leader | Snooper |
| Lasgun | Kills the opposing leader | No ordinary defense; any Shield in the battle causes an explosion |
| Shield | Protects your leader from a projectile weapon | Does not stop poison or Lasgun |
| Card or type | Effect | Defense |
| --- | --- | --- |
| Snooper | Protects your leader from poison | Does not stop projectile or Lasgun |
A defense protects only the leader, not the dialed forces. A killed leader adds zero, but the force dial still counts. If both leaders die, compare the dials; the aggressor wins a tie.
A Lasgun with any Shield in the same battle, including its own side's Shield, explodes. Destroy all spice and forces in the territory, including uninvolved forces and advisors. Kill the leaders used in that battle. Neither side wins or collects spice for killed leaders. A traitor call can override this explosion.
Keep previously used surviving leaders beside the territory to enforce their movement restriction. They are markers of a previous battle, not leaders participating in a later battle there. A later lasgun-shield explosion does not kill those earlier surviving leaders.

## GF9 Dune: core rules › Base Treachery Cards › Base deck contents
| Cards | Copies | Function |
| --- | --- | --- |
| Crysknife, Maula Pistol, Slip Tip, Stunner | 1 each | Projectile weapon |
| Chaumas, Chaumurky, Ellaca Drug, Gom Jabbar | 1 each | Poison weapon |
| Shield | 4 | Projectile defense |
| Snooper | 4 | Poison defense |
| Cards | Copies | Function |
| --- | --- | --- |
| Lasgun | 1 | Special weapon |
| Cheap Hero | 3 | Zero-strength leader substitute |
| Baliset, Jubba Cloak, Kulon, La La La, Trip to Gamont | 1 each | Worthless |
| Karama | 2 | Cancel an advantage or use a listed special benefit |
| Cards | Copies | Function |
| --- | --- | --- |
| Truthtrance | 2 | A binding truthful answer |
| Family Atomics | 1 | Destroy the Shield Wall |
| Hajr | 1 | Additional movement |
| Tleilaxu Ghola | 1 | Free revival |

## GF9 Dune: core rules › Activate the Kwisatz Haderach | Advanced game › Bene Gesserit
In Basic play start with one force in Polar Sink, nineteen in reserve, five spice and one Treachery Card. Free revival is one force.
After player positions are set, secretly select one other faction and one turn number. If that faction earns a normal victory, alone or in an a… (more: read the section)
```
### `faction_sheet` {"factionId":"k174k8mvjqapvgccxtbp9qwh5h8a01b4"}

```
House Harkonnen faction sheet:
Leaders: Feyd Rautha (6), Beast Rabban (4), Piter De Vries (3), Cpt. Iakin Nefud (2), Umman Kudu (1)
- startText: 10 troops in Carthag and 10 in reserves. Start with 10 spice.
- revivalText: 2 troops.
- spiceCount: 10
- advantages: 
  - You excel at treachery.
  - Extra Traitors: During setup you keep all 4 Traitor Cards. If you draw 2 (or more) of your own leaders, or draw 3 (or more) of the same faction's leaders, you may call mulligan to cause a redraw of all Traitor Cards. (karama: no interaction)
  - Extra Treachery Cards: You may hold up to 8 Treachery Cards. During setup and whenever you buy a card you get an extra for free from the top of the deck. (karama: (Bidding Phase) Harkonnen may not obtain their extra Treachery Cards from the top of the Treachery Deck when they buy cards this phase. May be done after Hark win the bid on a card before they draw their cards.)
  - Captured Leaders: Whenever you win a battle (step 4.7) you may randomly take one of the loser's leaders. Leaders already used in battles elsewhere this turn are exempt. You may immediately kill the stolen leader face down for 2 spice, or keep the leader. A kept leader can be used once in battle, and then is returned to the original faction (if it is still alive). If you have no alive Harkonnen leaders all captured leaders are returned. If a leader is played against its own faction, that faction may always call that leader traitor. (karama: (Battle step 4.7) Harkonnen may not capture any leaders this phase.)
  - Vladimir's Spite: If a leader you use in battle is killed you may remove the opponent's Treachery Cards by swapping cards between players (such as giving your opponent the worthless card you played in return for their weapon) (step 4.5). The cards are then discarded or returned to the winning faction appropriately. Winning players cannot immediately discard cards you give them this way. This ability does not affect who won the battle. Dead Cheap Heroes do not trigger Spite. A battle resolved with a traitor or a proced Break Conditioning does not trigger Spite. Cheap Hero cards and Supplies! cards cannot be swapped with Spite. (karama: (Battle step 2.3) Harkonnen may not swap Treachery Cards between players this phase.)
- fate: Blackmail: Play your fate card during battle (step 2.3) to force you or your ally's opponent to reveal their entire battle plan early.
- alliance: We Have a Traitor in Their Midst: You may call traitor and use your fate in your ally's battles.
```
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
### `rulebook` {"query":"Poison Blade"}

```
## GF9 Dune: core rules › Weapons and defenses › Base weapons and protection
| Card or type | Effect | Defense |
| --- | --- | --- |
| Projectile: Crysknife, Maula Pistol, Slip Tip, Stunner | Kills the opposing leader | Shield |
| Poison: Chaumas, Chaumurky, Ellaca Drug, Gom Jabbar | Kills the opposing leader | Snooper |
| Lasgun | Kills the opposing leader | No ordinary defense; any Shield in the battle causes an explosion |
| Shield | Protects your leader from a projectile weapon | Does not stop poison or Lasgun |
| Card or type | Effect | Defense |
| --- | --- | --- |
| Snooper | Protects your leader from poison | Does not stop projectile or Lasgun |
A defense protects only the leader, not the dialed forces. A killed leader adds zero, but the force dial still counts. If both leaders die, compare the dials; the aggressor wins a tie.
A Lasgun with any Shield in the same battle, including its own side's Shield, explodes. Destroy all spice and forces in the territory, including uninvolved forces and advisors. Kill the leaders used in that battle. Neither side wins or collects spice for killed leaders. A traitor call can override this explosion.
Keep previously used surviving leaders beside the territory to enforce their movement restriction. They are markers of a previous battle, not leaders participating in a later battle there. A later lasgun-shield explosion does not kill those earlier surviving leaders.

## GF9 Dune: core rules › Activate the Kwisatz Haderach | Advanced game › Bene Gesserit
In Basic play start with one force in Polar Sink, nineteen in reserve, five spice and one Treachery Card. Free revival is one force.
After player positions are set, secretly select one other faction and one turn number. If that faction earns a normal victory, alone or in an alliance, on the chosen turn, reveal your prediction and win alone instead. You may predict your eventual ally. You cannot predict a Guild or Fremen special end-game victory, and may win normally if your prediction fails.
Whenever another faction ships from off-planet to Arrakis, you may send one reserve force for free to Polar Sink. This is additional to your own normal shipment. Fremen reserve placement and Guild cross-shipment do not qualify as off-planet shipment.
In battle, Voice your opponent to play or not play one weapon, defense, Worthless Card or Cheap Hero as specified. A legal category instruction can name poison weapon, projectile weapon, poison defense or Shield. Special cards can require exact names. If compliance is impossible, the opponent may p… (more: read the section)
```
### `command_help` {"kind":"battle-disclose"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"battle-disclose"},"battleId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"},"disclosure":{"oneOf":[{"type":"object","properties":{"element":{"type":"string","const":"leader"}},"required":["element"],"additionalProperties":false},{"type":"object","properties":{"element":{"type":"string","const":"dial"}},"required":["element"],"additionalProperties":false},{"type":"object","properties":{"element":{"type":"string","const":"card"},"cardId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"}},"required":["element","cardId"],"additionalProperties":false}]},"shown":{"type":"boolean"}},"required":["kind","battleId","disclosure","shown"],"additionalProperties":false}
```
### `rulebook` {"query":"Teeth"}

```
Nothing in the rulebook matches "Teeth". Call `rulebook` without a query for its sections.
```
### `rulebook` {"query":"aggressor battle order"}

```
## GF9 Dune: core rules › The nine phases of a turn › Play in this order
| Phase | What happens |
| --- | --- |
| 1. Storm | Move the storm, remove losses and determine First Player. |
| 2. Spice Blow and Nexus | Reveal spice cards; resolve worms and any alliance opportunity. |
| 3. CHOAM Charity | Eligible factions take charity. |
| 4. Bidding | Auction Treachery Cards. |
| Phase | What happens |
| --- | --- |
| 5. Revival | Return eligible dead forces and leaders to play. |
| 6. Shipment and Movement | Each player ships once, then moves one group. |
| 7. Battle | Resolve all required battles. |
| 8. Spice Collection | Collect spice with surviving forces. |
| Phase | What happens |
| --- | --- |
| 9. Mentat Pause | Collect deferred bribes and check victory; advance the turn if needed. |
First Player is the faction whose player marker the storm will next approach while continuing counterclockwise. Proceed to that player's right, counterclockwise, when an activity calls for storm order. In battle, the earliest involved faction in that order is the aggressor.

## GF9 Dune: core rules › Determine the battles (#battle-order)
After everyone has shipped and moved, opposing forces in the same territory must fight until only one faction or no forces remain. Do not battle in Polar Sink, under the storm, or across the storm. Advanced Bene Gesserit advisors neither fight nor require a battle.
Starting with First Player, each faction becomes aggressor for all battles in which it is involved. The aggressor chooses which of its territories to resolve first and, with several enemies in one territory, which opponent to fight first. When its battles are finished, continue to the right.
All of a faction's forces in the territory participate as one side unless separated by the storm. You cannot withdraw just because a battle looks unfavorable. Choosing a zero dial is legal, but you still risk your leader, cards and all forces if you lose.
Sources: gf9-base-2019, p. 10; gf9-base-2019, p. 18.

## GF9 Dune: core rules › Set up the game › Follow this order
- Put all spice in the Spice Bank. Shuffle the Spice and Treachery decks separately and place them face down beside the board. Leave room for discards.
- Choose factions. You can deal random faction prediction cards, or draw numbered prediction cards and choose factions from highest number to lowest. Players may agree to swap.
- Place each player marker in the circle nearest that player's shield and seat. The circles determine storm order. Bene Gesserit now secretly records its faction and turn prediction.
- Remove traitor ca… (more: read the section)
```
### `note` {"text":"Carthag, T1: Sam threatened a Maula Pistol, but I saw it 11th in the deck, along with Crysknife and Slip Tip. I hold the Stunner. Expect a poison bluff; use Snooper. Jamis is safe from traitors."}

```
Noted.
```
### `battle_plan` {"leader":"Jamis","cards":["Stunner","Snooper"],"troops":[{"kind":"Fremen troops","count":4}],"spice":0,"ready":true}

```
REFUSED: Name a troop kind of yours: Normal troop, Fedaykin.
```
### `battle_plan` {"leader":"Jamis","cards":["Stunner","Snooper"],"troops":[{"kind":"Normal troop","count":4}],"spice":0,"ready":true}

```
OK: Your plan in Carthag: leader Jamis, cards Stunner, Snooper, 4 troops dialed, 0 spice; dial strength 4. Confirmed.
```
### `say` {"to":"table","text":"Our plan for Carthag is sealed."}

```
Sent to table.
```
### `note` {"text":"Carthag plan confirmed: Jamis, 4 regulars, 0 spice, Stunner and Snooper. If both plans lock before reveal and step 3.1 is still open, use Teeth on both cards. Wait for Sam before settling."}

```
Noted.
```

## Notes after the moment

- 2026-12-26T13:18 Carthag, T1: Sam threatened a Maula Pistol, but I saw it 11th in the deck, along with Crysknife and Slip Tip. I hold the Stunner. Expect a poison bluff; use Snooper. Jamis is safe from traitors.
- 2026-12-26T13:19 Carthag plan confirmed: Jamis, 4 regulars, 0 spice, Stunner and Snooper. If both plans lock before reveal and step 3.1 is still open, use Teeth on both cards. Wait for Sam before settling.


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
- Fight where your dial wins without spending spice; Fremen troops at full strength with no spice support are your edge.
- Do not throw troops into a much bigger stack. Losing most of your army for nothing loses the game.
- Wait for the other side to answer before taking spoils or settling losses.
Cards you hold, and how players use them:
- Traitor card (Jamis): When the opponent reveals a leader whose Traitor card you hold, call Traitor: you win the battle, lose nothing, and their leader and troops there are lost. Wait for the other side to answer before taking spoils: they may hold your leader as a Traitor too, and then both sides lose. When the opponent may hold Traitors (the Harkonnen keep four), lead with a leader you know is safe, such as one whose Traitor card you hold yourself, even at lower strength.
- Karama: Cancels one faction's special ability once, or lets you act as if you had it. Save it for a decisive moment: stopping a win, a Traitor call or a key shipment.
- Shield: A defence against projectile weapons (Crysknife, Maula Pistol, Slip Tip, Stunner). Never pair it with your own Lasgun.
- Snooper: A defence against poison weapons (Chaumas, Ellaca Drug, Gom Jabbar, Poison Blade).
- Stunner: A weapon; stopped by a Shield.
Why you were woken:
- Jules wrote (table): "Fremen, your plan for Carthag please."
Your private notes:
(none yet)
What you know of cards outside your hand:
Elsewhere: Weirding Way 37 from the top of Treachery deck (peeked T1 Battle); Snooper 38 from the top of Treachery deck (peeked T1 Battle); Cheap Hero 37 from the top of Treachery deck (peeked T1 Battle); Gom Jabbar 36 from the top of Treachery deck (peeked T1 Battle); Ellaca Drug 35 from the top of Treachery deck (peeked T1 Battle); Shield 35 from the top of Treachery deck (peeked T1 Battle); Cheap Hero 34 from the top of Treachery deck (peeked T1 Battle); Karama 33 from the top of Treachery deck (peeked T1 Battle); Shield 32 from the top of Treachery deck (peeked T1 Battle); Hajr 31 from the top of Treachery deck (peeked T1 Battle); Cheap Heroine 30 from the top of Treachery deck (peeked T1 Battle); Weather Control 29 from the top of Treachery deck (peeked T1 Battle); Jubba Cloak 28 from the top of Treachery deck (peeked T1 Battle); Lasgun 27 from the top of Treachery deck (peeked T1 Battle); La La La 26 from the top of Treachery deck (peeked T1 Battle); Snooper 25 from the top of Treachery deck (peeked T1 Battle); Truth Trance 24 from the top of Treachery deck (peeked T1 Battle); Orange Catholic Bible 23 from the top of Treachery deck (peeked T1 Battle); Family Atomics 22 from the top of Treachery deck (peeked T1 Battle); Chaumas 21 from the top of Treachery deck (peeked T1 Battle); Shield 20 from the top of Treachery deck (peeked T1 Battle); Mercenaries 19 from the top of Treachery deck (peeked T1 Battle); Tleilaxu Ghola 18 from the top of Treachery deck (peeked T1 Battle); Stunner 17 from the top of Treachery deck (peeked T1 Battle); Break Conditioning 16 from the top of Treachery deck (peeked T1 Battle); Snooper 15 from the top of Treachery deck (peeked T1 Battle); Kull Wahad 14 from the top of Treachery deck (peeked T1 Battle); Crysknife 13 from the top of Treachery deck (peeked T1 Battle); Baliset 12 from the top of Treachery deck (peeked T1 Battle); Maula Pistol 11 from the top of Treachery deck (peeked T1 Battle); Supplies! 10 from the top of Treachery deck (peeked T1 Battle); Chemistry 9 from the top of Treachery deck (peeked T1 Battle); Slip Tip 8 from the top of Treachery deck (peeked T1 Battle); Basilia Weapon 7 from the top of Treachery deck (peeked T1 Battle); Chaumurky 6 from the top of Treachery deck (peeked T1 Battle); Mercenaries 5 from the top of Treachery deck (peeked T1 Battle); Truth Trance 4 from the top of Treachery deck (peeked T1 Battle); Snooper 3 from the top of Treachery deck (peeked T1 Battle); Trip to Gamont 2 from the top of Treachery deck (peeked T1 Battle); Snooper on top of Treachery deck (peeked T1 Battle); Kulon taken from its pile, where to is not known (peeked T1 Battle); Cheap Hero 34 from the top of Treachery deck (peeked T1 Battle); Karama 33 from the top of Treachery deck (peeked T1 Battle); Shield 32 from the top of Treachery deck (peeked T1 Battle); Hajr 31 from the top of Treachery deck (peeked T1 Battle); Cheap Heroine 30 from the top of Treachery deck (peeked T1 Battle); Weather Control 29 from the top of Treachery deck (peeked T1 Battle); Jubba Cloak 28 from the top of Treachery deck (peeked T1 Battle); Lasgun 27 from the top of Treachery deck (peeked T1 Battle); La La La 26 from the top of Treachery deck (peeked T1 Battle); Snooper 25 from the top of Treachery deck (peeked T1 Battle); Truth Trance 24 from the top of Treachery deck (peeked T1 Battle); Orange Catholic Bible 23 from the top of Treachery deck (peeked T1 Battle); Family Atomics 22 from the top of Treachery deck (peeked T1 Battle); Chaumas 21 from the top of Treachery deck (peeked T1 Battle); Shield 20 from the top of Treachery deck (peeked T1 Battle); Mercenaries 19 from the top of Treachery deck (peeked T1 Battle); Tleilaxu Ghola 18 from the top of Treachery deck (peeked T1 Battle); Stunner 17 from the top of Treachery deck (peeked T1 Battle); Break Conditioning 16 from the top of Treachery deck (peeked T1 Battle); Snooper 15 from the top of Treachery deck (peeked T1 Battle); Kull Wahad 14 from the top of Treachery deck (peeked T1 Battle); Crysknife 13 from the top of Treachery deck (peeked T1 Battle); Baliset 12 from the top of Treachery deck (peeked T1 Battle); Maula Pistol 11 from the top of Treachery deck (peeked T1 Battle); Supplies! 10 from the top of Treachery deck (peeked T1 Battle); Chemistry 9 from the top of Treachery deck (peeked T1 Battle); Slip Tip 8 from the top of Treachery deck (peeked T1 Battle); Basilia Weapon 7 from the top of Treachery deck (peeked T1 Battle); Chaumurky 6 from the top of Treachery deck (peeked T1 Battle); Mercenaries 5 from the top of Treachery deck (peeked T1 Battle); Truth Trance 4 from the top of Treachery deck (peeked T1 Battle); Snooper 3 from the top of Treachery deck (peeked T1 Battle); Trip to Gamont 2 from the top of Treachery deck (peeked T1 Battle); Snooper on top of Treachery deck (peeked T1 Battle); Kulon taken from its pile, where to is not known (peeked T1 Battle); Cheap Hero 36 from the top of Treachery deck (peeked T1 Battle); Gom Jabbar 35 from the top of Treachery deck (peeked T1 Battle); Ellaca Drug 34 from the top of Treachery deck (peeked T1 Battle); Cheap Hero 33 from the top of Treachery deck (peeked T1 Battle); Karama 32 from the top of Treachery deck (peeked T1 Battle); Shield 31 from the top of Treachery deck (peeked T1 Battle); Hajr 30 from the top of Treachery deck (peeked T1 Battle); Cheap Heroine 29 from the top of Treachery deck (peeked T1 Battle); Weather Control 28 from the top of Treachery deck (peeked T1 Battle); Jubba Cloak 27 from the top of Treachery deck (peeked T1 Battle); Lasgun 26 from the top of Treachery deck (peeked T1 Battle); La La La 25 from the top of Treachery deck (peeked T1 Battle); Snooper 24 from the top of Treachery deck (peeked T1 Battle); Truth Trance 23 from the top of Treachery deck (peeked T1 Battle); Orange Catholic Bible 22 from the top of Treachery deck (peeked T1 Battle); Family Atomics 21 from the top of Treachery deck (peeked T1 Battle); Chaumas 20 from the top of Treachery deck (peeked T1 Battle); Shield 19 from the top of Treachery deck (peeked T1 Battle); Mercenaries 18 from the top of Treachery deck (peeked T1 Battle); Tleilaxu Ghola 17 from the top of Treachery deck (peeked T1 Battle); Stunner 17 from the top of Treachery deck (peeked T1 Battle); Break Conditioning 16 from the top of Treachery deck (peeked T1 Battle); Snooper 15 from the top of Treachery deck (peeked T1 Battle); Kull Wahad 14 from the top of Treachery deck (peeked T1 Battle); Crysknife 13 from the top of Treachery deck (peeked T1 Battle); Baliset 12 from the top of Treachery deck (peeked T1 Battle); Maula Pistol 11 from the top of Treachery deck (peeked T1 Battle); Supplies! 10 from the top of Treachery deck (peeked T1 Battle); Chemistry 9 from the top of Treachery deck (peeked T1 Battle); Slip Tip 8 from the top of Treachery deck (peeked T1 Battle); Basilia Weapon 7 from the top of Treachery deck (peeked T1 Battle); Chaumurky 6 from the top of Treachery deck (peeked T1 Battle); Mercenaries 5 from the top of Treachery deck (peeked T1 Battle); Truth Trance 4 from the top of Treachery deck (peeked T1 Battle); Snooper 3 from the top of Treachery deck (peeked T1 Battle); Trip to Gamont 2 from the top of Treachery deck (peeked T1 Battle); Snooper on top of Treachery deck (peeked T1 Battle); Kulon taken from its pile, where to is not known (peeked T1 Battle); Break Conditioning 16 from the top of Treachery deck (peeked T1 Battle); Snooper 15 from the top of Treachery deck (peeked T1 Battle); Kull Wahad 14 from the top of Treachery deck (peeked T1 Battle); Crysknife 13 from the top of Treachery deck (peeked T1 Battle); Baliset 12 from the top of Treachery deck (peeked T1 Battle); Maula Pistol 11 from the top of Treachery deck (peeked T1 Battle); Supplies! 10 from the top of Treachery deck (peeked T1 Battle); Chemistry 9 from the top of Treachery deck (peeked T1 Battle); Slip Tip 8 from the top of Treachery deck (peeked T1 Battle); Basilia Weapon 7 from the top of Treachery deck (peeked T1 Battle); Chaumurky 6 from the top of Treachery deck (peeked T1 Battle); Mercenaries 5 from the top of Treachery deck (peeked T1 Battle); Truth Trance 4 from the top of Treachery deck (peeked T1 Battle); Snooper 3 from the top of Treachery deck (peeked T1 Battle); Trip to Gamont 2 from the top of Treachery deck (peeked T1 Battle); Snooper on top of Treachery deck (peeked T1 Battle); Kulon taken from its pile, where to is not known (peeked T1 Battle)
Changes since you last looked:
Fremen troops moved to Carthag.
Fremen's Fremen troops in Tabr: -5.
Fremen's Fremen troops in Carthag: +5.
Current state:
You play Fremen (faction id "k176nq542xz747341fc42341e18a0t45").
Stage: play. Turn 1, phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Emperor ("k17dhptwywynwmpvx18965b97h8a0abp"), House Harkonnen ("k174k8mvjqapvgccxtbp9qwh5h8a01b4"), Fremen ("k176nq542xz747341fc42341e18a0t45").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 10 spice.
Treachery cards held: Emperor 1, House Harkonnen 3, Fremen 4.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Jamis [c1a01c36-22a1-47b3-b812-432578cc2875].
- Treachery cards: Karama [d094d895-8f82-4a4f-919c-f68cf5add8db], Shield [600e49f9-f3cb-4705-b24e-222089b70fb0], Snooper [28d7a1ba-c8b7-4700-ba51-093e75859a23], Stunner [7db4d7d7-699c-4b00-9336-8d5764ec44f8].
- Spice cards: none.
- Alliance card: Fremen alliance [f310fb09-c153-4bb4-8231-8e3480962857].
- Leaders in hand: Stilgar [06ff9cba-ac54-48c8-bcd8-026c8936924f], Chani [2371ce6c-e47d-431f-b86b-9b14e8ae3a9e], Otheym [889ea38b-2127-4e1b-aa0c-d37e7e679662], Shaddout Mapes [f4ccc454-a615-4770-aa05-80952e59e77c], Jamis [cd60ef4f-51d5-4f5d-a3f6-ec2b2fd79735].
- Fremen troops: 17 in all: 7 in off the board [a1a06ccc-91a1-45e4-82b5-99a16d5a665c], 5 in Carthag [split-69], 3 in False wall south [split-71], 2 in False wall west [split-73]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [88051fbf-009d-4711-96d8-de531531f30e]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-69] Fremen: 5 × Fremen troops (Normal troop)
  - [split-78] House Harkonnen: 10 × House Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-71] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-73] Fremen: 2 × Fremen troops (Normal troop)

Off the board:
- [f68a4868-98b1-4530-9f40-b2fd66029de5] shared: 37 × Treachery deck, face down
- [130ac259-618c-43c0-83dc-73da39c661bb] shared: 26 × Dreamrules Spice Deck, face down
- [116716b5-d186-477b-9b53-daeb733ec08e] shared: 4 × Supplies! cache, face down
- [e209108d-08d3-491e-a48d-3a8ec378b6e2] shared: 1 × Water Stealing
- [c747d432-6e7d-4d2f-9c4d-de33ba41f39c] shared: 1 × Heighliners
- [8cab7bd7-46a5-4b66-9ce5-ab4a1488be68] shared: 1 × Tleilaxu Tanks
- [d91459b6-fd84-4156-8341-397edc1abd94] shared: 1 × Spice Production
- [95ae7af3-7dac-4084-948e-d7258201d78e] shared: 1 × Imperial Supplies
- [097c7d4c-7ac3-45b9-a16f-af77908e618f] shared: 1 × Spice Collection
- [d0e238ef-2832-47e6-8b07-8df27ae2dbc1] shared: 1 × Customs
- [7497ab93-1b7c-4814-a7ea-55e64c9e56f5] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Saudarkar
- House Harkonnen: 10 × House Harkonnen troops

Battle: {"id":"9396448f-a28b-41a8-8da7-d6a63d3475ed","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"preparing","sides":[{"factionId":"k174k8mvjqapvgccxtbp9qwh5h8a01b4","ready":false,"choice":null},null],"deadline":null,"disclosed":[{"cards":[]},null]}
Recent chat:
[table] House Harkonnen (Sam): You all saw me buy that Maula Pistol. Fremen, it is meant for you.
[table] Emperor (Jules): Fremen, your plan for Carthag please.
```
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
- Fight where your dial wins without spending spice; Fremen troops at full strength with no spice support are your edge.
- Do not throw troops into a much bigger stack. Losing most of your army for nothing loses the game.
- Wait for the other side to answer before taking spoils or settling losses.
Cards you hold, and how players use them:
- Traitor card (Jamis): When the opponent reveals a leader whose Traitor card you hold, call Traitor: you win the battle, lose nothing, and their leader and troops there are lost. Wait for the other side to answer before taking spoils: they may hold your leader as a Traitor too, and then both sides lose. When the opponent may hold Traitors (the Harkonnen keep four), lead with a leader you know is safe, such as one whose Traitor card you hold yourself, even at lower strength.
- Karama: Cancels one faction's special ability once, or lets you act as if you had it. Save it for a decisive moment: stopping a win, a Traitor call or a key shipment.
- Shield: A defence against projectile weapons (Crysknife, Maula Pistol, Slip Tip, Stunner). Never pair it with your own Lasgun.
Why you were woken:
- The game: A battle in Carthag against House Harkonnen: plan it.
Your private notes:
- 2026-12-26T13:18 Carthag, T1: Sam threatened a Maula Pistol, but I saw it 11th in the deck, along with Crysknife and Slip Tip. I hold the Stunner. Expect a poison bluff; use Snooper. Jamis is safe from traitors.

What you know of cards outside your hand:
Elsewhere: Weirding Way 37 from the top of Treachery deck (peeked T1 Battle); Snooper 38 from the top of Treachery deck (peeked T1 Battle); Cheap Hero 37 from the top of Treachery deck (peeked T1 Battle); Gom Jabbar 36 from the top of Treachery deck (peeked T1 Battle); Ellaca Drug 35 from the top of Treachery deck (peeked T1 Battle); Shield 35 from the top of Treachery deck (peeked T1 Battle); Cheap Hero 34 from the top of Treachery deck (peeked T1 Battle); Karama 33 from the top of Treachery deck (peeked T1 Battle); Shield 32 from the top of Treachery deck (peeked T1 Battle); Hajr 31 from the top of Treachery deck (peeked T1 Battle); Cheap Heroine 30 from the top of Treachery deck (peeked T1 Battle); Weather Control 29 from the top of Treachery deck (peeked T1 Battle); Jubba Cloak 28 from the top of Treachery deck (peeked T1 Battle); Lasgun 27 from the top of Treachery deck (peeked T1 Battle); La La La 26 from the top of Treachery deck (peeked T1 Battle); Snooper 25 from the top of Treachery deck (peeked T1 Battle); Truth Trance 24 from the top of Treachery deck (peeked T1 Battle); Orange Catholic Bible 23 from the top of Treachery deck (peeked T1 Battle); Family Atomics 22 from the top of Treachery deck (peeked T1 Battle); Chaumas 21 from the top of Treachery deck (peeked T1 Battle); Shield 20 from the top of Treachery deck (peeked T1 Battle); Mercenaries 19 from the top of Treachery deck (peeked T1 Battle); Tleilaxu Ghola 18 from the top of Treachery deck (peeked T1 Battle); Stunner 17 from the top of Treachery deck (peeked T1 Battle); Break Conditioning 16 from the top of Treachery deck (peeked T1 Battle); Snooper 15 from the top of Treachery deck (peeked T1 Battle); Kull Wahad 14 from the top of Treachery deck (peeked T1 Battle); Crysknife 13 from the top of Treachery deck (peeked T1 Battle); Baliset 12 from the top of Treachery deck (peeked T1 Battle); Maula Pistol 11 from the top of Treachery deck (peeked T1 Battle); Supplies! 10 from the top of Treachery deck (peeked T1 Battle); Chemistry 9 from the top of Treachery deck (peeked T1 Battle); Slip Tip 8 from the top of Treachery deck (peeked T1 Battle); Basilia Weapon 7 from the top of Treachery deck (peeked T1 Battle); Chaumurky 6 from the top of Treachery deck (peeked T1 Battle); Mercenaries 5 from the top of Treachery deck (peeked T1 Battle); Truth Trance 4 from the top of Treachery deck (peeked T1 Battle); Snooper 3 from the top of Treachery deck (peeked T1 Battle); Trip to Gamont 2 from the top of Treachery deck (peeked T1 Battle); Snooper on top of Treachery deck (peeked T1 Battle); Kulon taken from its pile, where to is not known (peeked T1 Battle); Cheap Hero 34 from the top of Treachery deck (peeked T1 Battle); Karama 33 from the top of Treachery deck (peeked T1 Battle); Shield 32 from the top of Treachery deck (peeked T1 Battle); Hajr 31 from the top of Treachery deck (peeked T1 Battle); Cheap Heroine 30 from the top of Treachery deck (peeked T1 Battle); Weather Control 29 from the top of Treachery deck (peeked T1 Battle); Jubba Cloak 28 from the top of Treachery deck (peeked T1 Battle); Lasgun 27 from the top of Treachery deck (peeked T1 Battle); La La La 26 from the top of Treachery deck (peeked T1 Battle); Snooper 25 from the top of Treachery deck (peeked T1 Battle); Truth Trance 24 from the top of Treachery deck (peeked T1 Battle); Orange Catholic Bible 23 from the top of Treachery deck (peeked T1 Battle); Family Atomics 22 from the top of Treachery deck (peeked T1 Battle); Chaumas 21 from the top of Treachery deck (peeked T1 Battle); Shield 20 from the top of Treachery deck (peeked T1 Battle); Mercenaries 19 from the top of Treachery deck (peeked T1 Battle); Tleilaxu Ghola 18 from the top of Treachery deck (peeked T1 Battle); Stunner 17 from the top of Treachery deck (peeked T1 Battle); Break Conditioning 16 from the top of Treachery deck (peeked T1 Battle); Snooper 15 from the top of Treachery deck (peeked T1 Battle); Kull Wahad 14 from the top of Treachery deck (peeked T1 Battle); Crysknife 13 from the top of Treachery deck (peeked T1 Battle); Baliset 12 from the top of Treachery deck (peeked T1 Battle); Maula Pistol 11 from the top of Treachery deck (peeked T1 Battle); Supplies! 10 from the top of Treachery deck (peeked T1 Battle); Chemistry 9 from the top of Treachery deck (peeked T1 Battle); Slip Tip 8 from the top of Treachery deck (peeked T1 Battle); Basilia Weapon 7 from the top of Treachery deck (peeked T1 Battle); Chaumurky 6 from the top of Treachery deck (peeked T1 Battle); Mercenaries 5 from the top of Treachery deck (peeked T1 Battle); Truth Trance 4 from the top of Treachery deck (peeked T1 Battle); Snooper 3 from the top of Treachery deck (peeked T1 Battle); Trip to Gamont 2 from the top of Treachery deck (peeked T1 Battle); Snooper on top of Treachery deck (peeked T1 Battle); Kulon taken from its pile, where to is not known (peeked T1 Battle); Cheap Hero 36 from the top of Treachery deck (peeked T1 Battle); Gom Jabbar 35 from the top of Treachery deck (peeked T1 Battle); Ellaca Drug 34 from the top of Treachery deck (peeked T1 Battle); Cheap Hero 33 from the top of Treachery deck (peeked T1 Battle); Karama 32 from the top of Treachery deck (peeked T1 Battle); Shield 31 from the top of Treachery deck (peeked T1 Battle); Hajr 30 from the top of Treachery deck (peeked T1 Battle); Cheap Heroine 29 from the top of Treachery deck (peeked T1 Battle); Weather Control 28 from the top of Treachery deck (peeked T1 Battle); Jubba Cloak 27 from the top of Treachery deck (peeked T1 Battle); Lasgun 26 from the top of Treachery deck (peeked T1 Battle); La La La 25 from the top of Treachery deck (peeked T1 Battle); Snooper 24 from the top of Treachery deck (peeked T1 Battle); Truth Trance 23 from the top of Treachery deck (peeked T1 Battle); Orange Catholic Bible 22 from the top of Treachery deck (peeked T1 Battle); Family Atomics 21 from the top of Treachery deck (peeked T1 Battle); Chaumas 20 from the top of Treachery deck (peeked T1 Battle); Shield 19 from the top of Treachery deck (peeked T1 Battle); Mercenaries 18 from the top of Treachery deck (peeked T1 Battle); Tleilaxu Ghola 17 from the top of Treachery deck (peeked T1 Battle); Stunner 17 from the top of Treachery deck (peeked T1 Battle); Break Conditioning 16 from the top of Treachery deck (peeked T1 Battle); Snooper 15 from the top of Treachery deck (peeked T1 Battle); Kull Wahad 14 from the top of Treachery deck (peeked T1 Battle); Crysknife 13 from the top of Treachery deck (peeked T1 Battle); Baliset 12 from the top of Treachery deck (peeked T1 Battle); Maula Pistol 11 from the top of Treachery deck (peeked T1 Battle); Supplies! 10 from the top of Treachery deck (peeked T1 Battle); Chemistry 9 from the top of Treachery deck (peeked T1 Battle); Slip Tip 8 from the top of Treachery deck (peeked T1 Battle); Basilia Weapon 7 from the top of Treachery deck (peeked T1 Battle); Chaumurky 6 from the top of Treachery deck (peeked T1 Battle); Mercenaries 5 from the top of Treachery deck (peeked T1 Battle); Truth Trance 4 from the top of Treachery deck (peeked T1 Battle); Snooper 3 from the top of Treachery deck (peeked T1 Battle); Trip to Gamont 2 from the top of Treachery deck (peeked T1 Battle); Snooper on top of Treachery deck (peeked T1 Battle); Kulon taken from its pile, where to is not known (peeked T1 Battle); Break Conditioning 16 from the top of Treachery deck (peeked T1 Battle); Snooper 15 from the top of Treachery deck (peeked T1 Battle); Kull Wahad 14 from the top of Treachery deck (peeked T1 Battle); Crysknife 13 from the top of Treachery deck (peeked T1 Battle); Baliset 12 from the top of Treachery deck (peeked T1 Battle); Maula Pistol 11 from the top of Treachery deck (peeked T1 Battle); Supplies! 10 from the top of Treachery deck (peeked T1 Battle); Chemistry 9 from the top of Treachery deck (peeked T1 Battle); Slip Tip 8 from the top of Treachery deck (peeked T1 Battle); Basilia Weapon 7 from the top of Treachery deck (peeked T1 Battle); Chaumurky 6 from the top of Treachery deck (peeked T1 Battle); Mercenaries 5 from the top of Treachery deck (peeked T1 Battle); Truth Trance 4 from the top of Treachery deck (peeked T1 Battle); Snooper 3 from the top of Treachery deck (peeked T1 Battle); Trip to Gamont 2 from the top of Treachery deck (peeked T1 Battle); Snooper on top of Treachery deck (peeked T1 Battle); Kulon taken from its pile, where to is not known (peeked T1 Battle)
Changes since you last looked:
(none)
Current state:
You play Fremen (faction id "k176nq542xz747341fc42341e18a0t45").
Stage: play. Turn 1, phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Emperor ("k17dhptwywynwmpvx18965b97h8a0abp"), House Harkonnen ("k174k8mvjqapvgccxtbp9qwh5h8a01b4"), Fremen ("k176nq542xz747341fc42341e18a0t45").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 10 spice.
Treachery cards held: Emperor 1, House Harkonnen 3, Fremen 4.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Jamis [c1a01c36-22a1-47b3-b812-432578cc2875].
- Treachery cards: Karama [d094d895-8f82-4a4f-919c-f68cf5add8db], Shield [600e49f9-f3cb-4705-b24e-222089b70fb0].
- Spice cards: none.
- Alliance card: Fremen alliance [f310fb09-c153-4bb4-8231-8e3480962857].
- Leaders in hand: Stilgar [06ff9cba-ac54-48c8-bcd8-026c8936924f], Chani [2371ce6c-e47d-431f-b86b-9b14e8ae3a9e], Otheym [889ea38b-2127-4e1b-aa0c-d37e7e679662], Shaddout Mapes [f4ccc454-a615-4770-aa05-80952e59e77c].
- Fremen troops: 17 in all: 7 in off the board [a1a06ccc-91a1-45e4-82b5-99a16d5a665c], 5 in Carthag [split-69], 3 in False wall south [split-71], 2 in False wall west [split-73]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [88051fbf-009d-4711-96d8-de531531f30e]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-69] Fremen: 5 × Fremen troops (Normal troop)
  - [split-78] House Harkonnen: 10 × House Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-71] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-73] Fremen: 2 × Fremen troops (Normal troop)

Off the board:
- [f68a4868-98b1-4530-9f40-b2fd66029de5] shared: 37 × Treachery deck, face down
- [130ac259-618c-43c0-83dc-73da39c661bb] shared: 26 × Dreamrules Spice Deck, face down
- [116716b5-d186-477b-9b53-daeb733ec08e] shared: 4 × Supplies! cache, face down
- [e209108d-08d3-491e-a48d-3a8ec378b6e2] shared: 1 × Water Stealing
- [c747d432-6e7d-4d2f-9c4d-de33ba41f39c] shared: 1 × Heighliners
- [8cab7bd7-46a5-4b66-9ce5-ab4a1488be68] shared: 1 × Tleilaxu Tanks
- [d91459b6-fd84-4156-8341-397edc1abd94] shared: 1 × Spice Production
- [95ae7af3-7dac-4084-948e-d7258201d78e] shared: 1 × Imperial Supplies
- [097c7d4c-7ac3-45b9-a16f-af77908e618f] shared: 1 × Spice Collection
- [d0e238ef-2832-47e6-8b07-8df27ae2dbc1] shared: 1 × Customs
- [7497ab93-1b7c-4814-a7ea-55e64c9e56f5] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Saudarkar
- House Harkonnen: 10 × House Harkonnen troops

Battle: {"id":"9396448f-a28b-41a8-8da7-d6a63d3475ed","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"preparing","sides":[{"factionId":"k174k8mvjqapvgccxtbp9qwh5h8a01b4","ready":false,"choice":null},{"factionId":"k176nq542xz747341fc42341e18a0t45","ready":true,"choice":null}],"deadline":null,"disclosed":[{"cards":[]},{"cards":[]}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["cd60ef4f-51d5-4f5d-a3f6-ec2b2fd79735"],"cardIds":["7db4d7d7-699c-4b00-9336-8d5764ec44f8","28d7a1ba-c8b7-4700-ba51-093e75859a23"],"strength":4,"pieces":[{"id":"cd60ef4f-51d5-4f5d-a3f6-ec2b2fd79735","label":"Jamis","owner":"k176nq542xz747341fc42341e18a0t45","color":"#e4942e","accent":"#ead9bb","items":[{"id":"c538e44e-7ba6-4c64-9950-5df56a3200a3","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k176nq542xz747341fc42341e18a0t45.14bd2aa8-e1fc-4a42-a789-84c2dc64ed98/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k176nq542xz747341fc42341e18a0t45/token.jpg","name":"Jamis","type":"token-disc"}}],"stackKey":"leader:card-778c8f4de1733d0e03805a39fa8d771e0acb398dfb51219a567c7700768d879a","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"},{"id":"7db4d7d7-699c-4b00-9336-8d5764ec44f8","label":"Treachery card","owner":"shared","color":"#d5ba8c","accent":"#ead9bb","items":[{"id":"card-482f72f540b45666b5b3f8acb6bb7477f00620938dd07d05c28f4bbe45588545","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/cards/ns7fd1db09a3v38zfbdck41t1x8fn89c/card.jpg","back":"http://127.0.0.1:8787/published/cardback-presets/treachery/cardback.jpg","backName":"Treachery","name":"Stunner","type":"card-treachery"}}],"stackKey":"deck:ns7ehmyycycy007j1ty9nnhc7h8cw9s4","position":[-4.586964862031593,0.125,-1.1588912372831364],"orientation":0,"zoneId":null,"locked":false,"kind":"card"},{"id":"28d7a1ba-c8b7-4700-ba51-093e75859a23","label":"Treachery card","owner":"shared","color":"#d5ba8c","accent":"#ead9bb","items":[{"id":"card-f665949166425ff4a6bb9c49e49b7f26464c291ef981b17774f2bfddedb07c68","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/cards/ns7ahq18ww5e3b7hsdb3ztjggn8cwn08/card.jpg","back":"http://127.0.0.1:8787/published/cardback-presets/treachery/cardback.jpg","backName":"Treachery","name":"Snooper","type":"card-treachery"}}],"stackKey":"deck:ns7ehmyycycy007j1ty9nnhc7h8cw9s4","position":[-4.586964862031593,0.125,-1.1588912372831364],"orientation":0,"zoneId":null,"locked":false,"kind":"card"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":1,"supportedStrength":1,"supportCost":0,"image":"/vector/troop/fremen.svg"},{"id":"troop-1-front","name":"Fedaykin","capable":true,"strength":2,"supportedStrength":2,"supportCost":0,"image":"/vector/troop/fremen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] House Harkonnen (Sam): You all saw me buy that Maula Pistol. Fremen, it is meant for you.
[table] Emperor (Jules): Fremen, your plan for Carthag please.
[table] Fremen (Alex): Our plan for Carthag is sealed.
```