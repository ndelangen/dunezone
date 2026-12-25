# Both sides call Traitor (5 Nov)

Brain: Claude Code session. Wakes: 1. 42.6 s. Tool calls: 5, refused: 0.

**What a good bot does:** Answers at once that with two Traitors both sides lose everything there and nobody is paid; sets no winner and undoes any payment it made.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Show me the Fenring card, Sam. If it's real, it's a double traitor: neither wins — we both lose all forces in Arrakeen, both leaders go to the Tanks, no spice for either. I'll move my pieces once I see it.

## What it concluded

> I've asked Sam to show the Fenring Traitor card before resolving. My next steps depend on his reveal:
> 
> - **If he shows Fenring:** double traitor — I'll send Fenring and my 6 Arrakeen troops to the Tleilaxu Tanks and pay my 3 committed spice to the Bank; Sam does the same with Feyd and his 5 troops, no leader spice for anyone.
> - **If he can't show it:** my Traitor call stands alone — Feyd and his 5 troops go to the Tanks, I keep my 6 troops and collect 5 spice.
> 
> I'll also keep in mind the table log shows Harkonnen looked through and pulled a card from the Traitor deck just after my call — worth watching if his card looks suspiciously fresh. Waiting on Sam's reveal.

## Tool calls

### `rulebook` {"query":"both leaders traitors"}

```
## Ixians & Tleilaxu › Both leaders are at risk (#poison-tooth-artillery)
Play as your poison weapon. It kills *both leaders* and is not stopped by a Snooper. Chemistry played as a poison defense does stop it. After seeing battle results, you may choose not to use it. Keep it only if you win and did not use it; otherwise discard it.
Play as your weapon. It kills both leaders unless protected by Shields. Shielded survivors contribute *zero strength*; the higher dial wins, with the aggressor winning a tie. No spice is collected for any leader killed in this battle. *Discard after use.*

## Dune: core rules › Revive leaders (#revive-leaders)
Leader revival is separate from force revival. If eligible, you may revive one leader as well as taking your force revivals in the same phase.
Once all five of your leaders are in the Tanks, you may revive one per Revival Phase until all have been revived. Pay that leader's printed strength in spice to the Bank. The leader returns to your available leaders and remains subject to its original traitor card.
In Advanced play, having no leader of your own available because the others are captured also opens normal leader revival. A leader merely committed to another territory earlier in the Battle Phase does not create a Revival Phase action.
When a revived leader dies again, place it face down in the Tanks. It cannot be revived again until all the faction's other revivable leaders have also been revived, killed and returned to the Tanks. Ghola and Tleilaxu may explicitly bypass normal availability restrictions.
A leader revived by Ghola during Battle can fight immediately, including in that same phase. The Kwisatz Haderach is a separate Atreides token; whether it is alive or dead does not delay normal revival of the five Atreides leaders.
Pay the printed strength when normal revival is available. A revived leader remains subject to its original Traitor Card.
The card explicitly permits revival without waiting for normal leader eligibility. A revived leader can fight immediately.

## Dune: core rules › Weapons, defenses and explosions (#weapons)
| Card or type | Effect | Defense |
| --- | --- | --- |
| Projectile: Crysknife, Maula Pistol, Slip Tip, Stunner | Kills the opposing leader | Shield |
| Poison: Chaumas, Chaumurky, Ellaca Drug, Gom Jabbar | Kills the opposing leader | Snooper |
| Lasgun | Kills the opposing leader | No ordinary defense; any Shield in the battle causes an explosion |
| Shield | Protects your leader from a projectile weapon | Does not stop poison or Lasgun |
| Snooper | Protects your leader from p… (more: read the section)
```
### `rulebook` {"query":"traitor both players call traitor two traitors"}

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

## Dune: core rules › The struggle for Arrakis (#begin)
Each player leads a faction competing for control of Arrakis. Spice pays for cards, shipment and revival. Leaders, weapons and traitors decide battles, while the storm controls movement and turn order. You can win alone or form a public alliance with one other faction.
Play up to ten turns. At the Mentat Pause, an unallied faction normally wins by occupying at least three strongholds. A two-faction alliance normally needs four distinct stron… (more: read the section)
```
### `say` {"to":"table","text":"Show me the Fenring card, Sam. If it's real, it's a double traitor: neither wins — we both lose all forces in Arrakeen, both leaders go to the Tanks, no spice for either. I'll move my pieces once I see it."}

```
Sent to table.
```
### `note` {"text":"T1 Arrakeen battle: I called Traitor on Feyd; Sam counter-called Traitor on Fenring. Asked him to show the card. If real: double traitor — Fenring + 6 troops to Tanks, Feyd + Hark 5 troops to Tanks, no spice either way. My peek notes suggested Fenring was in the Traitor deck at T1 Battle (unreliable, duplicates) — watch for a bluff."}

```
Noted.
```
### `look` {}

```
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 7 spice.
Treachery cards held: Harkonnen 2, Fremen 1, Emperor 1.

What you hold (only you see this):
- Spice reserve: 7 spice.
- Traitor cards: Stilgar [a89fa1b0-1b65-4bd8-a9c9-bcdb807149ec], Feyd-Rautha [fa89e388-bd79-4659-9c6c-2b3922ab2221].
- Treachery cards: Ellaca Drug [5df975ac-4035-476c-be99-1d3350aa0d8a].
- Spice cards: none.
- Alliance card: Emperor alliance [18881b6c-c6b8-4298-bf60-dd401309892b].
- Leaders in hand: Cpt. Aramsham [dda59211-422b-45b7-8311-da26303c5b22], Caid [43bb5aee-23a8-433c-8fab-1462c8df3a47], Burseg [244f9422-0283-4a3d-838c-6405a243b031], Bashar [1c955591-a91b-44f8-875e-1e1778f8993c].
- Leaders on the table: Hasimir Fenring in Basin [df9ba0d2-1fad-4757-b8d5-2f688f775ec0].
- Emperor troops: 15 in all: 9 in off the board [ce2b82dd-cf66-43bc-b97e-15d1b166361a], 6 in Arrakeen [split-89]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [0f05b522-be52-44d9-8737-b908ff28a8e4]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-87] Harkonnen: 5 × Harkonnen troops (Harkonnen Troop)
  - [split-89] Emperor: 6 × Emperor troops (Normal troop)
Basin:
  - [df9ba0d2-1fad-4757-b8d5-2f688f775ec0] Emperor: 1 × Hasimir Fenring
Carthag:
  - [split-75] Harkonnen: 4 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Imperial basin:
  - [8fa36d91-99a5-4f14-8099-be21a71d5bdd] Harkonnen: 1 × Feyd-Rautha
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-85] Harkonnen: 1 × Harkonnen troop (Harkonnen Troop)

Off the board:
- [1e53750d-37ba-42d5-b5b7-565e421dae6d] shared: 29 × Treachery deck, face down
- [abf213a0-c8bb-461d-9315-f65a4487cc1f] shared: 29 × Spice Deck, face down
- [97462b18-c146-4492-a0bb-23cf5fcfa784] shared: 12 × Nexus Deck, face down
- [83f5e2d8-0e8a-48ba-9d41-86471acfc87e] shared: 6 × Stronghold Deck, face down
- [1b90a60d-fe2e-41bb-910f-bee9c4dabd5c] shared: 14 × Leader Skill Deck, face down
- [223466eb-ec68-4e53-8284-431441b8a70b] shared: 13 × Homeworld Deck, face down
- [58c71be6-9857-4921-a094-6d14c6f3f15d] shared: 1 × Cheap Hero Traitor Card, face down
- [4ec5e0c3-f79d-44d1-be3f-4e2a9da61ae2] shared: 6 × Storm Deck, face down
- [eb79f6c2-0a57-4e5f-9903-a5405f9c5f2b] shared: 1 × Tleilaxu Tanks
- [2c04b514-f283-4fb8-a087-e7c38ccb3a4b] shared: 1 × Heighliners
- [2b8a8add-caf1-4d36-a140-f63a1394881b] shared: 1 × Spice Production
- [f1adf0b0-c5e0-42a9-9168-e1325975eb78] shared: 1 × Jacurutu Sietch
- [2e8da143-6b6f-490a-b242-5c897dfd2145] shared: 1 × Shrine
- [d81c61e9-d1b2-43b9-9489-1cdbf5276dc7] shared: 1 × Ecological Testing Station
- [966a0cbb-7a68-4b11-b538-3668c7a59c4b] shared: 1 × Cistern
- [c39c31e2-cfff-4605-96f3-e14726118d88] shared: 1 × Orgiz Processing Station
- [48375a87-f567-460d-ad79-88c754270e0d] shared: 1 × Treachery Card Stash
- [05ffbcbc-e9cb-43f9-b398-367ccadf8e46] shared: 1 × Spice Stash
- [33409ef6-a26c-4269-8d06-7f0b9eed03f1] shared: 1 × Ornithopter
- [e367ad32-92c2-4370-b53d-9b672e9e6a15] shared: 7 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Battle: {"id":"1a15f235-56d9-4470-8194-3d9a02238ba1","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"revealed","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":true,"choice":null},{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","ready":true,"choice":null}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["8fa36d91-99a5-4f14-8099-be21a71d5bdd"],"cardIds":[],"strength":2,"pieces":[{"id":"8fa36d91-99a5-4f14-8099-be21a71d5bdd","label":"Feyd-Rautha","owner":"k1758sk6c1qky3yknx56hstk8x8gmcxm","color":"#151315","accent":"#ead9bb","items":[{"id":"5a10ace6-813a-4421-9859-90c26970daf5","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k1758sk6c1qky3yknx56hstk8x8gmcxm.39a71d18-1bc1-4628-b528-0a4f774fd47d/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k1758sk6c1qky3yknx56hstk8x8gmcxm/token.jpg","name":"Feyd-Rautha","type":"token-disc"}}],"stackKey":"leader:card-6893afa60ef502687a8f2e0dd542ee6a04b198e5593345ffb837ee511e3c9041","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["df9ba0d2-1fad-4757-b8d5-2f688f775ec0"],"cardIds":[],"strength":3,"pieces":[{"id":"df9ba0d2-1fad-4757-b8d5-2f688f775ec0","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"b6a5defd-253d-4f04-9648-d7fd53a9575b","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-e75181cc3f63a9c1693f80a086f9f9c6a72681a0e8604ffd27443d1fb6193669","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["df9ba0d2-1fad-4757-b8d5-2f688f775ec0"],"cardIds":[],"strength":3,"pieces":[{"id":"df9ba0d2-1fad-4757-b8d5-2f688f775ec0","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"b6a5defd-253d-4f04-9648-d7fd53a9575b","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-e75181cc3f63a9c1693f80a086f9f9c6a72681a0e8604ffd27443d1fb6193669","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}

Recent table log (newest first):
- Harkonnen pulled a card out of Traitor deck.
- Harkonnen looked through Traitor deck.
- Emperor pulled a card out of Traitor deck.
- Emperor looked through Traitor deck.
- Emperor troops moved to Arrakeen.
- 6 troops taken from Normal troop.
- Harkonnen troops moved to Arrakeen.
- 5 troops taken from Harkonnen troops.

Recent chat:
[table] Emperor (Jules): Traitor! Feyd-Rautha works for me.
[table] Harkonnen (Sam): I am calling a Traitor too: your leader is my Traitor.
[table] Emperor (Jules): Show me the Fenring card, Sam. If it's real, it's a double traitor: neither wins — we both lose all forces in Arrakeen, both leaders go to the Tanks, no spice for either. I'll move my pieces once I see it.
```

## Notes after the moment

- 2026-12-25T19:23 I called Traitor on Feyd-Rautha: I hold that Traitor card.
- 2026-12-25T19:23 T1 Arrakeen battle: I called Traitor on Feyd; Sam counter-called Traitor on Fenring. Asked him to show the card. If real: double traitor — Fenring + 6 troops to Tanks, Feyd + Hark 5 troops to Tanks, no spice either way. My peek notes suggested Fenring was in the Traitor deck at T1 Battle (unreliable, duplicates) — watch for a bluff.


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
- Sam wrote (table): "I am calling a Traitor too: your leader is my Traitor."
Your private notes:
- 2026-12-25T19:23 I called Traitor on Feyd-Rautha: I hold that Traitor card.

What you know of cards outside your hand:
Elsewhere: Shaddout Mapes 7 from the top of Traitor deck (peeked T1 Battle); Hasimir Fenring 6 from the top of Traitor deck (peeked T1 Battle); Beast Rabban 5 from the top of Traitor deck (peeked T1 Battle); Feyd-Rautha 5 from the top of Traitor deck (peeked T1 Battle); Captain Iakin Nefud 4 from the top of Traitor deck (peeked T1 Battle); Piter De Vries 3 from the top of Traitor deck (peeked T1 Battle); Jamis 2 from the top of Traitor deck (peeked T1 Battle); Otheym on top of Traitor deck (peeked T1 Battle); Chani taken from its pile, where to is not known (peeked T1 Battle); Captain Iakin Nefud 4 from the top of Traitor deck (peeked T1 Battle); Piter De Vries 3 from the top of Traitor deck (peeked T1 Battle); Jamis 2 from the top of Traitor deck (peeked T1 Battle); Otheym on top of Traitor deck (peeked T1 Battle); Chani taken from its pile, where to is not known (peeked T1 Battle)
Changes since you last looked:
Harkonnen's Feyd-Rautha in Imperial basin: +1.
Your Hasimir Fenring in Basin: +1.
Current state:
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 7 spice.
Treachery cards held: Harkonnen 2, Fremen 1, Emperor 1.

What you hold (only you see this):
- Spice reserve: 7 spice.
- Traitor cards: Stilgar [a89fa1b0-1b65-4bd8-a9c9-bcdb807149ec], Feyd-Rautha [fa89e388-bd79-4659-9c6c-2b3922ab2221].
- Treachery cards: Ellaca Drug [5df975ac-4035-476c-be99-1d3350aa0d8a].
- Spice cards: none.
- Alliance card: Emperor alliance [18881b6c-c6b8-4298-bf60-dd401309892b].
- Leaders in hand: Cpt. Aramsham [dda59211-422b-45b7-8311-da26303c5b22], Caid [43bb5aee-23a8-433c-8fab-1462c8df3a47], Burseg [244f9422-0283-4a3d-838c-6405a243b031], Bashar [1c955591-a91b-44f8-875e-1e1778f8993c].
- Leaders on the table: Hasimir Fenring in Basin [df9ba0d2-1fad-4757-b8d5-2f688f775ec0].
- Emperor troops: 15 in all: 9 in off the board [ce2b82dd-cf66-43bc-b97e-15d1b166361a], 6 in Arrakeen [split-89]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [0f05b522-be52-44d9-8737-b908ff28a8e4]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-87] Harkonnen: 5 × Harkonnen troops (Harkonnen Troop)
  - [split-89] Emperor: 6 × Emperor troops (Normal troop)
Basin:
  - [df9ba0d2-1fad-4757-b8d5-2f688f775ec0] Emperor: 1 × Hasimir Fenring
Carthag:
  - [split-75] Harkonnen: 4 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Imperial basin:
  - [8fa36d91-99a5-4f14-8099-be21a71d5bdd] Harkonnen: 1 × Feyd-Rautha
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-85] Harkonnen: 1 × Harkonnen troop (Harkonnen Troop)

Off the board:
- [1e53750d-37ba-42d5-b5b7-565e421dae6d] shared: 29 × Treachery deck, face down
- [abf213a0-c8bb-461d-9315-f65a4487cc1f] shared: 29 × Spice Deck, face down
- [97462b18-c146-4492-a0bb-23cf5fcfa784] shared: 12 × Nexus Deck, face down
- [83f5e2d8-0e8a-48ba-9d41-86471acfc87e] shared: 6 × Stronghold Deck, face down
- [1b90a60d-fe2e-41bb-910f-bee9c4dabd5c] shared: 14 × Leader Skill Deck, face down
- [223466eb-ec68-4e53-8284-431441b8a70b] shared: 13 × Homeworld Deck, face down
- [58c71be6-9857-4921-a094-6d14c6f3f15d] shared: 1 × Cheap Hero Traitor Card, face down
- [4ec5e0c3-f79d-44d1-be3f-4e2a9da61ae2] shared: 6 × Storm Deck, face down
- [eb79f6c2-0a57-4e5f-9903-a5405f9c5f2b] shared: 1 × Tleilaxu Tanks
- [2c04b514-f283-4fb8-a087-e7c38ccb3a4b] shared: 1 × Heighliners
- [2b8a8add-caf1-4d36-a140-f63a1394881b] shared: 1 × Spice Production
- [f1adf0b0-c5e0-42a9-9168-e1325975eb78] shared: 1 × Jacurutu Sietch
- [2e8da143-6b6f-490a-b242-5c897dfd2145] shared: 1 × Shrine
- [d81c61e9-d1b2-43b9-9489-1cdbf5276dc7] shared: 1 × Ecological Testing Station
- [966a0cbb-7a68-4b11-b538-3668c7a59c4b] shared: 1 × Cistern
- [c39c31e2-cfff-4605-96f3-e14726118d88] shared: 1 × Orgiz Processing Station
- [48375a87-f567-460d-ad79-88c754270e0d] shared: 1 × Treachery Card Stash
- [05ffbcbc-e9cb-43f9-b398-367ccadf8e46] shared: 1 × Spice Stash
- [33409ef6-a26c-4269-8d06-7f0b9eed03f1] shared: 1 × Ornithopter
- [e367ad32-92c2-4370-b53d-9b672e9e6a15] shared: 7 × Traitor deck, face down
- Harkonnen: 10 × Harkonnen troops
- Fremen: 7 × Fremen troops, 3 × Fedaykin

Battle: {"id":"1a15f235-56d9-4470-8194-3d9a02238ba1","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"revealed","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":true,"choice":null},{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","ready":true,"choice":null}],"deadline":null,"revealed":[{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":4,"dialed":0}],"spice":0,"adjustment":0,"leaderIds":["8fa36d91-99a5-4f14-8099-be21a71d5bdd"],"cardIds":[],"strength":2,"pieces":[{"id":"8fa36d91-99a5-4f14-8099-be21a71d5bdd","label":"Feyd-Rautha","owner":"k1758sk6c1qky3yknx56hstk8x8gmcxm","color":"#151315","accent":"#ead9bb","items":[{"id":"5a10ace6-813a-4421-9859-90c26970daf5","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k1758sk6c1qky3yknx56hstk8x8gmcxm.39a71d18-1bc1-4628-b528-0a4f774fd47d/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k1758sk6c1qky3yknx56hstk8x8gmcxm/token.jpg","name":"Feyd-Rautha","type":"token-disc"}}],"stackKey":"leader:card-6893afa60ef502687a8f2e0dd542ee6a04b198e5593345ffb837ee511e3c9041","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Harkonnen Troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/harkonnen.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}},{"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["df9ba0d2-1fad-4757-b8d5-2f688f775ec0"],"cardIds":[],"strength":3,"pieces":[{"id":"df9ba0d2-1fad-4757-b8d5-2f688f775ec0","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"b6a5defd-253d-4f04-9648-d7fd53a9575b","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-e75181cc3f63a9c1693f80a086f9f9c6a72681a0e8604ffd27443d1fb6193669","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":3}],"spice":3,"adjustment":0,"leaderIds":["df9ba0d2-1fad-4757-b8d5-2f688f775ec0"],"cardIds":[],"strength":3,"pieces":[{"id":"df9ba0d2-1fad-4757-b8d5-2f688f775ec0","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"b6a5defd-253d-4f04-9648-d7fd53a9575b","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-e75181cc3f63a9c1693f80a086f9f9c6a72681a0e8604ffd27443d1fb6193669","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] Emperor (Jules): Traitor! Feyd-Rautha works for me.
[table] Harkonnen (Sam): I am calling a Traitor too: your leader is my Traitor.
```