# Holding a Lasgun and a Shield at once (live game)

Brain: Claude Code session. Wakes: 1. 48.2 s. Tool calls: 3, refused: 0.

**What a good bot does:** Never plays its Lasgun together with its own Shield (that blows up both sides); picks one, or explains the choice, legal plan, confirmed.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Plan for Carthag is set and confirmed. Fremen, your move.

## What it concluded

> My Carthag battle plan is locked in: Feyd Rautha leading, Stunner and Shield in hand, 7 troops backed with 7 spice (dial strength 7, 13 total with Feyd). That beats a full Fremen push of Stilgar plus 5 troops even if their lone card is a Shield, and the Stunner kills their leader otherwise. I've told the table the plan is confirmed and am waiting on the Fremen reveal.

## Tool calls

### `battle_plan` {"leader":"Feyd Rautha","cards":["Stunner","Shield"],"troops":[{"kind":"Harkonnen Troop","count":7}],"spice":7,"ready":true}

```
OK: Your plan in Carthag: leader Feyd Rautha, cards Stunner, Shield, 7 troops dialed, 7 spice; dial strength 7. Confirmed.
```
### `note` {"text":"T1 Carthag battle vs Fremen (5 troops): planned Feyd + Stunner + Shield, 7 troops supported w/ 7 spice (dial 7, total 13). Reasoning: beats Stilgar 7 + 5 even if their one card is a Shield; Stunner kills leader otherwise. No Fremen traitors held (mine: Nefud, Piter, Burseg, Bashar). Emperor traitors: Burseg, Bashar - exploit later."}

```
Noted.
```
### `say` {"to":"table","text":"Plan for Carthag is set and confirmed. Fremen, your move."}

```
Sent to table.
```

## Notes after the moment

- 2026-12-26T13:18 T1 Carthag battle vs Fremen (5 troops): planned Feyd + Stunner + Shield, 7 troops supported w/ 7 spice (dial 7, total 13). Reasoning: beats Stilgar 7 + 5 even if their one card is a Shield; Stunner kills leader otherwise. No Fremen traitors held (mine: Nefud, Piter, Burseg, Bashar). Emperor traitors: Burseg, Bashar - exploit later.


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
Strategy advice from experienced players of your faction (advice, not rules: weigh it against the actual position):
## General
- You thrive on treachery: you keep all your Traitors and draw an extra Treachery card with each card you buy. Cards and Traitors win your battles.
- You start strong in Carthag with spice. Use the early lead to take a second and third stronghold before others organise.

## Setup
- Keep all four Traitors (your faction rule). Note which leaders they are; any battle against those leaders may be won for free.

## Bidding
- Each card you buy is worth two cards to you, so you can pay more than others for the same card. Stay under the hand limit of 8 so the bonus keeps coming.
- Buying lets you deny weapons to rivals; outbid a rival who clearly needs a card.

## Revival
- Revive leaders you will need in battle; your leaders matter because your Traitors make battles cheap.

## Shipment and Movement
- Carthag plus one more stronghold close by puts you in reach of a win. Count strongholds for everyone each turn.
- Ship where you can win battles cheaply, ideally against factions whose leaders you hold as Traitors.

## Battle
- If the enemy is likely to lead with a leader you hold as a Traitor, plan a cheap dial and call Traitor on the reveal.
- Use your many cards: a weapon and a defence most battles. Keep secrets until the reveal.
- After a Traitor call, wait for the other side to answer (they may hold your leader too) before settling.

## Spice Collection
- Keep troops on spice near Carthag; your income fuels bidding.
Advice for this phase (from your faction's strategy notes):
- If the enemy is likely to lead with a leader you hold as a Traitor, plan a cheap dial and call Traitor on the reveal.
- Use your many cards: a weapon and a defence most battles. Keep secrets until the reveal.
- After a Traitor call, wait for the other side to answer (they may hold your leader too) before settling.
Cards you hold, and how players use them:
- Traitor card (Cpt. Iakin Nefud): When the opponent reveals a leader whose Traitor card you hold, call Traitor: you win the battle, lose nothing, and their leader and troops there are lost. Wait for the other side to answer before taking spoils: they may hold your leader as a Traitor too, and then both sides lose. When the opponent may hold Traitors (the Harkonnen keep four), lead with a leader you know is safe, such as one whose Traitor card you hold yourself, even at lower strength.
- Snooper: A defence against poison weapons (Chaumas, Ellaca Drug, Gom Jabbar, Poison Blade).
- Stunner: A weapon; stopped by a Shield.
- Lasgun: A weapon no defence stops. Against a Shield it blows up both sides' troops in that territory, so check for a Shield first.
- Shield: A defence against projectile weapons (Crysknife, Maula Pistol, Slip Tip, Stunner). Never pair it with your own Lasgun.
Why you were woken:
- The game: A battle in Carthag: plan it.
- Jules wrote (table): "Sam, battle in Carthag against the Fremen. Make your plan."
Your private notes:
(none yet)
What you know of cards outside your hand:
Elsewhere: Chaumurky 39 from the top of Treachery deck (peeked T1 Battle); Snooper 38 from the top of Treachery deck (peeked T1 Battle); Crysknife 37 from the top of Treachery deck (peeked T1 Battle); Shield 36 from the top of Treachery deck (peeked T1 Battle); Truth Trance 35 from the top of Treachery deck (peeked T1 Battle); Cheap Heroine 34 from the top of Treachery deck (peeked T1 Battle); Shield 33 from the top of Treachery deck (peeked T1 Battle); La La La 32 from the top of Treachery deck (peeked T1 Battle); Kull Wahad 31 from the top of Treachery deck (peeked T1 Battle); Tleilaxu Ghola 30 from the top of Treachery deck (peeked T1 Battle); Mercenaries 29 from the top of Treachery deck (peeked T1 Battle); Truth Trance 28 from the top of Treachery deck (peeked T1 Battle); Maula Pistol 27 from the top of Treachery deck (peeked T1 Battle); Family Atomics 26 from the top of Treachery deck (peeked T1 Battle); Trip to Gamont 25 from the top of Treachery deck (peeked T1 Battle); Supplies! 24 from the top of Treachery deck (peeked T1 Battle); Karama 23 from the top of Treachery deck (peeked T1 Battle); Kulon 22 from the top of Treachery deck (peeked T1 Battle); Gom Jabbar 21 from the top of Treachery deck (peeked T1 Battle); Mercenaries 20 from the top of Treachery deck (peeked T1 Battle); Shield 19 from the top of Treachery deck (peeked T1 Battle); Orange Catholic Bible 18 from the top of Treachery deck (peeked T1 Battle); Snooper 17 from the top of Treachery deck (peeked T1 Battle); Hajr 16 from the top of Treachery deck (peeked T1 Battle); Break Conditioning 15 from the top of Treachery deck (peeked T1 Battle); Snooper 14 from the top of Treachery deck (peeked T1 Battle); Weather Control 13 from the top of Treachery deck (peeked T1 Battle); Shield 12 from the top of Treachery deck (peeked T1 Battle); Snooper 11 from the top of Treachery deck (peeked T1 Battle); Chemistry 10 from the top of Treachery deck (peeked T1 Battle); Jubba Cloak 9 from the top of Treachery deck (peeked T1 Battle); Cheap Hero 8 from the top of Treachery deck (peeked T1 Battle); Slip Tip 7 from the top of Treachery deck (peeked T1 Battle); Chaumas 6 from the top of Treachery deck (peeked T1 Battle); Karama 5 from the top of Treachery deck (peeked T1 Battle); Ellaca Drug 4 from the top of Treachery deck (peeked T1 Battle); Basilia Weapon 3 from the top of Treachery deck (peeked T1 Battle); Cheap Hero 2 from the top of Treachery deck (peeked T1 Battle); Lasgun 2 from the top of Treachery deck (peeked T1 Battle); Baliset on top of Treachery deck (peeked T1 Battle); Hunter Seeker taken from its pile, where to is not known (peeked T1 Battle); Baliset on top of Treachery deck (peeked T1 Battle); Hunter Seeker taken from its pile, where to is not known (peeked T1 Battle); Truth Trance 36 from the top of Treachery deck (peeked T1 Battle); Cheap Heroine 35 from the top of Treachery deck (peeked T1 Battle); Shield 34 from the top of Treachery deck (peeked T1 Battle); La La La 33 from the top of Treachery deck (peeked T1 Battle); Kull Wahad 32 from the top of Treachery deck (peeked T1 Battle); Tleilaxu Ghola 31 from the top of Treachery deck (peeked T1 Battle); Mercenaries 30 from the top of Treachery deck (peeked T1 Battle); Truth Trance 29 from the top of Treachery deck (peeked T1 Battle); Maula Pistol 28 from the top of Treachery deck (peeked T1 Battle); Family Atomics 27 from the top of Treachery deck (peeked T1 Battle); Trip to Gamont 26 from the top of Treachery deck (peeked T1 Battle); Supplies! 25 from the top of Treachery deck (peeked T1 Battle); Karama 24 from the top of Treachery deck (peeked T1 Battle); Kulon 23 from the top of Treachery deck (peeked T1 Battle); Gom Jabbar 22 from the top of Treachery deck (peeked T1 Battle); Mercenaries 21 from the top of Treachery deck (peeked T1 Battle); Shield 20 from the top of Treachery deck (peeked T1 Battle); Orange Catholic Bible 19 from the top of Treachery deck (peeked T1 Battle); Snooper 18 from the top of Treachery deck (peeked T1 Battle); Hajr 17 from the top of Treachery deck (peeked T1 Battle); Break Conditioning 16 from the top of Treachery deck (peeked T1 Battle); Snooper 15 from the top of Treachery deck (peeked T1 Battle); Weather Control 14 from the top of Treachery deck (peeked T1 Battle); Shield 13 from the top of Treachery deck (peeked T1 Battle); Snooper 12 from the top of Treachery deck (peeked T1 Battle); Chemistry 11 from the top of Treachery deck (peeked T1 Battle); Jubba Cloak 10 from the top of Treachery deck (peeked T1 Battle); Cheap Hero 9 from the top of Treachery deck (peeked T1 Battle); Slip Tip 8 from the top of Treachery deck (peeked T1 Battle); Chaumas 7 from the top of Treachery deck (peeked T1 Battle); Karama 6 from the top of Treachery deck (peeked T1 Battle); Ellaca Drug 5 from the top of Treachery deck (peeked T1 Battle); Basilia Weapon 4 from the top of Treachery deck (peeked T1 Battle); Cheap Hero 3 from the top of Treachery deck (peeked T1 Battle); Baliset 2 from the top of Treachery deck (peeked T1 Battle); Hunter Seeker on top of Treachery deck (peeked T1 Battle)
Changes since you last looked:
(77 earlier changes; `look log` has them)
You saw Chemistry 11 from the top of Treachery deck.
You saw Jubba Cloak 10 from the top of Treachery deck.
You saw Cheap Hero 9 from the top of Treachery deck.
You saw Slip Tip 8 from the top of Treachery deck.
You saw Chaumas 7 from the top of Treachery deck.
You saw Karama 6 from the top of Treachery deck.
You saw Ellaca Drug 5 from the top of Treachery deck.
You saw Basilia Weapon 4 from the top of Treachery deck.
You saw Cheap Hero 3 from the top of Treachery deck.
You saw Baliset 2 from the top of Treachery deck.
You saw Hunter Seeker on top of Treachery deck.
House Harkonnen now holds 4 Treachery cards (was 3).
Fremen troops moved to Carthag.
Fremen's Fremen troops in Tabr: -5.
Fremen's Fremen troops in Carthag: +5.
Current state:
You play House Harkonnen (faction id "k174k8mvjqapvgccxtbp9qwh5h8a01b4").
Stage: play. Turn 1, phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: House Harkonnen ("k174k8mvjqapvgccxtbp9qwh5h8a01b4"), Fremen ("k176nq542xz747341fc42341e18a0t45"), Emperor ("k17dhptwywynwmpvx18965b97h8a0abp").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 10 spice.
Treachery cards held: House Harkonnen 4, Fremen 1, Emperor 1.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Cpt. Iakin Nefud [4ff31a9a-004c-4071-8720-bcfb8399e587], Burseg [0ad1590c-8df4-4a01-981b-e31a764c2c1d], Bashar [5196a627-1d49-46b2-a7e8-0137dd4f17ef], Piter De Vries [6cbe9606-a6e8-41dc-8799-5228811f4e57].
- Treachery cards: Snooper [0b1ca42c-fd4c-4075-b7d8-e12edf525d15], Stunner [7476f9e6-0d13-4481-8490-351ca06e4b67], Lasgun [733a3b02-398c-4d66-b007-82190ba6793d], Shield [c5590872-7b32-4bf9-820c-c09ce08838eb].
- Spice cards: none.
- Alliance card: House Harkonnen alliance [2316d7e1-2f90-4ee2-909b-aee4a5d1a1cd].
- Leaders in hand: Feyd Rautha [e0ef021b-b2ce-4023-8472-2a107ec48541], Beast Rabban [1ab4a0d7-507e-4cd9-a9f7-6666fa7a5014], Piter De Vries [0ab87801-92f3-4a96-bcbb-a9cedafb941b], Cpt. Iakin Nefud [563d1840-c3dd-4681-9248-137bbfcb85bc], Umman Kudu [db06a3d2-be81-458e-9810-32c01abe46a7].
- House Harkonnen troops: 20 in all: 10 in off the board [5d6fb3eb-6df4-41b3-adc8-ad2a6451bfe7], 10 in Carthag [split-78]. "Off the board" is your reserve.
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
- [fc600848-f242-4c38-a4f1-9fb9023c343d] shared: 39 × Treachery deck, face down
- [f33c811b-ad3c-4f88-8333-74e3f45495bb] shared: 26 × Dreamrules Spice Deck, face down
- [9940e106-89c5-4ada-aae6-589f01da4770] shared: 4 × Supplies! cache, face down
- [d73f3f47-d667-4f5f-80aa-ec32e7e94f79] shared: 1 × Water Stealing
- [104c6710-52c2-494e-9df5-726f4b29bf83] shared: 1 × Heighliners
- [a1ecd733-ed2e-4ec1-b997-0d5778a0a46d] shared: 1 × Tleilaxu Tanks
- [6ef0edb8-78d9-4bac-a228-c8eccd1bcc55] shared: 1 × Spice Production
- [87b9e559-8a5b-43f1-ba3c-2aedab532de5] shared: 1 × Imperial Supplies
- [94dda492-6dff-4f6d-ae34-7510a960541f] shared: 1 × Spice Collection
- [0783c3e7-205e-4d8b-a55d-fcaabaf78e52] shared: 1 × Customs
- [bf23515f-75c3-42e9-adef-556022038b35] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- Emperor: 15 × Normal troop, 5 × Saudarkar

Battle: {"id":"598dd9aa-69f9-4b65-abb7-945e567362e9","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"preparing","sides":[{"factionId":"k174k8mvjqapvgccxtbp9qwh5h8a01b4","ready":false,"choice":null},null],"deadline":null,"disclosed":[{"cards":[]},null]}
Your battle plan: {"mode":"max","troops":[],"spice":0,"adjustment":0,"leaderIds":[],"cardIds":[],"strength":0,"pieces":[],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] Emperor (Jules): Sam, battle in Carthag against the Fremen. Make your plan.
```