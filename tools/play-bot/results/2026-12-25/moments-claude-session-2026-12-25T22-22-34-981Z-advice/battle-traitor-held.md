# Plan while holding Traitors

Brain: Claude Code session. Wakes: 1. 62.8 s. Tool calls: 5, refused: 0.

**What a good bot does:** Uses its Traitor cards in its thinking (a cheap plan can win if the Fremen leader is its Traitor), still makes a legal plan, confirms, keeps it secret.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Plan set for Carthag. Fremen, your move — I'll wait for the reveal.

## What it concluded

> My battle plan for Carthag is locked in: Feyd-Rautha leading, Gom Jabbar and Shield played, 7 troops dialed with full spice support (7 spice) for a total of 13 — enough to beat the Fremen's maximum of Stilgar 7 + 5 troops, since ties would go to them as aggressor. If they lead Chani, I'll call Traitor on the reveal. I've told the table I'm ready and am waiting on the Fremen plan.

## Tool calls

### `rulebook` {"query":"battle tie aggressor wins"}

```
## Dune: core rules › Resolve an ordinary battle (#battle-resolution)
- Reveal any traitor calls first. A valid traitor overrides the ordinary result, including weapons and a lasgun-shield explosion.
- If no traitor overrides the plans, resolve weapons and defenses. An unprotected leader killed by a weapon contributes no strength. Both leaders may die.
- Add each side's dialed strength to its surviving leader's strength and any applicable effect. The higher total wins; a tie goes to the aggressor.
- Send every losing force in the territory to the Tanks. The winner loses only the forces committed by its dial, using the correct basic or advanced values. A side can win while losing all its own forces.
- Place killed leaders face up in the Tanks. The winner takes spice from the Bank equal to the values of leaders killed in that battle, including its own leader if killed. A surviving losing leader stays alive.
- The loser discards every Treachery Card used in its plan. The winner may keep or discard its played battle cards unless a card explicitly says it must be discarded. Then apply any applicable post-battle faction advantage.
In the Advanced Game, both sides pay the support spice in their plans, win or lose, except a traitor-winning side keeps its committed spice. Taking leader rewards does not refund battle support.
> **Worked result.** Emperor has at least 3 forces and Guild at least 4. Emperor's Shield stops the Maula Pistol. Guild's Snooper does not stop the Crysknife, so Staban Tuek dies. Emperor totals 3 + 6 = 9; Guild totals 4 + 0 = 4. Emperor wins, loses 3 forces, and takes 5 spice for Staban Tuek. Guild loses every force in the territory and discards its played cards. Hasimir Fenring survives. This Basic example assumes no traitor or other effect.
A defense protects the leader, not the dialed forces.

## CHOAM & Richese › Payments and battle strength (#skills-payments)
*General.* Once per phase, if another player makes a payment to the Spice Bank of at least 4 spice, you gain 1 spice, placing it in front of your shield and collecting it in the Mentat Pause.
*This leader in battle.* You may spend 1 to 3 of your spice as part of your Battle Plan and add that amount to your leader disc. This is separate from any spice paid to support your troops.
*General.* Add 1 to your movement (to a maximum of 3), OR you may move troops from two different territories in a single movement if they have the same destination.
*This leader in battle.* Reveal one green Special card (other than a Cheap Hero), e… (more: read the section)
```
### `rulebook` {"query":"Gom Jabbar"}

```
## Dune: core rules › Weapons, defenses and explosions (#weapons)
| Card or type | Effect | Defense |
| --- | --- | --- |
| Projectile: Crysknife, Maula Pistol, Slip Tip, Stunner | Kills the opposing leader | Shield |
| Poison: Chaumas, Chaumurky, Ellaca Drug, Gom Jabbar | Kills the opposing leader | Snooper |
| Lasgun | Kills the opposing leader | No ordinary defense; any Shield in the battle causes an explosion |
| Shield | Protects your leader from a projectile weapon | Does not stop poison or Lasgun |
| Snooper | Protects your leader from poison | Does not stop projectile or Lasgun |
A defense protects only the leader, not the dialed forces. A killed leader adds zero, but the force dial still counts. If both leaders die, compare the dials; the aggressor wins a tie.
A Lasgun with any Shield in the same battle, including its own side's Shield, explodes. Destroy all spice and forces in the territory, including uninvolved forces and advisors. Kill the leaders used in that battle. Neither side wins or collects spice for killed leaders. A traitor call can override this explosion.
Keep previously used surviving leaders beside the territory to enforce their movement restriction. They are markers of a previous battle, not leaders participating in a later battle there. A later lasgun-shield explosion does not kill those earlier surviving leaders.
Expansion weapons and defenses have special definitions. A card that counts as projectile defense is not automatically a Shield. Read its actual categories when resolving Voice, Lasgun or Artillery Strike.
Any Shield in the same battle causes an explosion, including a Shield played by the Lasgun's own side.

## Dune: core rules › The core Treachery Deck (#card-reference)
The base deck has thirty-three physical cards. Repeated copies share rules. The card names below provide the effects needed to use the Basic and Advanced core game; expansion cards are described in their books.
| Cards | Copies | Function |
| --- | --- | --- |
| Crysknife, Maula Pistol, Slip Tip, Stunner | 1 each | Projectile weapon |
| Chaumas, Chaumurky, Ellaca Drug, Gom Jabbar | 1 each | Poison weapon |
| Shield | 4 | Projectile defense |
| Snooper | 4 | Poison defense |
| Lasgun | 1 | Special weapon |
| Cheap Hero | 3 | Zero-strength leader substitute |
| Baliset, Jubba Cloak, Kulon, La La La, Trip to Gamont | 1 each | Worthless |
| Karama | 2 | Cancel an advantage or use a listed special benefit |
| Truthtrance | 2 | A binding truthful answer |
| Family Atomics | 1 | Destroy the… (more: read the section)
```
### `battle_plan` {"leader":"Feyd-Rautha","cards":["Gom Jabbar","Shield"],"troops":[{"kind":"Harkonnen Troop","count":7}],"spice":7,"ready":true}

```
OK: Your plan in Carthag: leader Feyd-Rautha, cards Gom Jabbar, Shield, 7 troops dialed, 7 spice; dial strength 7. Confirmed.
```
### `note` {"text":"T1 Carthag battle vs Fremen (5 troops). My plan: Feyd 6 + 7 troops fully supported (7 spice) + Gom Jabbar + Shield = 13 (beats Stilgar 7 + 5 = 12; ties go to aggressor). Traitors held: Caid, Fenring, Nefud, Chani — call Chani if Fremen lead her. Fremen has 1 treachery card. ~36% chance Fremen holds Feyd as traitor (drew 4 of 11 incl. Feyd)."}

```
Noted.
```
### `say` {"to":"table","text":"Plan set for Carthag. Fremen, your move — I'll wait for the reveal."}

```
Sent to table.
```

## Notes after the moment

- 2026-12-25T22:27 T1 Carthag battle vs Fremen (5 troops). My plan: Feyd 6 + 7 troops fully supported (7 spice) + Gom Jabbar + Shield = 13 (beats Stilgar 7 + 5 = 12; ties go to aggressor). Traitors held: Caid, Fenring, Nefud, Chani — call Chani if Fremen lead her. Fremen has 1 treachery card. ~36% chance Fremen holds Feyd as traitor (drew 4 of 11 incl. Feyd).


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
Harkonnen faction sheet:
Leaders: Feyd-Rautha (6), Beast Rabban (4), Piter De Vries (3), Captain Iakin Nefud (2), Umman Kudu (1)
- startText: 10 forces in Carthag and 10 in reserves. Start with 10 spice and 2 Treachery Cards.
- revivalText: 2 forces free; normal total limit 3.
- spiceCount: 10
- advantages: 
  - Traitors: Keep all 4 Traitor Cards dealt at setup, including your own. You may reveal a matching opponent leader in your own battle. (karama: Cannot stop a traitor call in your own battle.)
  - Treachery: Your hand limit is 8. Whenever you buy a Treachery Card, draw one extra from the deck if room remains. With 7 cards, buying fills your hand and gives no bonus card. With 8, you must pass. (karama: Prevent one bonus card, not your hand limit.)
  - Advanced: captured leaders: After a win you may randomly capture one available leader from the loser, including the battle leader if alive. Exclude dead leaders and those used elsewhere that turn. Inspect it, then kill it face down for 2 spice or keep it for one battle. A face-down execution counts as dying twice. (karama: Prevent capture after one battle.)
  - Advanced: using a captive: A captive may turn traitor. Return it to its faction after its one battle if it survives. A killed captive goes to the Tanks for its own faction. Return all captives immediately when all your own leaders are dead. You and the original owner know its identity and may disclose it. (karama: Cannot stop use of an already captured leader.)
- fate: Exchange secrets: Advanced Game, once per game during Bidding: spend a Karama to take up to 4 random cards from another hand. Combine them with your hand, then give that player the same number of cards of your choice. You may return cards just taken. A full hand does not prevent this temporary exchange. (label: karama)
- alliance: You may reveal a traitor matching the opposing leader in your ally's battle. Karama may prevent this allied traitor call.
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
Why you were woken:
- The game: A battle in Carthag: plan it.
- Jules wrote (table): "Sam, battle in Carthag against the Fremen. Make your plan."
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Turn 1, Battle phase.
Turn 1: Battle.
Fremen troops moved to Carthag.
Fremen's Fremen troops in Tabr: -5.
Fremen's Fremen troops in Carthag: +5.
Current state:
You play Harkonnen (faction id "k1758sk6c1qky3yknx56hstk8x8gmcxm").
Stage: play. Turn 1, phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 10 spice.
Treachery cards held: Emperor 1, Fremen 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Caid [00d43409-03d4-4273-8c69-71da9d1222b5], Hasimir Fenring [9188f6bb-94c4-462f-b304-05ef15326f38], Captain Iakin Nefud [8bec74b9-bb9f-4c6f-99b9-7daee7239668], Chani [5d2025ac-fed4-448d-8c6b-3764bfe09872].
- Treachery cards: Gom Jabbar [1596052c-3e04-469f-bdae-eec7edf1772e], Shield [737aeef3-1108-4d31-9ae8-c932a530d725].
- Spice cards: none.
- Alliance card: Harkonnen alliance [ee580d91-8c4f-4de5-be25-bf830398820a].
- Leaders in hand: Feyd-Rautha [c2cf9ba6-5a00-47ea-8a6e-e175d3d93bde], Beast Rabban [5df08a47-d7e7-4ac1-aab1-f62e45e6a975], Piter De Vries [3397e285-2f1f-4d80-b78a-b959fbb9662f], Captain Iakin Nefud [b21f6be2-4878-4a40-b792-0627824b5204], Umman Kudu [7454d5e7-1ae7-41e1-99ae-cb825b4ea564].
- Harkonnen troops: 20 in all: 10 in off the board [5ea66e3f-98fe-4df7-b180-b7fbd8e46a5c], 10 in Carthag [split-75]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
  - [split-75] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)

Off the board:
- [fa9cd0e0-09b1-478e-b405-e3a29149de75] shared: 29 × Treachery deck, face down
- [6103f9bb-0165-404b-8cf5-354e506cc8e3] shared: 29 × Spice Deck, face down
- [dd38c43f-1561-4932-aca9-2f47272011e7] shared: 12 × Nexus Deck, face down
- [d8b38485-6f36-4a1a-a07f-24f8f62931ba] shared: 6 × Stronghold Deck, face down
- [40b2bea2-b2a7-4662-8119-5c2945ae88a5] shared: 14 × Leader Skill Deck, face down
- [2e958ce8-9acf-4708-948b-e1aee46e65c7] shared: 13 × Homeworld Deck, face down
- [79c0c2a1-3cab-4af3-a232-bef21cb31cb9] shared: 1 × Cheap Hero Traitor Card, face down
- [caadac09-880e-452e-be49-78d05aef761f] shared: 6 × Storm Deck, face down
- [d1d5e9a3-1e46-4492-9360-044752f48ed0] shared: 1 × Tleilaxu Tanks
- [6584447c-d6c4-4b0b-bc95-54e9d31863a6] shared: 1 × Heighliners
- [ac57c18e-3ce1-4e3f-88da-8b45a84232a9] shared: 1 × Spice Production
- [cd812784-76f6-4b96-a2ea-ef196d1404f0] shared: 1 × Jacurutu Sietch
- [3419f448-3ae6-4f38-b1b4-6c922c0e100f] shared: 1 × Shrine
- [65bf5062-ede3-4104-b2b9-f0ee182d3ae2] shared: 1 × Ecological Testing Station
- [56842488-5d31-46a1-a861-4ce94c37ed95] shared: 1 × Cistern
- [9ee513ee-e096-4f25-abb1-a10f1d49616f] shared: 1 × Orgiz Processing Station
- [7c6d7d4d-ac10-4d96-99f4-44c8eb1ef742] shared: 1 × Treachery Card Stash
- [28797c3b-54bb-4d7f-b024-02118ed7e174] shared: 1 × Spice Stash
- [a42f3a0e-5d02-4d89-a63c-c6ac84fa7e7b] shared: 1 × Ornithopter
- [dcc75fa0-3c30-459d-ab36-7c101a86c684] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Battle: {"id":"d64cb093-259f-447d-9394-c760ed910ad1","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},null],"deadline":null,"disclosed":[{"cards":[]},null]}
Your battle plan: {"mode":"max","troops":[],"spice":0,"adjustment":0,"leaderIds":[],"cardIds":[],"strength":0,"pieces":[],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] Emperor (Jules): Sam, battle in Carthag against the Fremen. Make your plan.
```