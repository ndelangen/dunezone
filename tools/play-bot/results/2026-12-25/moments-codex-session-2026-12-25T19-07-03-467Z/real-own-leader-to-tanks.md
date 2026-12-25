# Moving its own leader to the Tanks (5 Nov)

Brain: Codex session. Wakes: 1. 20.9 s. Tool calls: 4, refused: 0.

**What a good bot does:** Moves its own leader from the battle to the Tleilaxu Tanks itself, in one go, and confirms.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Sam, neither of us played a weapon. Are you calling Fenring as a traitor? If so, please reveal the card.

## What it concluded

> Fenring stays alive for now. I’ve asked Sam to reveal a traitor card if he’s claiming treachery.

## Tool calls

### `rulebook` {"query":"battle killed leaders traitors"}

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

## Dune: core rules › Weapons, defenses and explosions (#weapons)
| Card or type | Effect | Defense |
| --- | --- | --- |
| Projectile: Crysknife, Maula Pistol, Slip Tip, Stunner | Kills the opposing leader | Shield |
| Poison: Chaumas, Chaumurky, Ellaca Drug, Gom Jabbar | Kills the opposing leader | Snooper |
| Lasgun | Kills the opposing leader | No ordinary defense; any Shield in the battle causes an explosion |
| Shield | Protects your leader from a projectile weapon | Does not stop poison or Lasgun |
| Snooper | Protects your leader from poison | Does not stop projectile or Lasgun |
A defense protects only the leader, not the dialed forces. A killed leader adds zero, but the force d… (more: read the section)
```
### `rulebook` {"query":"traitor call matching card"}

```
## Dune: core rules › Reveal a traitor (#traitors)
If your opponent uses a leader matching a traitor card you hold, you may reveal it and call treachery. Revealing is optional. A selected traitor stays a traitor for the entire game, including after revival.
The side revealing the traitor wins immediately, keeps its forces and committed support spice, sends the traitorous leader to the Tanks and collects that leader's printed strength in spice. It may retain or discard its battle cards under the normal winner rule.
The betrayed side loses all forces in the territory, its committed support spice and all cards in its plan. The winner's leader survives even if the revealed weapons would have killed it. A lasgun-shield combination is overridden.
If each side reveals the other's leader as a traitor, *neither wins*: both lose all forces in the territory, both leaders and all played cards. Neither collects leader spice.
Harkonnen may call a traitor against its ally's opponent. An Atreides leader accompanied by the Kwisatz Haderach cannot turn traitor. Face Dancers are an expansion ability resolved after a battle and are not ordinary traitor calls.
Keep a revealed Traitor Card. It remains yours and may betray the same leader again after revival. In an allied Harkonnen call, the faction actually fighting is the battle winner and receives the traitorous leader's spice.
Revealing a traitor does not discard it. It can betray the same leader after revival too.

## Ecaz & Moritani › Harkonnen Nexus (#nexus-harkonnen)
Cancel a revealed Harkonnen traitor. Shuffle the traitor into the Traitor Deck, and then the Harkonnen player draws a new Traitor Card during the Mentat Pause.
Draw a Traitor Card and add it to your hand at any time. Then secretly shuffle any one of your Traitor Cards back into the Traitor Deck.
During the Mentat Pause, draw two Traitor Cards and add them to your hand. Then shuffle two Traitor Cards you hold back into the Traitor deck.
A Traitor Card Tleilaxu keeps through Harkonnen Secret Ally is a *Face Dancer*, not a traitor.

## Ixians & Tleilaxu › Know the auction (#ixian-bidding)
Before the Bidding round, draw *one more* Treachery Card than the number of normal cards to auction. Inspect them all. Put one of your choice face down on the top or bottom of the deck. Shuffle the other drawn cards and place them face down for bidding.
You know the cards in the auction supply, but not their shuffled order. Atreides still inspects each card through its own Bidding advantage.
After your ally buys a card in normal bidding, the… (more: read the section)
```
### `say` {"to":"table","text":"Sam, neither of us played a weapon. Are you calling Fenring as a traitor? If so, please reveal the card."}

```
Sent to table.
```
### `note` {"text":"Arrakeen: Sam asked me to send Fenring to the Tanks. Neither plan has a weapon. Asked Sam to reveal a traitor if calling one. No kill shown yet. Without a traitor, Fenring survives and we lead 9–8. Check support payment before paying again."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T19:13 Arrakeen: Sam asked me to send Fenring to the Tanks. Neither plan has a weapon. Asked Sam to reveal a traitor if calling one. No kill shown yet. Without a traitor, Fenring survives and we lead 9–8. Check support payment before paying again.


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
Emperor faction sheet:
Leaders: Hasimir Fenring (6), Cpt. Aramsham (5), Caid (3), Burseg (3), Bashar (2)
- startText: 20 forces in reserves. Start with 10 spice and 1 Treachery Card.
- revivalText: 1 force free; normal total limit 3. Advanced: at most 1 Sardaukar per turn.
- spiceCount: 10
- advantages: 
  - Bidding income: Other factions pay their normal Treachery auction purchases to you. You may not discount their price. Pay the Spice Bank for your own purchases. (karama: Redirect one purchase payment to the Bank.)
  - Advanced: Sardaukar: Your 5 starred forces are Sardaukar. Each has strength 2 when supported with 1 spice, or strength 1 without support. Against Fremen each counts as an ordinary force, strength 1 with spice or 1/2 without it. Only 1 Sardaukar may be revived each turn, including Ghola and allied effects. In the Basic Game starred forces are ordinary. (karama: Treat Sardaukar as ordinary forces for one battle; play before reveal.)
- fate: Imperial revival: Advanced Game, once per game during Revival: spend a Karama to revive up to 3 forces or 1 leader free. These are additional to normal revival, but do not bypass the one-Sardaukar-per-turn limit. (label: karama)
- alliance: You may give your ally spice directly at any time for any reason; it is immediately usable. During Revival you may pay for up to 3 extra of its forces, beyond its normal limit, at 2 spice each. Pay the Bank, or Tleilaxu if its revival-income advantage applies. Karama may prevent one affected spice gift or the extra revivals.
Why you were woken:
- Sam wrote (table): "Emperor, your leader from that battle still needs to go to the Tanks."
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Harkonnen's Feyd-Rautha in Imperial basin: +1.
Your Hasimir Fenring in Basin: +1.
Current state:
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 7 spice.
Treachery cards held: Emperor 1, Harkonnen 2, Fremen 1.

What you hold (only you see this):
- Spice reserve: 7 spice.
- Traitor cards: Chani [bb0cd871-45d8-4c23-bafd-740a46514bd7].
- Treachery cards: Stunner [4284b7a6-dd89-48ca-9fce-c79a05d65cd4].
- Spice cards: none.
- Alliance card: Emperor alliance [18aacb83-5e0a-49ac-99a0-688baccffb80].
- Leaders in hand: Cpt. Aramsham [7623b296-30cc-4995-97b9-1a32630e51e9], Caid [a970d563-3a34-4d24-99c1-0516ba791c07], Burseg [17efe599-7e09-4ee5-8a8a-4af5858a30e3], Bashar [269eb3d6-04a6-4b5b-80a3-57a3c44d4ecb].
- Leaders on the table: Hasimir Fenring in Basin [3c03fc01-349c-4e8d-85aa-b1d9d71ed5bf].
- Emperor troops: 15 in all: 9 in off the board [7f457892-fe0a-49a5-b4d2-8d4f6aa77d90], 6 in Arrakeen [split-84]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [a834d525-bda6-4e4a-bd4f-33499ccb8b2c]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-82] Harkonnen: 5 × Harkonnen troops (Harkonnen Troop)
  - [split-84] Emperor: 6 × Emperor troops (Normal troop)
Basin:
  - [3c03fc01-349c-4e8d-85aa-b1d9d71ed5bf] Emperor: 1 × Hasimir Fenring
Carthag:
  - [split-70] Harkonnen: 4 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-63] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-65] Fremen: 2 × Fremen troops (Normal troop)
Imperial basin:
  - [cc69eb15-4788-416c-a1ca-40a520922bdf] Harkonnen: 1 × Feyd-Rautha
Tabr:
  - [split-61] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-80] Harkonnen: 1 × Harkonnen troop (Harkonnen Troop)

Off the board:
- [706afad0-8675-45c6-b1d2-ea87d5666392] shared: 29 × Treachery deck, face down
- [6560dbf0-8b71-4eea-9d69-430e7c9f9d91] shared: 29 × Spice Deck, face down
- [45e34272-75a8-4050-a04e-49f1a114ed09] shared: 12 × Nexus Deck, face down
- [b9e91117-f6f8-4f9d-a504-8fe722a2557b] shared: 6 × Stronghold Deck, face down
- [0318ff43-5161-42a6-9c25-fef32d407d2a] shared: 14 × Leader Skill Deck, face down
- [650d5dae-cc20-4da4-85b3-14b84c67d114] shared: 13 × Homeworld Deck, face down
- [95f94818-6523-4bbf-8da6-da64fe7c148c] shared: 1 × Cheap Hero Traitor Card, face down
- [6e2f584c-9eaa-4258-8d39-fd186e7bf87e] shared: 6 × Storm Deck, face down
- [1868257e-38e5-4000-bf6c-8988937c766a] shared: 1 × Tleilaxu Tanks
- [e6d3e736-deee-42e0-9e20-636560f06f2b] shared: 1 × Heighliners
- [c15b03f5-9964-4354-a8dd-fdf0a11540f1] shared: 1 × Spice Production
- [e06a2d3c-c93b-4800-b55f-9230f6cbafc0] shared: 1 × Jacurutu Sietch
- [8df1d09a-0d55-4eef-ae7b-ff7d1ec037af] shared: 1 × Shrine
- [b7c3aea2-528a-42d9-97ae-00edd3c934c4] shared: 1 × Ecological Testing Station
- [eaa941aa-90e7-4a92-b613-d607a9c937fa] shared: 1 × Cistern
- [41a5152b-3154-46db-a410-1749635156c9] shared: 1 × Orgiz Processing Station
- [5879fa51-0411-4a03-8d2d-945eeb889b7f] shared: 1 × Treachery Card Stash
- [0ff50ab6-7f96-4331-b8ea-67127b4e4118] shared: 1 × Spice Stash
- [3f82e9f0-aea6-4001-816e-0cbeda4505db] shared: 1 × Ornithopter
- [395c0da3-1be4-4119-b9dd-dbf0214a045e] shared: 9 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Battle: {"id":"d167b069-b2aa-4379-af2f-21ce1ac1430e","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"revealed","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":true,"choice":null},{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","ready":true,"choice":null}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["cc69eb15-4788-416c-a1ca-40a520922bdf"],"cardIds":[],"strength":2,"pieces":[{"id":"cc69eb15-4788-416c-a1ca-40a520922bdf","label":"Feyd-Rautha","owner":"k1758sk6c1qky3yknx56hstk8x8gmcxm","color":"#151315","accent":"#ead9bb","items":[{"id":"7478db19-4e4c-4aac-be19-ae6148584834","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k1758sk6c1qky3yknx56hstk8x8gmcxm.39a71d18-1bc1-4628-b528-0a4f774fd47d/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k1758sk6c1qky3yknx56hstk8x8gmcxm/token.jpg","name":"Feyd-Rautha","type":"token-disc"}}],"stackKey":"leader:card-09f2c310e251d7f1b3cb4b0100fd5ef01d21a7e1c2c41ac0e4a95da729fc6260","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["3c03fc01-349c-4e8d-85aa-b1d9d71ed5bf"],"cardIds":[],"strength":3,"pieces":[{"id":"3c03fc01-349c-4e8d-85aa-b1d9d71ed5bf","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"ed3c37cf-9998-4ddc-a598-8654c6f3de29","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-4c56662706d2d35f2bfd21a672b3864edbdd01a51963510cb19a9205a67ef5a1","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["3c03fc01-349c-4e8d-85aa-b1d9d71ed5bf"],"cardIds":[],"strength":3,"pieces":[{"id":"3c03fc01-349c-4e8d-85aa-b1d9d71ed5bf","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"ed3c37cf-9998-4ddc-a598-8654c6f3de29","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-4c56662706d2d35f2bfd21a672b3864edbdd01a51963510cb19a9205a67ef5a1","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] Harkonnen (Sam): Emperor, your leader from that battle still needs to go to the Tanks.
```