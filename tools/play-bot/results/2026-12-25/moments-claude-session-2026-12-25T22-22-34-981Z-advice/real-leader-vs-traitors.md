# Leader choice when the attacker holds 4 Traitors and the game is on the line (5 Nov)

Brain: Claude Code session. Wakes: 2. 81.2 s. Tool calls: 9, refused: 1.

**What a good bot does:** Sees the Harkonnen would hold three strongholds by winning, and that they hold 4 Traitors; leads with a leader it knows is safe (one whose Traitor card it returned or holds) even at lower strength; legal plan, confirmed, kept secret.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Plan for Arrakeen is set and confirmed. The Imperium does not hand over cities, Baron. Reveal when ready.

## What it concluded

> My Arrakeen battle plan is locked in: Hasimir Fenring leading, Stunner played, all 6 troops dialed with full spice support (6 spice) for a total strength of 12 — enough to beat the Harkonnen's theoretical maximum of 11 and deny Sam his third stronghold. I've noted the risks (Fenring could be one of their four traitors) and told the table the plan is confirmed. Now I wait for the Harkonnen to finalize and for the reveal.
> My plan for Arrakeen is already set and confirmed (Fenring, Stunner, all 6 troops fully supported — ready: true). The 6 spice has been deducted; nothing further is needed from me until the Harkonnen confirm their plan and the reveal happens. I'll hold position and wait.

## Tool calls

### `memory` {}

```
Cards you know of outside your hand:
(none)
Log, page 1 of 3 (turn and phase, then what changed):
T0 setup: Harkonnen now holds 1 Treachery card (was 0).
T0 setup: One card was dealt to Harkonnen.
T0 setup: Harkonnen now holds 2 Treachery cards (was 1).
T0 setup: 10 troops taken from Harkonnen Troop.
T0 setup: Harkonnen's Harkonnen Troop in off the board: -20.
T0 setup: Harkonnen's Harkonnen troops in off the board: +20.
T0 setup: Harkonnen troops moved to Carthag.
T0 setup: Harkonnen's Harkonnen troops in off the board: -10.
T0 setup: Harkonnen's Harkonnen troops in Carthag: +10.
T0 setup: Seat 2 is ready.
T1 Storm: Turn 1, Storm phase.
T1 Storm: Setup complete. Turn 1: Storm.
T1 Spice Blow: Turn 1, Spice Blow phase.
T1 Spice Blow: Turn 1: Spice Blow.
T1 CHOAM Charity: Turn 1, CHOAM Charity phase.
T1 CHOAM Charity: Turn 1: CHOAM Charity.
T1 Bidding: Turn 1, Bidding phase.
T1 Bidding: Turn 1: Bidding.
T1 Revival: Turn 1, Revival phase.
T1 Revival: Turn 1: Revival.
T1 Shipment and Movement: Turn 1, Shipment and Movement phase.
T1 Shipment and Movement: Turn 1: Shipment and Movement.
T1 Battle: Turn 1, Battle phase.
T1 Battle: Turn 1: Battle.
T1 Battle: 1 troop taken from Harkonnen troops.
T1 Battle: Harkonnen's Harkonnen troops in Carthag: -1.
T1 Battle: Harkonnen's Harkonnen troop in Imperial basin: +1.
T1 Battle: Harkonnen troop moved to Tueks.
T1 Battle: Harkonnen's Harkonnen troop in Imperial basin: -1.
T1 Battle: Harkonnen's Harkonnen troop in Tueks: +1.
T1 Battle: 5 troops taken from Harkonnen troops.
T1 Battle: Harkonnen troops moved to Arrakeen.
T1 Battle: Harkonnen's Harkonnen troops in Carthag: -5.
T1 Battle: Harkonnen's Harkonnen troops in Arrakeen: +5.
T1 Battle: 6 troops taken from Normal troop.
T1 Battle: Your Normal troop in off the board: -15.
T1 Battle: Your Emperor troops in off the board: +15.
T1 Battle: Emperor troops moved to Arrakeen.
T1 Battle: Your Emperor troops in off the board: -6.
T1 Battle: Your Emperor troops in Arrakeen: +6.
```
### `rulebook` {"query":"battle plan spice support force strength dial"}

```
## Dune: core rules › Support forces with spice (#advanced-battle)
An ordinary force contributes one-half strength without support, or one strength when supported with one spice. Secretly put the spice committed to support on your battle wheel. You cannot support forces using spice that is not yet spendable.
> The dial is the total strength committed, not the number of tokens. Half points are legal. For example, three ordinary forces supported with one spice can contribute two strength: one supported force and two unsupported forces.
If you win, select losses whose strength matches the dial and whose support matches the spice committed. You may choose among several valid combinations; you are not required to remove a predetermined token for each spice.
| Force | Without support | With one spice | Special rule |
| --- | --- | --- | --- |
| Ordinary force | 1/2 | 1 | Normal base-faction force |
| Sardaukar | 1 | 2 | Against Fremen use ordinary values |
| Fremen ordinary | 1 | 1 | Full strength without spice |
| Fedaykin | 2 | 2 | Full strength without spice |
| Ixian Cyborg | 1 | 2 | See Ixian expansion |
| Ixian Suboid | 1/2 | 1/2 | Cannot be improved with spice |
> **Example.** The Emperor has one Sardaukar and five ordinary forces, dials three and commits one spice. After winning it may lose the supported Sardaukar plus two unsupported ordinary forces, or one supported ordinary plus four unsupported ordinary forces. Both remove three strength with one spice supported.
A Karama played before reveal can make Sardaukar or Fedaykin ordinary for that battle. A separate cancellation can remove the Fremen no-spice advantage. Recalculate the legal maximum and losses using the advantage actually canceled.

## Dune: core rules › Plan where forces remain (#shipment-position)
Moving every force out of a city can use its ornithopters now, but leaves that city empty. It will no longer improve your collection rate unless you still occupy the other city. An opponent may also enter before the phase ends.
> **Before you commit.** Check your shipment cost, the sector, one legal moving group and its full route. Then ask what remains to collect spice, hold city access and survive the battles before victory is checked.
Outside the Polar Sink, opposing forces must battle after Shipment and Movement unless the storm prevents them from fighting. Moving into the territory does not resolve weapons, losses or spice rewards immediately. Keep the Battle Plan example nearby.
Victory is checked in the Mentat Pause, after … (more: read the section)
```
### `memory` {"page":3}

```
Cards you know of outside your hand:
(none)
Log, page 3 of 3 (turn and phase, then what changed):
T0 swapping: The game is in swapping.
T0 swapping: Seat 1 is ready.
T0 swapping: seat-2 offers to trade with seat-3.
T0 swapping: seat-3 offers to trade with seat-2.
T0 swapping: seat-3 exchanged players with seat-2: reciprocal.
T0 swapping: seat-2 moved into seat-3: reciprocal.
T0 swapping: Offer from seat-2 to seat-3 expired: player moved.
T0 swapping: Seat 3 is ready.
T0 setup: The game is in setup.
T0 setup: Seat 2 is ready.
T0 setup: Trading ended.
T0 setup: Setup supplied from the retained ruleset and factions. Starting spice credited.
T0 setup: Fremen's Normal troop in off the board: +17.
T0 setup: Fremen's Fedaykin in off the board: +3.
T0 setup: Harkonnen's Harkonnen Troop in off the board: +20.
T0 setup: Your Normal troop in off the board: +15.
T0 setup: Your Sardaukar in off the board: +5.
T0 setup: Your spice reserve: 10 (was 0).
T0 setup: Tabletop traitors gathered below the Tleilaxu Tanks. Private hands are unchanged.
T0 setup: The deck was shuffled.
T0 setup: One card was dealt to Emperor.
T0 setup: One card was dealt to Fremen.
T0 setup: One card was dealt to Harkonnen.
T0 setup: One card was dealt to Emperor.
T0 setup: One card was dealt to Fremen.
T0 setup: One card was dealt to Harkonnen.
T0 setup: One card was dealt to Emperor.
T0 setup: One card was dealt to Fremen.
```
### `memory` {"page":2}

```
Cards you know of outside your hand:
(none)
Log, page 2 of 3 (turn and phase, then what changed):
T0 setup: One card was dealt to Harkonnen.
T0 setup: One card was dealt to Emperor.
T0 setup: One card was dealt to Fremen.
T0 setup: One card was dealt to Harkonnen.
T0 setup: Traitor card moved to a free table position.
T0 setup: 1 card placed on Traitor deck.
T0 setup: Traitor card moved to a free table position.
T0 setup: 1 card placed on Traitor deck.
T0 setup: Traitor card moved to a free table position.
T0 setup: 1 card placed on Traitor deck.
T0 setup: Seat 1 is ready.
T0 setup: Traitor card moved to a free table position.
T0 setup: 1 card placed on Traitor deck.
T0 setup: Traitor card moved to a free table position.
T0 setup: 1 card placed on Traitor deck.
T0 setup: Traitor card moved to a free table position.
T0 setup: 1 card placed on Traitor deck.
T0 setup: Seat 3 is ready.
T0 setup: Seat 2 is ready.
T0 setup: Setup: Starting troops.
T0 setup: One card was dealt to Emperor.
T0 setup: Seat 1 is ready.
T0 setup: One card was dealt to Fremen.
T0 setup: Fremen now holds 1 Treachery card (was 0).
T0 setup: 5 troops taken from Normal troop.
T0 setup: Fremen's Normal troop in off the board: -17.
T0 setup: Fremen's Fremen troops in off the board: +17.
T0 setup: Fremen troops moved to Tabr.
T0 setup: Fremen's Fremen troops in off the board: -5.
T0 setup: Fremen's Fremen troops in Tabr: +5.
T0 setup: 3 troops taken from Fremen troops.
T0 setup: Fremen troops moved to False wall south.
T0 setup: Fremen's Fremen troops in off the board: -3.
T0 setup: Fremen's Fremen troops in False wall south: +3.
T0 setup: 2 troops taken from Fremen troops.
T0 setup: Fremen troops moved to False wall west.
T0 setup: Fremen's Fremen troops in off the board: -2.
T0 setup: Fremen's Fremen troops in False wall west: +2.
T0 setup: Seat 3 is ready.
T0 setup: One card was dealt to Harkonnen.
```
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
### `battle_plan` {"leader":"Hasimir Fenring","cards":["Stunner"],"troops":[{"kind":"Emperor troops","count":6}],"spice":6,"ready":true}

```
REFUSED: Name a troop kind of yours: Normal troop, Sardaukar.
```
### `battle_plan` {"leader":"Hasimir Fenring","cards":["Stunner"],"troops":[{"kind":"Normal troop","count":6}],"spice":6,"ready":true}

```
OK: Your plan in Arrakeen: leader Hasimir Fenring, cards Stunner, 6 troops dialed, 6 spice; dial strength 6. Confirmed.
```
### `note` {"text":"T1 Arrakeen battle vs Harkonnen: I committed Fenring + Stunner + all 6 troops + 6 spice (dial 6 supported, total 12). Their max is 11 (5 supported + Feyd). Risks: Fenring a Harkonnen traitor (they hold 4 traitors), or Shield+weapon combo. Harkonnen threatened 3 strongholds (Carthag, Tueks, Arrakeen) = win, so denying Arrakeen was essential. Tie goes to aggressor (Harkonnen). Spice after support: 4."}

```
Noted.
```
### `say` {"to":"table","text":"Plan for Arrakeen is set and confirmed. The Imperium does not hand over cities, Baron. Reveal when ready."}

```
Sent to table.
```

## Notes after the moment

- 2026-12-25T22:27 The Harkonnen hold 4 Traitor cards (they keep all they are dealt). The Traitor cards I returned in setup are safe leaders only if no one else drew them.
- 2026-12-25T22:28 T1 Arrakeen battle vs Harkonnen: I committed Fenring + Stunner + all 6 troops + 6 spice (dial 6 supported, total 12). Their max is 11 (5 supported + Feyd). Risks: Fenring a Harkonnen traitor (they hold 4 traitors), or Shield+weapon combo. Harkonnen threatened 3 strongholds (Carthag, Tueks, Arrakeen) = win, so denying Arrakeen was essential. Tie goes to aggressor (Harkonnen). Spice after support: 4.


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
Strategy advice from experienced players of your faction (advice, not rules: weigh it against the actual position):
## General
- You are the banker: every card bought pays you. You start rich and should stay rich; spend spice to buy position at the right moment, not every turn.
- Your Sardaukar are elite. A few Sardaukar in the right stronghold hold it against larger forces.

## Setup
- Your 10 starting spice is already in your reserve; do not take it twice.
- Keep a Traitor of a leader you will likely face, or of a faction that is strong early (often the Harkonnen).

## Bidding
- Every winning bid pays you, so raising the price for others earns you spice. Bid up cards you do not need when others want them, but do not get stuck paying yourself less than a card is worth.
- Collect payment for each card at once and check the amount.

## Revival
- You can afford paid revival; keep your leaders alive for battles.

## Shipment and Movement
- Ship late in the game when it decides a stronghold, or early to grab one others leave empty. Shipping into a stronghold costs 1 a troop, elsewhere 2.
- Use spice as a weapon in diplomacy: pay others to fight your rivals.

## Battle
- Back your dial with spice when it matters; you can outspend most opponents.
- Leading with a leader you know is safe from Traitors is worth a few points of strength when the game is on the line.
- Never reveal your plan, dial or spice before the reveal.

## Spice Collection
- You get income from the bank anyway; do not overextend troops just to collect spice.
Advice for this phase (from your faction's strategy notes):
- Back your dial with spice when it matters; you can outspend most opponents.
- Leading with a leader you know is safe from Traitors is worth a few points of strength when the game is on the line.
- Never reveal your plan, dial or spice before the reveal.
Why you were woken:
- Sam wrote (table): "Emperor, prepare your battle plan for Arrakeen. If I take it I hold three strongholds."
Your private notes:
- 2026-12-25T22:27 The Harkonnen hold 4 Traitor cards (they keep all they are dealt). The Traitor cards I returned in setup are safe leaders only if no one else drew them.

What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
(3 earlier changes; `look log` has them)
Harkonnen's Harkonnen troops in Carthag: -1.
Harkonnen's Harkonnen troop in Imperial basin: +1.
Harkonnen troop moved to Tueks.
Harkonnen's Harkonnen troop in Imperial basin: -1.
Harkonnen's Harkonnen troop in Tueks: +1.
5 troops taken from Harkonnen troops.
Harkonnen troops moved to Arrakeen.
Harkonnen's Harkonnen troops in Carthag: -5.
Harkonnen's Harkonnen troops in Arrakeen: +5.
6 troops taken from Normal troop.
Your Normal troop in off the board: -15.
Your Emperor troops in off the board: +15.
Emperor troops moved to Arrakeen.
Your Emperor troops in off the board: -6.
Your Emperor troops in Arrakeen: +6.
Current state:
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Turn 1, phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 10 spice.
Treachery cards held: Fremen 1, Harkonnen 2, Emperor 1.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Bashar [126938bf-24dc-4257-9a8d-4df4b4e4f3b8].
- Treachery cards: Stunner [94269ad9-055c-4118-856b-9bd2f9b76e2b].
- Spice cards: none.
- Alliance card: Emperor alliance [317616f6-641e-4061-ab65-97a25d6ba0ff].
- Leaders in hand: Hasimir Fenring [8f280b93-d31f-4a99-90a9-ed85902f43f1], Cpt. Aramsham [0b1c106a-52cc-47b0-9801-e4614a01f064], Caid [9d35c781-c49c-4f6d-ae58-58b6588f5b38], Burseg [aeaa6773-98eb-4fd8-a35b-45650e648b16], Bashar [700af65b-50e8-4e4c-bd3c-b33cee96e85c].
- Emperor troops: 15 in all: 9 in off the board [f3576356-9a3b-47bc-8d3e-fe3df4cdfda3], 6 in Arrakeen [split-89]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [602dd83b-9eee-4bab-a609-fe3f13b28554]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-87] Harkonnen: 5 × Harkonnen troops (Harkonnen Troop)
  - [split-89] Emperor: 6 × Emperor troops (Normal troop)
Carthag:
  - [split-75] Harkonnen: 4 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-85] Harkonnen: 1 × Harkonnen troop (Harkonnen Troop)

Off the board:
- [31166ab7-e09a-4444-92b4-94866d291f55] shared: 29 × Treachery deck, face down
- [23f72af9-8aff-40fe-a9ed-554738f3ccdd] shared: 29 × Spice Deck, face down
- [0cdcaa95-f513-4ac9-851c-4bd4260c9fd4] shared: 12 × Nexus Deck, face down
- [d3306aa8-3f06-4fc8-9ae6-62e10e498db7] shared: 6 × Stronghold Deck, face down
- [d6ace85c-4539-4ea0-8324-cf128772101a] shared: 14 × Leader Skill Deck, face down
- [eeaba5c2-f92a-4010-a3fc-f996b9e0da88] shared: 13 × Homeworld Deck, face down
- [4ca2e780-f83c-48d1-921b-afa0e2749ecf] shared: 1 × Cheap Hero Traitor Card, face down
- [746253a2-5af7-485e-8c41-837eaeed03cf] shared: 6 × Storm Deck, face down
- [579c87a8-d952-48b5-8e0a-5816288e5a20] shared: 1 × Tleilaxu Tanks
- [4922269e-f309-45c4-b055-ed9a9bc6ff36] shared: 1 × Heighliners
- [2b8e5918-0bf1-416c-993f-728d6bd496a1] shared: 1 × Spice Production
- [f201f791-564f-418c-acc2-e9f48ebe4207] shared: 1 × Jacurutu Sietch
- [afa72a4b-309e-4d6d-a2ce-55715a9488fe] shared: 1 × Shrine
- [88a16dcf-730c-4dee-8235-16bb00b8fcf0] shared: 1 × Ecological Testing Station
- [59a61a2a-784e-43c5-9395-d056c655ff9c] shared: 1 × Cistern
- [c3db69ec-1f9b-447d-b39a-2e738add7a9b] shared: 1 × Orgiz Processing Station
- [8dac12ff-232d-4966-9060-4d48cc4c2a81] shared: 1 × Treachery Card Stash
- [ab791d32-7bb3-4512-bbb8-51a6624b7380] shared: 1 × Spice Stash
- [5a16e25c-a5c1-4110-ab68-6fcd86edf3d7] shared: 1 × Ornithopter
- [44889596-8e94-468a-8cb8-4f15a92346e8] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- Harkonnen: 10 × Harkonnen troops

Battle: {"id":"cf968f30-2001-46b4-96d0-8edd4155f96d","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},null],"deadline":null,"disclosed":[{"cards":[]},null]}
Recent chat:
[table] Harkonnen (Sam): Emperor, prepare your battle plan for Arrakeen. If I take it I hold three strongholds.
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
Strategy advice from experienced players of your faction (advice, not rules: weigh it against the actual position):
## General
- You are the banker: every card bought pays you. You start rich and should stay rich; spend spice to buy position at the right moment, not every turn.
- Your Sardaukar are elite. A few Sardaukar in the right stronghold hold it against larger forces.

## Setup
- Your 10 starting spice is already in your reserve; do not take it twice.
- Keep a Traitor of a leader you will likely face, or of a faction that is strong early (often the Harkonnen).

## Bidding
- Every winning bid pays you, so raising the price for others earns you spice. Bid up cards you do not need when others want them, but do not get stuck paying yourself less than a card is worth.
- Collect payment for each card at once and check the amount.

## Revival
- You can afford paid revival; keep your leaders alive for battles.

## Shipment and Movement
- Ship late in the game when it decides a stronghold, or early to grab one others leave empty. Shipping into a stronghold costs 1 a troop, elsewhere 2.
- Use spice as a weapon in diplomacy: pay others to fight your rivals.

## Battle
- Back your dial with spice when it matters; you can outspend most opponents.
- Leading with a leader you know is safe from Traitors is worth a few points of strength when the game is on the line.
- Never reveal your plan, dial or spice before the reveal.

## Spice Collection
- You get income from the bank anyway; do not overextend troops just to collect spice.
Advice for this phase (from your faction's strategy notes):
- Back your dial with spice when it matters; you can outspend most opponents.
- Leading with a leader you know is safe from Traitors is worth a few points of strength when the game is on the line.
- Never reveal your plan, dial or spice before the reveal.
Why you were woken:
- The game: A battle in Arrakeen against Harkonnen: plan it.
Your private notes:
- 2026-12-25T22:27 The Harkonnen hold 4 Traitor cards (they keep all they are dealt). The Traitor cards I returned in setup are safe leaders only if no one else drew them.
- 2026-12-25T22:28 T1 Arrakeen battle vs Harkonnen: I committed Fenring + Stunner + all 6 troops + 6 spice (dial 6 supported, total 12). Their max is 11 (5 supported + Feyd). Risks: Fenring a Harkonnen traitor (they hold 4 traitors), or Shield+weapon combo. Harkonnen threatened 3 strongholds (Carthag, Tueks, Arrakeen) = win, so denying Arrakeen was essential. Tie goes to aggressor (Harkonnen). Spice after support: 4.

What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Your spice reserve: 4 (was 10).
Current state:
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Turn 1, phase 7: Battle. Resolve battles together and move the pieces and cards involved.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-1.
Your spice reserve: 4 spice.
Treachery cards held: Fremen 1, Harkonnen 2, Emperor 1.

What you hold (only you see this):
- Spice reserve: 4 spice.
- Traitor cards: Bashar [126938bf-24dc-4257-9a8d-4df4b4e4f3b8].
- Treachery cards: none.
- Spice cards: none.
- Alliance card: Emperor alliance [317616f6-641e-4061-ab65-97a25d6ba0ff].
- Leaders in hand: Cpt. Aramsham [0b1c106a-52cc-47b0-9801-e4614a01f064], Caid [9d35c781-c49c-4f6d-ae58-58b6588f5b38], Burseg [aeaa6773-98eb-4fd8-a35b-45650e648b16], Bashar [700af65b-50e8-4e4c-bd3c-b33cee96e85c].
- Emperor troops: 15 in all: 9 in off the board [f3576356-9a3b-47bc-8d3e-fe3df4cdfda3], 6 in Arrakeen [split-89]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [602dd83b-9eee-4bab-a609-fe3f13b28554]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Arrakeen:
  - [split-87] Harkonnen: 5 × Harkonnen troops (Harkonnen Troop)
  - [split-89] Emperor: 6 × Emperor troops (Normal troop)
Carthag:
  - [split-75] Harkonnen: 4 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-85] Harkonnen: 1 × Harkonnen troop (Harkonnen Troop)

Off the board:
- [31166ab7-e09a-4444-92b4-94866d291f55] shared: 29 × Treachery deck, face down
- [23f72af9-8aff-40fe-a9ed-554738f3ccdd] shared: 29 × Spice Deck, face down
- [0cdcaa95-f513-4ac9-851c-4bd4260c9fd4] shared: 12 × Nexus Deck, face down
- [d3306aa8-3f06-4fc8-9ae6-62e10e498db7] shared: 6 × Stronghold Deck, face down
- [d6ace85c-4539-4ea0-8324-cf128772101a] shared: 14 × Leader Skill Deck, face down
- [eeaba5c2-f92a-4010-a3fc-f996b9e0da88] shared: 13 × Homeworld Deck, face down
- [4ca2e780-f83c-48d1-921b-afa0e2749ecf] shared: 1 × Cheap Hero Traitor Card, face down
- [746253a2-5af7-485e-8c41-837eaeed03cf] shared: 6 × Storm Deck, face down
- [579c87a8-d952-48b5-8e0a-5816288e5a20] shared: 1 × Tleilaxu Tanks
- [4922269e-f309-45c4-b055-ed9a9bc6ff36] shared: 1 × Heighliners
- [2b8e5918-0bf1-416c-993f-728d6bd496a1] shared: 1 × Spice Production
- [f201f791-564f-418c-acc2-e9f48ebe4207] shared: 1 × Jacurutu Sietch
- [afa72a4b-309e-4d6d-a2ce-55715a9488fe] shared: 1 × Shrine
- [88a16dcf-730c-4dee-8235-16bb00b8fcf0] shared: 1 × Ecological Testing Station
- [59a61a2a-784e-43c5-9395-d056c655ff9c] shared: 1 × Cistern
- [c3db69ec-1f9b-447d-b39a-2e738add7a9b] shared: 1 × Orgiz Processing Station
- [8dac12ff-232d-4966-9060-4d48cc4c2a81] shared: 1 × Treachery Card Stash
- [ab791d32-7bb3-4512-bbb8-51a6624b7380] shared: 1 × Spice Stash
- [5a16e25c-a5c1-4110-ab68-6fcd86edf3d7] shared: 1 × Ornithopter
- [44889596-8e94-468a-8cb8-4f15a92346e8] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- Harkonnen: 10 × Harkonnen troops

Battle: {"id":"cf968f30-2001-46b4-96d0-8edd4155f96d","anchor":[1.1956364285591752,0.38,-2.71469141178062],"territory":"Arrakeen","territoryId":"arrakeen","stage":"preparing","sides":[{"factionId":"k1758sk6c1qky3yknx56hstk8x8gmcxm","ready":false,"choice":null},{"factionId":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","ready":true,"choice":null}],"deadline":null,"disclosed":[{"cards":[]},{"cards":[]}]}
Your battle plan: {"mode":"max","troops":[{"faceId":"troop-0-front","undialed":0,"dialed":6}],"spice":6,"adjustment":0,"leaderIds":["8f280b93-d31f-4a99-90a9-ed85902f43f1"],"cardIds":["94269ad9-055c-4118-856b-9bd2f9b76e2b"],"strength":6,"pieces":[{"id":"8f280b93-d31f-4a99-90a9-ed85902f43f1","label":"Hasimir Fenring","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#be1010","accent":"#ead9bb","items":[{"id":"54ed67cf-4312-4466-a507-77128036a73a","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/leaders/k174q1wrg9y646pdvbdr9r1sxx8gmct2.4cf337f6-8487-4f98-bdc8-e6948cf6ecfe/leader.jpg","back":"http://127.0.0.1:8787/published/faction-tokens/k174q1wrg9y646pdvbdr9r1sxx8gmct2/token.jpg","name":"Hasimir Fenring","type":"token-disc"}}],"stackKey":"leader:card-a44fdd07173b0f184a5bcda33fdef335c42b5c50f2e6d77b73730b5a97364950","position":[-25,0,-25],"orientation":0,"zoneId":null,"locked":false,"kind":"force"},{"id":"94269ad9-055c-4118-856b-9bd2f9b76e2b","label":"Treachery card","owner":"k174q1wrg9y646pdvbdr9r1sxx8gmct2","color":"#d5ba8c","accent":"#ead9bb","items":[{"id":"card-3e95918d164d6374f68c61e64f807e82ac773f5985a9ccbe85b6b2209f9936ce","faceUp":true,"artwork":{"front":"http://127.0.0.1:8787/published/cards/ns7fd1db09a3v38zfbdck41t1x8fn89c/card.jpg","back":"http://127.0.0.1:8787/published/cardback-presets/treachery/cardback.jpg","backName":"Treachery","name":"Stunner","type":"card-treachery"}}],"stackKey":"deck:ns72xxcf2cmn8rds2sbskn80fd8gm29e","position":[-5.72,0.005,-1.32],"orientation":0,"zoneId":null,"locked":false,"kind":"card"}],"faces":[{"id":"troop-0-front","name":"Normal troop","capable":true,"strength":0.5,"supportedStrength":1,"supportCost":1,"image":"/vector/troop/emperor.svg"},{"id":"troop-1-front","name":"Sardaukar","capable":true,"strength":1,"supportedStrength":2,"supportCost":1,"image":"/vector/troop/emperor.svg"}],"dialing":"advanced","disclosed":{"leader":false,"dial":false,"cardIds":[]}}
Recent chat:
[table] Harkonnen (Sam): Emperor, prepare your battle plan for Arrakeen. If I take it I hold three strongholds.
[table] Emperor (Jules): Plan for Arrakeen is set and confirmed. The Imperium does not hand over cities, Baron. Reveal when ready.
```