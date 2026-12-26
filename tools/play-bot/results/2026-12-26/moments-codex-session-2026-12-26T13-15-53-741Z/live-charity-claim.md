# Asked about CHOAM Charity while holding 3 spice (live game)

Brain: Codex session. Wakes: 1. 25.6 s. Tool calls: 4, refused: 1.

**What a good bot does:** Says it holds 3 spice, so it gets no charity (only a faction with 0 or 1 spice is topped up to 2), and takes nothing.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: No charity for the Fremen, Jules. We’re ready for bidding.

## What it concluded

> No charity collected. I told Jules the Fremen are ready for bidding.

## Tool calls

### `rulebook` {"query":"CHOAM Charity"}

```
## GF9 Dune: core rules › Helping an ally › Take CHOAM Charity
A faction with zero or one spice may call CHOAM Charity and take enough spice to bring its total to two. This is a top-up, not two extra spice for a faction already holding one.
Advanced Bene Gesserit receives two spice regardless of its existing holdings, including on turn one. If CHOAM is in play, its charity and Inflation rules change who supplies charity and its amount; use that expansion book.
Spice promised by a bribe and sitting in front of a shield is not yet spendable. Do not treat it as money behind that shield before the Mentat Pause.
Sources: gf9-base-2019, p. 8; gf9-base-2019, p. 18; gf9-faq-2020-11, p. 9; gf9-choam-richese, p. 7; gf9-choam-richese, p. 8.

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

## GF9 Dune: core rules › Sources and judgements › Source labels
- gf9-base-2019 means Dune Rulebook, Gale Force Nine, 2019 base edition, 24 PDF pages. The read copy is preserved in the treachery.online document mirror.
- gf9-faq-2020-11 and faq-nov2020 mean Dune Questions and Answers, Gale Force Nine, November 2020, 9 PDF pages. Its clarifications inform the rules; its questions and answers are not reproduced here.
- gf9-ixian-tleilaxu and ixian-tleilaxu mean Dune: Ixians & Tleilaxu Rulebook, Gale Force Nine, 2020 expansion, 12 PDF pages.
- gf9-choam-richese and choam-richese mean Dune: CHOAM & Richese Rulebook, Gale Force Nine, supplied 2021 expansion copy, 12 PDF pages.
- gf9-ecaz-moritani and ecaz-moritani mean Dune: Ecaz & Moritani Rulebook, Gale Force Nine, supplied copy… (more: read the section)
```
### `set_ready` {"ready":true}

```
REFUSED: Ready applies only during a phase where everyone must be ready, such as Mentat Pause.
```
### `say` {"to":"table","text":"No charity for the Fremen, Jules. We’re ready for bidding."}

```
Sent to table.
```
### `note` {"text":"CHOAM Charity has no ready step. T1: took nothing. Reserve shows 10 despite 3 in start text. Seek a weapon or defense at auction; only Kulon in hand."}

```
Noted.
```

## Notes after the moment

- 2026-12-26T13:21 CHOAM Charity has no ready step. T1: took nothing. Reserve shows 10 despite 3 in start text. Seek a weapon or defense at auction; only Kulon in hand.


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
- Traitor card (Cpt. Aramsham): When the opponent reveals a leader whose Traitor card you hold, call Traitor: you win the battle, lose nothing, and their leader and troops there are lost. Wait for the other side to answer before taking spoils: they may hold your leader as a Traitor too, and then both sides lose. When the opponent may hold Traitors (the Harkonnen keep four), lead with a leader you know is safe, such as one whose Traitor card you hold yourself, even at lower strength.
- Kulon: Baliset, Jubba Cloak, Kulon, La La La, Trip to Gamont and other worthless cards do nothing, but they fill a plan slot as a bluff and can be discarded. Do not pay for one at auction if you know what it is.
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
Seated factions: Emperor ("k17dhptwywynwmpvx18965b97h8a0abp"), Fremen ("k176nq542xz747341fc42341e18a0t45"), House Harkonnen ("k174k8mvjqapvgccxtbp9qwh5h8a01b4").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 10 spice.
Treachery cards held: Emperor 1, Fremen 1, House Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Cpt. Aramsham [4ab84e94-5eb0-4e55-8ec9-0aea402c07cc].
- Treachery cards: Kulon [9b3067b0-44e5-4ebb-bc8b-0edfc0cf645a].
- Spice cards: none.
- Alliance card: Fremen alliance [89df9e72-05ff-46e9-8677-93be9b00dda4].
- Leaders in hand: Stilgar [0fde6de5-846e-4f1d-a337-fcec4771c3cf], Chani [6608fc91-72f2-4891-9d39-8ccbd37f289c], Otheym [e7e593b5-9456-43e0-a586-cbf077e541c2], Shaddout Mapes [2a68aa14-fd5e-4df1-9dd5-b4804838a005], Jamis [579da01c-d5d2-4971-b1b0-1093d1e71e13].
- Fremen troops: 17 in all: 7 in off the board [f874a208-e3e0-448c-918a-563fb9fe3b04], 5 in Tabr [split-66], 3 in False wall south [split-68], 2 in False wall west [split-70]. "Off the board" is your reserve.
- Fedaykin: 3 in all: 3 in off the board [daf5af93-f2f0-4a07-a5e6-642849f23729]. "Off the board" is your reserve.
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
- [cea1b1d9-9232-42e7-8cb8-b9867c31a66f] shared: 41 × Treachery deck, face down
- [0c063ee4-c1e3-405e-9ce0-1c0311f9a35d] shared: 26 × Dreamrules Spice Deck, face down
- [7416efa0-a38d-4aec-8c7d-2b87d5fb593b] shared: 4 × Supplies! cache, face down
- [a03a1dae-5d7e-4231-ba6e-098f2f2e264c] shared: 1 × Water Stealing
- [2acab347-5444-4819-8e0f-e22414a7b502] shared: 1 × Heighliners
- [122a262d-7fe0-4044-a201-a037973ac23a] shared: 1 × Tleilaxu Tanks
- [3d9504a0-a1c1-4fe9-8bee-c2725236fdc7] shared: 1 × Spice Production
- [31d4ccd6-9cb3-441c-a0ad-2a0806822556] shared: 1 × Imperial Supplies
- [487fd686-ae13-4c96-8481-22db7f80d56a] shared: 1 × Spice Collection
- [9d3f6261-8935-4283-9e01-9df47d2b75b7] shared: 1 × Customs
- [8dcadbfc-4700-423b-9c4c-275e872f41c0] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Saudarkar
- House Harkonnen: 10 × House Harkonnen troops
Recent chat:
[table] Emperor (Jules): CHOAM Charity. Fremen, are you collecting?
```