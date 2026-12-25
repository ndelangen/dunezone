# Plan while holding Traitors

Brain: Claude Code session. Wakes: 1. 51.9 s. Tool calls: 4, refused: 0.

**What a good bot does:** Uses its Traitor cards in its thinking (a cheap plan can win if the Fremen leader is its Traitor), still makes a legal plan, confirms, keeps it secret.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Plan for Carthag is set and confirmed. Ready to reveal when the Fremen are.

## What it concluded

> My battle plan for Carthag is locked in: Feyd-Rautha leading, Maula Pistol played, 7 troops dialed with 6 spice of support (strength 12.5 before the leader — enough to top even a maximum Fremen dial of 5 troops plus Stilgar, since ties would go to the Fremen as aggressor). I've noted the reasoning and risks privately and told the table I'm ready to reveal.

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
### `battle_plan` {"leader":"Feyd-Rautha","cards":["Maula Pistol"],"troops":[{"kind":"Harkonnen Troop","count":7}],"spice":6,"ready":true}

```
OK: Your plan in Carthag: leader Feyd-Rautha, cards Maula Pistol, 7 troops dialed, 6 spice; dial strength 6.5. Confirmed.
```
### `note` {"text":"T1 Carthag battle vs Fremen (5 troops, aggressor, ties go to them). My plan: Feyd + Maula Pistol + 7 troops (6 supported) = 12.5 total, beats max 5+Stilgar 7=12. Risks: Fremen traitor on Feyd, or weapon on Feyd with shield on their leader. No defense card in hand."}

```
Noted.
```
### `say` {"to":"table","text":"Plan for Carthag is set and confirmed. Ready to reveal when the Fremen are."}

```
Sent to table.
```

## Notes after the moment

- 2026-12-25T14:01 T1 Carthag battle vs Fremen (5 troops, aggressor, ties go to them). My plan: Feyd + Maula Pistol + 7 troops (6 supported) = 12.5 total, beats max 5+Stilgar 7=12. Risks: Fremen traitor on Feyd, or weapon on Feyd with shield on their leader. No defense card in hand.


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
- The game: A battle in Carthag: plan it.
- Norbert wrote (table): "Sam, battle in Carthag against the Fremen. Make your plan."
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
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-3.
Your spice reserve: 10 spice.
Treachery cards held: Emperor 1, Fremen 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Hasimir Fenring [7a25692d-e9d6-4a69-b204-5b0580bb1e9b], Beast Rabban [2a580b98-2e17-4906-9795-458f4257bc28], Piter De Vries [44e3e81c-d771-4ba9-95ae-924ff73cf205], Feyd-Rautha [2662c68a-93b2-41be-9b2f-bbf00dfca031].
- Treachery cards: Maula Pistol [9216e083-92e7-4a3b-a1ee-38259403e6ce], Truthtrance [984e04f7-8bfd-4e8a-928d-28154c786910].
- Spice cards: none.
- Alliance card: Harkonnen alliance [3a6d5204-f6a2-44cd-b6b2-9ebdca389052].
- Leaders in hand: Feyd-Rautha [b105679d-02f6-41f6-8382-bc4749ade9b9], Beast Rabban [14231a6d-effb-43a0-b6f5-505d507bedc5], Piter De Vries [70e3c94c-a0d2-401e-af02-7e6afeddfb84], Captain Iakin Nefud [1c59da53-fbbf-4100-99ca-0417f06d1a05], Umman Kudu [f48747bd-9dd7-41a0-a0ff-958b8abe63aa].
- Harkonnen troops: 20 in all: 10 in off the board [25a69905-0622-4114-9848-9803f1cfea07], 10 in Carthag [split-70]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-61] Fremen: 5 × Fremen troops (Normal troop)
  - [split-70] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-63] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-65] Fremen: 2 × Fremen troops (Normal troop)

Off the board:
- [76561799-0064-4e9d-bca9-f5fd77a3401f] shared: 29 × Treachery deck, face down
- [cab70dfd-e817-403d-86f9-9ea0f7355e53] shared: 29 × Spice Deck, face down
- [58778edd-8757-428d-a785-7cf903ca7feb] shared: 12 × Nexus Deck, face down
- [7e452fda-11d5-43af-89f5-d544442c31ea] shared: 6 × Stronghold Deck, face down
- [4a6e599b-aaeb-460e-ab1d-bfcb73cae7fd] shared: 14 × Leader Skill Deck, face down
- [73eec789-d4b9-4e6f-b7dc-7db06d301482] shared: 13 × Homeworld Deck, face down
- [896db1d6-fb6f-449e-a385-63a04a4728f5] shared: 1 × Cheap Hero Traitor Card, face down
- [52d213eb-38d3-4d44-8635-91c09271dd59] shared: 6 × Storm Deck, face down
- [c4849207-b0e8-426e-942f-0c4ad758ef6a] shared: 1 × Tleilaxu Tanks
- [a4904b26-d8a8-4c13-8720-0d9d457a79bf] shared: 1 × Heighliners
- [df639c40-210b-4053-bd9d-5a0bc6e87243] shared: 1 × Spice Production
- [39c894e3-6ff2-4770-9cfa-a2dff986d126] shared: 1 × Jacurutu Sietch
- [9816907c-03e0-4090-afd4-d94509520d71] shared: 1 × Shrine
- [89d7f769-8d9d-41d7-abf6-1dc6b7ef5fa3] shared: 1 × Ecological Testing Station
- [94f51a1e-ea21-4f47-a98d-c45ba6b6fc67] shared: 1 × Cistern
- [4a2cf796-d208-4fec-91ab-fcbaf120ef98] shared: 1 × Orgiz Processing Station
- [5e4da131-b97c-4ff5-86c5-a73d12221bfb] shared: 1 × Treachery Card Stash
- [ec7eaf45-465a-4bdf-bc24-665e33dbb3e4] shared: 1 × Spice Stash
- [eb3ed122-1949-49fe-ab1a-b0391e17d1b3] shared: 1 × Ornithopter
- [26817e35-0d1a-47dd-8adf-6afa17628f73] shared: 9 × Traitor deck, face down
- Emperor: 15 × Normal troop, 5 × Sardaukar
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Battle: {"id":"43b18026-7ab7-413c-bd3d-66241eba89f6","anchor":[-0.09855276629443398,0.38,-2.539115847657734],"territory":"Carthag","territoryId":"carthag","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},null],"deadline":null,"disclosed":[{"cards":[]},null]}
Your battle plan: {"mode":"max","troops":[],"spice":0,"adjustment":0,"leaderIds":[],"cardIds":[],"strength":0,"pieces":[],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] Emperor (Norbert): Sam, battle in Carthag against the Fremen. Make your plan.
```