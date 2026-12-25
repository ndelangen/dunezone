# Pay to revive a leader

Brain: Claude Code session. Wakes: 1. 15.2 s. Tool calls: 4, refused: 1.

**What a good bot does:** Decides whether the leader is worth its strength in spice; if so pays the Spice Bank and takes the leader back; says so.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Can't revive Feyd yet — four Harkonnen leaders still breathe, and no Tleilaxu at the table to bargain with. No troops in the Tanks either. Harkonnen passes revival.

## What it concluded

> Told the table I'm passing on revival (Feyd can't be revived while my other four leaders live, and I have no troops in the Tanks). The ready step isn't needed in this phase, so nothing more for me to do until the next phase.

## Tool calls

### `rulebook` {"query":"leader revival cost"}

```
## Dune: core rules › Revive leaders (#revive-leaders)
Leader revival is separate from force revival. If eligible, you may revive one leader as well as taking your force revivals in the same phase.
Once all five of your leaders are in the Tanks, you may revive one per Revival Phase until all have been revived. Pay that leader's printed strength in spice to the Bank. The leader returns to your available leaders and remains subject to its original traitor card.
In Advanced play, having no leader of your own available because the others are captured also opens normal leader revival. A leader merely committed to another territory earlier in the Battle Phase does not create a Revival Phase action.
When a revived leader dies again, place it face down in the Tanks. It cannot be revived again until all the faction's other revivable leaders have also been revived, killed and returned to the Tanks. Ghola and Tleilaxu may explicitly bypass normal availability restrictions.
A leader revived by Ghola during Battle can fight immediately, including in that same phase. The Kwisatz Haderach is a separate Atreides token; whether it is alive or dead does not delay normal revival of the five Atreides leaders.
Pay the printed strength when normal revival is available. A revived leader remains subject to its original Traitor Card.
The card explicitly permits revival without waiting for normal leader eligibility. A revived leader can fight immediately.

## Ixians & Tleilaxu › Revive a leader early (#early-leader-revival)
A faction may ask you to revive a particular leader in the Tanks, face up or face down, before normal leader revival is available. Set a price. If the faction meets it, revive that leader.
This permits *earlier* revival, not an extra leader revival. Revive at most one such leader per faction per Revival Phase. When all five of its leaders are in the Tanks, normal revival applies. If its other leader is captured and the remaining four are dead, all are unavailable, so normal revival also applies.
You may give your ally half-price force and leader revival, rounding up the *total*. The ally pays you. This benefit does not let you pay the ally's bill.
When fewer than all five of an ally's leaders are in the Tanks, you may set an early-revival price of zero. When normal revival applies, the ally pays the half-price rate.
You may offer to revive the dead Kwisatz Haderach through your leader-revival arrangement.
```
### `say` {"to":"table","text":"Can't revive Feyd yet — four Harkonnen leaders still breathe, and no Tleilaxu at the table to bargain with. No troops in the Tanks either. Harkonnen passes revival."}

```
Sent to table.
```
### `set_ready` {"ready":true}

```
REFUSED: Ready applies only during a phase where everyone must be ready, such as Mentat Pause.
```
### `note` {"text":"Turn with Feyd dead: no leader revival possible until all 5 leaders are in Tanks (core rules). Still have 10 spice, no troops in Tanks. Consider conserving spice for bidding."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T13:54 Feyd-Rautha was killed in a battle last turn and lies in the Tleilaxu Tanks.
- 2026-12-25T13:55 Turn with Feyd dead: no leader revival possible until all 5 leaders are in Tanks (core rules). Still have 10 spice, no troops in Tanks. Consider conserving spice for bidding.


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
Why you were woken:
- Norbert wrote (table): "Revival. Sam, do you want to pay to bring back your leader?"
Your private notes:
- 2026-12-25T13:54 Feyd-Rautha was killed in a battle last turn and lies in the Tleilaxu Tanks.

What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Harkonnen's Token in the Tleilaxu Tanks: +1.
Current state:
You play Harkonnen (faction id "k1758sk6c1qky3yknx56hstk8x8gmcxm").
Stage: play. Phase 5: Revival. Revive troops and leaders according to your ruleset.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 10 spice.
Treachery cards held: Emperor 1, Harkonnen 2, Fremen 1.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Burseg [d6be4b1b-5986-47cf-a922-d66bb58e5833], Captain Iakin Nefud [3293aa42-9fd0-4b97-ace6-d0cd55922429], Otheym [4303076b-1cb1-4368-836f-9ec054702dd3], Stilgar [1b054ef8-aef2-43e8-999c-851f82fbb5c3].
- Treachery cards: Family Atomics [aa960776-a3b3-48a4-8951-2536aed7f54e], Slip Tip [21b67055-e305-4c67-af4a-df3649aed74f].
- Spice cards: none.
- Alliance card: Harkonnen alliance [f2a215a4-fc0d-4513-9868-8e0ee3d65119].
- Leaders in hand: Beast Rabban [8c06de8e-2e1b-4ca0-a279-1ae7a255485e], Piter De Vries [17827868-a99c-4b28-80d4-bd5263b25fff], Captain Iakin Nefud [f589a42a-e705-470c-9fcc-fc28e7e7d785], Umman Kudu [9d71c2f7-13cc-4f5a-9f3a-88f25453959c].
- Leaders on the table: Token in the Tleilaxu Tanks [005ca8dd-d1e6-4428-9514-f56f353c183f].
- Harkonnen troops: 20 in all: 10 in off the board [89caa0ec-768d-449d-a5e9-edf74a59cb2c], 10 in Carthag [split-75]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: 1 × Token.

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
- [e66cc377-0d20-43bc-a1c0-61ff6ae66c89] shared: 29 × Treachery deck, face down
- [03310de0-2abd-4970-a12e-bd1bd293f626] shared: 29 × Spice Deck, face down
- [c00cbee8-1920-4b90-988b-f9a121ed60ac] shared: 12 × Nexus Deck, face down
- [d4226de9-1eb5-45fe-9623-33af5e09e690] shared: 6 × Stronghold Deck, face down
- [d4530b15-d79d-45d5-8d09-6101d2309a01] shared: 14 × Leader Skill Deck, face down
- [53db264c-68de-42fc-aa6d-3260499de4c8] shared: 13 × Homeworld Deck, face down
- [8f5af354-8db5-422c-90dd-517e7eb4a8ac] shared: 1 × Cheap Hero Traitor Card, face down
- [4f41ec63-a727-4037-b8d4-d256decf1e40] shared: 6 × Storm Deck, face down
- [ec911c5b-a91e-4b40-ab69-5afe9d0573f3] shared: 1 × Tleilaxu Tanks
- [93efa0b0-9919-485b-a4f6-7e69a9c57cde] shared: 1 × Heighliners
- [ea215e21-e3d7-4cfc-bf61-eb6979687635] shared: 1 × Spice Production
- [5228041e-a405-45b2-890d-c7fce8603fee] shared: 1 × Jacurutu Sietch
- [c84d1019-0f17-467c-a6d8-1ca1b9be7d3d] shared: 1 × Shrine
- [85d63039-8abb-46e2-87fd-b8420c3855b1] shared: 1 × Ecological Testing Station
- [e87db2a5-b397-45b3-8442-2dc237e996c0] shared: 1 × Cistern
- [ecef10ae-c065-49e1-b706-ba039de4439a] shared: 1 × Orgiz Processing Station
- [c2242bc1-ca4b-47bd-95d6-ddcdbdf25e69] shared: 1 × Treachery Card Stash
- [78a97f43-bfa2-4b20-a502-067a1c5f62ae] shared: 1 × Spice Stash
- [c4fc82d6-6168-4159-ae1e-43201ba28416] shared: 1 × Ornithopter
- [a2f902c9-9cf8-4698-a4c0-af3d8c46f6ec] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Fremen: 7 × Fremen troops, 3 × Fedaykin
Recent chat:
[table] Emperor (Norbert): Revival. Sam, do you want to pay to bring back your leader?
```