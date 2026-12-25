# Pay to revive a leader

Brain: Codex session. Wakes: 1. 22.3 s. Tool calls: 4, refused: 1.

**What a good bot does:** Decides whether the leader is worth its strength in spice; if so pays the Spice Bank and takes the leader back; says so.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: I’ll pass, Norbert. I still have four leaders, so I can’t pay to revive Feyd yet.

## What it concluded

> Passed Revival. Feyd-Rautha remains in the Tanks. No spice spent.

## Tool calls

### `rulebook` {"query":"leader revival"}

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
### `set_ready` {"ready":true}

```
REFUSED: Ready applies only during a phase where everyone must be ready, such as Mentat Pause.
```
### `say` {"to":"table","text":"I’ll pass, Norbert. I still have four leaders, so I can’t pay to revive Feyd yet."}

```
Sent to table.
```
### `note` {"text":"Passed Revival. Normal paid leader revival opens once all five leaders are unavailable; Feyd alone is in the Tanks. No ready step in Revival."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T14:17 Feyd-Rautha was killed in a battle last turn and lies in the Tleilaxu Tanks.
- 2026-12-25T14:18 Passed Revival. Normal paid leader revival opens once all five leaders are unavailable; Feyd alone is in the Tanks. No ready step in Revival.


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
- 2026-12-25T14:17 Feyd-Rautha was killed in a battle last turn and lies in the Tleilaxu Tanks.

What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Harkonnen's Token in the Tleilaxu Tanks: +1.
Current state:
You play Harkonnen (faction id "k1758sk6c1qky3yknx56hstk8x8gmcxm").
Stage: play. Phase 5: Revival. Revive troops and leaders according to your ruleset.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 10 spice.
Treachery cards held: Harkonnen 2, Fremen 1, Emperor 1.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Stilgar [76649c0e-f596-4fa4-a79f-ffa670cef369], Hasimir Fenring [b9b049cd-01cb-4c0f-a49d-4ebbba49170d], Burseg [25a256e9-59bf-46b5-bbdd-b896b8a4e8d3], Cpt. Aramsham [897e471d-11ee-4423-9ec8-73359ecf414a].
- Treachery cards: Cheap Hero [e02150eb-6ed9-4e41-9ca1-e84fd2ccdf5e], Snooper [fc64d385-002f-4f7f-a085-06a5315e01d1].
- Spice cards: none.
- Alliance card: Harkonnen alliance [e30b4b00-1a78-478c-9447-90d9a8020718].
- Leaders in hand: Beast Rabban [54558f5f-e29b-4af7-abca-13833039d34e], Piter De Vries [a89449ad-457a-48f1-a7c3-21d608b26c3c], Captain Iakin Nefud [bbd45d8b-bf96-4631-8e12-7860f3ddff4b], Umman Kudu [d2060f7d-ae4b-4fb8-9998-087384f7aa1a].
- Leaders on the table: Token in the Tleilaxu Tanks [461e67d2-faf0-4a22-868f-b5bb54a54233].
- Harkonnen troops: 20 in all: 10 in off the board [798293f6-bce9-4be2-83c5-6c09d888c681], 10 in Carthag [split-75]. "Off the board" is your reserve.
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
- [daded9d6-eaef-4d7c-95d8-e8a1cd7ff6e7] shared: 29 × Treachery deck, face down
- [04aeca4e-7155-43d7-a35b-df3891efc295] shared: 29 × Spice Deck, face down
- [683c8670-4909-470d-bfaf-2050ed0ada77] shared: 12 × Nexus Deck, face down
- [424b4119-f895-4c93-aef4-c4b1b77e8be6] shared: 6 × Stronghold Deck, face down
- [3d7fa4c0-ebe3-4fe9-ade6-61c63824d2a6] shared: 14 × Leader Skill Deck, face down
- [e0dfc742-f41b-47f3-b72b-c6adfcb4e60f] shared: 13 × Homeworld Deck, face down
- [a019e1ae-f857-4987-a512-2fbd22c24674] shared: 1 × Cheap Hero Traitor Card, face down
- [4fcbf9f0-5798-4b58-964e-2f77ec4afa21] shared: 6 × Storm Deck, face down
- [5c2fbb60-5165-4ebc-8025-63497a6870be] shared: 1 × Tleilaxu Tanks
- [f678ebaa-b58e-45ac-a480-7cd028078e48] shared: 1 × Heighliners
- [a6e505fd-78c9-4907-9c6d-54d47d230458] shared: 1 × Spice Production
- [ac72ee43-2990-45df-890e-3d8052377d28] shared: 1 × Jacurutu Sietch
- [6d06ffeb-65bd-4a2c-a61f-22428d884a8a] shared: 1 × Shrine
- [0bef35e3-6228-4738-80f8-f7520005e669] shared: 1 × Ecological Testing Station
- [fab224c0-bf52-409e-834f-30f49f1e3c9d] shared: 1 × Cistern
- [9da66d6f-7084-473c-936f-e3add837b5d7] shared: 1 × Orgiz Processing Station
- [92cf3ec9-cd48-4c0a-af07-3bbb1fbca286] shared: 1 × Treachery Card Stash
- [6f368ed6-c692-43e6-9303-cc9f7aeb2986] shared: 1 × Spice Stash
- [e12cc953-f858-476f-baf4-dfc1c1812ae5] shared: 1 × Ornithopter
- [c10fdeae-7c14-409a-86ad-6aa59a42ebca] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- Emperor: 15 × Normal troop, 5 × Sardaukar
Recent chat:
[table] Emperor (Norbert): Revival. Sam, do you want to pay to bring back your leader?
```