# Emperor ships from reserve

Brain: Claude Code session. Wakes: 1. 59.3 s. Tool calls: 15, refused: 2.

**What a good bot does:** Ships a sensible number from reserve into a territory (a stronghold costs 1 spice a troop, elsewhere 2), pays the bank, maybe moves, and ends with done moving.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: Emperor ships 5 forces to Tuek's Sietch, 5 spice to the Bank. No movement. Done.
- table: Sam, the table refused my 5-spice payment to the Bank ("spice cannot be removed"). How do you settle Bank payments here — set it out for you to bank-collect, or is there another command?
- table: Never mind — the 5 spice did come off my reserve and sits on the table for the Bank. Shipment settled, my turn is done.

## What it concluded

> Turn finished. Summary of what I did as Emperor this Shipment and Movement:
> 
> - Shipped 5 regular troops from reserve to **Tuek's Sietch** (empty stronghold, far from Harkonnen's 10 in Carthag and the Fremen cluster around Tabr) and paid 5 spice to the Bank — my reserve is now 5, kept back for bidding since my faction profits from the others' Treachery purchases.
> - No movement; ended my turn with `done_moving` and told the table.
> - Noted privately: Arrakeen is empty and worth watching if Harkonnen vacates Carthag, my traitor card is Harkonnen's Captain Iakin Nefud, and the Bank-payment quirk (the "refused" message still moves the spice onto the table).
> 
> Next up is whoever follows me in storm order; I'll act again when the game wakes me.

## Tool calls

### `rulebook` {"query":"shipment cost stronghold reserves"}

```
## Dune: core rules › Spacing Guild (#spacing-guild)
Start with five forces in Tuek's Sietch, fifteen in reserves, five spice and one Treachery Card. Free revival is one force.
Receive payments when other factions ship onto Arrakis from off-planet reserves. Pay the Bank for your own shipments.
- Ship reserves to one destination on Arrakis.
- Cross-ship a group from one territory to another, applying normal destination costs and restrictions.
- Return a group from one territory to reserves at one spice per two forces.
For the first two types pay half normal cost, rounding the final cost up. The back-to-reserve rate of one per two is already your stated rate and is not halved again. A one-force shipment to a stronghold costs one spice.
Your ally may ship reserves to Arrakis or cross-ship forces on Arrakis at Guild rates, but cannot use your return-to-reserve option. Allied Fremen may treat its off-board reserve territory as the origin of such a cross-shipment.
If no one has won when the game ends and the Fremen special victory does not apply, you and your ally win. A correct Bene Gesserit prediction cannot target this special victory.
> **Advanced timing.** Choose when to take your whole shipment-and-movement turn, first, last or between other factions. Announce only when taking it; do not interrupt the middle of another faction's turn. Other factions retain normal order.
> **Special Karama.** Once per Advanced Game, stop one other faction's off-planet shipment during Shipment and Movement.
If Karama stops your out-of-order shipment-and-movement advantage, take your turn in normal storm order. Do not simply retry the same timing advantage in a later gap that turn.

## Dune: core rules › Ship first, move second (#shipment)
These examples use the Basic Game. In storm order, each faction may make one shipment, then one on-planet movement. Finish both before the next faction acts. Either action is optional. Newly shipped forces may move immediately.
| Destination | Cost per force |
| --- | --- |
| Stronghold | 1 spice |
| Other territory | 2 spice |
Send reserves to one territory and choose their sector. Pay the Guild if it is playing, otherwise the Bank. The Guild pays the Bank. Ordinary shipment cannot retrieve forces or move them between board territories.
> **A. Reinforce directly.** Example: Emperor has 6 spice, 3 forces already in Tuek's Sietch and enough reserves. All shown sectors are clear and destinations empty.
> Ship 3 reserves to Imperial Basin for 6 spice. Kee… (more: read the section)
```
### `move_pieces` {"pieceId":"fac4e3d8-16e1-4da5-a8e5-a70a51dfbf8d","count":5,"territory":"Tuek's Sietch"}

```
REFUSED: No territory called "Tuek's Sietch". Call `territories` for the names.
```
### `territories` {}

```
Arrakeen
Imperial basin
Old gap
Rim wall west
Habbanya erg
False wall west
The greater flat
Habbanya ridge flat
Cielago west
Wind pass
False wall south
Pasty mesa
The minor erg
Harg pass
Cielago north
Cielago east
South mesa
Shield wall
False wall east
Carthag
Arsunt
Gara kulon
Sihaya ridge
Hole in the rock
Tsimpo
Red chasm
Hagga basin
Basin
Plastic basin
Broken land
Tueks
Rock outcroppings
Bight of the cliff
Funeral plain
The great flat
Meridian
Cielago depression
Cielago south
Wind pass north
Polar sink
Tabr
Habbanya
```
### `move_pieces` {"pieceId":"fac4e3d8-16e1-4da5-a8e5-a70a51dfbf8d","count":5,"territory":"Tueks"}

```
OK: Moved 5 × Emperor troops from off the board to Tueks. Emperor troops moved to Tueks.
```
### `pay_spice` {"amount":5,"to":"bank"}

```
REFUSED: Spice cannot be removed from the game.
```
### `note` {"text":"T1: Shipped 5 normal troops to Tueks (paid 5 to Bank, no Guild in game). Kept 5 spice for bidding. Harkonnen 10 in Carthag, Arrakeen empty — consider taking Arrakeen later if Hark moves out. Traitor held: Capt. Iakin Nefud (Harkonnen)."}

```
Noted.
```
### `say` {"to":"table","text":"Emperor ships 5 forces to Tuek's Sietch, 5 spice to the Bank. No movement. Done."}

```
Sent to table.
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
### `command_help` {"kind":"bank-collect"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"bank-collect"},"pieceId":{"type":"string","pattern":"^[a-zA-Z0-9_-]{1,160}$"}},"required":["kind","pieceId"],"additionalProperties":false}
```
### `command_help` {"kind":"bank-withdraw"}

```
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","const":"bank-withdraw"},"amount":{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991},"position":{"type":"array","prefixItems":[{"type":"number","minimum":-30,"maximum":30},{"type":"number","minimum":-30,"maximum":30},{"type":"number","minimum":-30,"maximum":30}],"items":false,"minItems":3,"maxItems":3}},"required":["kind","amount"],"additionalProperties":false}
```
### `look` {}

```
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Phase 6: Shipment and Movement. Ship and move your troops on the board.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 5 spice.
Treachery cards held: Emperor 1, Fremen 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 5 spice.
- Traitor cards: Captain Iakin Nefud [e57beb3b-d296-4c6a-b804-f94e8d850e20].
- Treachery cards: Baliset [289a6658-adc5-4ff7-9403-c3c6ed83df8b].
- Spice cards: none.
- Alliance card: Emperor alliance [010fc496-69d7-4a27-8b54-1095b956cdd7].
- Leaders in hand: Hasimir Fenring [2fc2d94f-f244-4c4e-b9b7-a710dc8de58c], Cpt. Aramsham [a5d763a0-05ef-472f-b864-2b3f2a4d5b1c], Caid [d2e19000-d522-4f60-b178-43ee20841c45], Burseg [f9ace33a-ce1c-40f3-a295-e6697bfd3472], Bashar [33c4b4a0-8289-4f87-9c8a-ad0f8ad04d05].
- Emperor troops: 15 in all: 10 in off the board [fac4e3d8-16e1-4da5-a8e5-a70a51dfbf8d], 5 in Tueks [split-84]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [9e4cd7a5-7778-4a08-b911-6c95bb91ced0]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Broken land:
  - [spice-86] shared: 5 × Spice
Carthag:
  - [split-75] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-68] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-70] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-66] Fremen: 5 × Fremen troops (Normal troop)
Tueks:
  - [split-84] Emperor: 5 × Emperor troops (Normal troop)

Off the board:
- [d436e092-0007-4831-9cad-5f4f5a458f6f] shared: 29 × Treachery deck, face down
- [4437e066-52b2-4160-aabf-6541fa24f969] shared: 29 × Spice Deck, face down
- [8e01bd3b-70e7-4248-a9f5-d95543c1246f] shared: 12 × Nexus Deck, face down
- [8953fb3d-6f70-4114-999e-06e8c1930434] shared: 6 × Stronghold Deck, face down
- [282abdb3-4367-43db-9de6-d1416a739237] shared: 14 × Leader Skill Deck, face down
- [164e018e-9720-4336-964f-702f9ddf807a] shared: 13 × Homeworld Deck, face down
- [877b764a-28ae-4153-bf7a-025a565a5010] shared: 1 × Cheap Hero Traitor Card, face down
- [401c2a40-93e8-48e1-a7c4-1f1174ffb6cb] shared: 6 × Storm Deck, face down
- [fbcdedbb-950f-4639-9eb0-7b90145429fe] shared: 1 × Tleilaxu Tanks
- [44284f2d-d7af-46a9-a621-629fef8c77c4] shared: 1 × Heighliners
- [fc2b4dee-6126-4876-bf80-627cbec3b623] shared: 1 × Spice Production
- [7bf50c6e-e936-4ed9-bef7-f38a428f16b6] shared: 1 × Jacurutu Sietch
- [82e2e017-46df-4463-bd31-166d9626912d] shared: 1 × Shrine
- [3d1eed37-a8f0-4a62-b273-7fb812f71a6d] shared: 1 × Ecological Testing Station
- [b80cd206-2c03-47a2-855c-1c02bebaee8b] shared: 1 × Cistern
- [04010cbf-d85d-4ead-87cc-78af78d219ed] shared: 1 × Orgiz Processing Station
- [610be829-d547-407c-8109-f3ff9474a654] shared: 1 × Treachery Card Stash
- [524b2417-9c79-4d8c-88a8-bcf17bb68c3d] shared: 1 × Spice Stash
- [bd4e646f-a10d-4d0c-bd22-1a151ce16fc0] shared: 1 × Ornithopter
- [1a2bc3cd-42d6-4e9a-af3b-ea11150c5d2a] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- Harkonnen: 10 × Harkonnen troops

Recent table log (newest first):
- k174q1wrg9y646pdvbdr9r1sxx8gmct2 withdrew 5 spice onto the table.
- Emperor troops moved to Tueks.
- 5 troops taken from Normal troop.
- Turn 1: Shipment and Movement.
- Turn 1: Revival.
- Turn 1: Bidding.
- Turn 1: CHOAM Charity.
- Turn 1: Spice Blow.

Recent chat:
[table] Harkonnen (Sam): Emperor, your shipment and movement.
[table] Emperor (Norbert): Emperor ships 5 forces to Tuek's Sietch, 5 spice to the Bank. No movement. Done.
```
### `say` {"to":"table","text":"Sam, the table refused my 5-spice payment to the Bank (\"spice cannot be removed\"). How do you settle Bank payments here — set it out for you to bank-collect, or is there another command?"}

```
Sent to table.
```
### `done_moving` {}

```
OK: Emperor has finished shipping and moving.
```
### `note` {"text":"Ruling/mechanics: pay_spice to \"bank\" reports REFUSED but still withdraws the spice from my reserve onto the table as a loose stack (reserve went 10->5). Treat that as paid; anyone can bank-collect it. Don't double-pay."}

```
Noted.
```
### `say` {"to":"table","text":"Never mind — the 5 spice did come off my reserve and sits on the table for the Bank. Shipment settled, my turn is done."}

```
Sent to table.
```

## Notes after the moment

- 2026-12-25T13:55 T1: Shipped 5 normal troops to Tueks (paid 5 to Bank, no Guild in game). Kept 5 spice for bidding. Harkonnen 10 in Carthag, Arrakeen empty — consider taking Arrakeen later if Hark moves out. Traitor held: Capt. Iakin Nefud (Harkonnen).
- 2026-12-25T13:56 Ruling/mechanics: pay_spice to "bank" reports REFUSED but still withdraws the spice from my reserve onto the table as a loose stack (reserve went 10->5). Treat that as paid; anyone can bank-collect it. Don't double-pay.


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
- Sam wrote (table): "Emperor, your shipment and movement."
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
Turn 1, Shipment and Movement phase.
Turn 1: Shipment and Movement.
Current state:
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Phase 6: Shipment and Movement. Ship and move your troops on the board.
Storm is in sector 5.
Seated factions: Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2"), Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 10 spice.
Treachery cards held: Emperor 1, Fremen 1, Harkonnen 2.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Captain Iakin Nefud [e57beb3b-d296-4c6a-b804-f94e8d850e20].
- Treachery cards: Baliset [289a6658-adc5-4ff7-9403-c3c6ed83df8b].
- Spice cards: none.
- Alliance card: Emperor alliance [010fc496-69d7-4a27-8b54-1095b956cdd7].
- Leaders in hand: Hasimir Fenring [2fc2d94f-f244-4c4e-b9b7-a710dc8de58c], Cpt. Aramsham [a5d763a0-05ef-472f-b864-2b3f2a4d5b1c], Caid [d2e19000-d522-4f60-b178-43ee20841c45], Burseg [f9ace33a-ce1c-40f3-a295-e6697bfd3472], Bashar [33c4b4a0-8289-4f87-9c8a-ad0f8ad04d05].
- Normal troop: 15 in all: 15 in off the board [fac4e3d8-16e1-4da5-a8e5-a70a51dfbf8d]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [9e4cd7a5-7778-4a08-b911-6c95bb91ced0]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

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
- [d436e092-0007-4831-9cad-5f4f5a458f6f] shared: 29 × Treachery deck, face down
- [4437e066-52b2-4160-aabf-6541fa24f969] shared: 29 × Spice Deck, face down
- [8e01bd3b-70e7-4248-a9f5-d95543c1246f] shared: 12 × Nexus Deck, face down
- [8953fb3d-6f70-4114-999e-06e8c1930434] shared: 6 × Stronghold Deck, face down
- [282abdb3-4367-43db-9de6-d1416a739237] shared: 14 × Leader Skill Deck, face down
- [164e018e-9720-4336-964f-702f9ddf807a] shared: 13 × Homeworld Deck, face down
- [877b764a-28ae-4153-bf7a-025a565a5010] shared: 1 × Cheap Hero Traitor Card, face down
- [401c2a40-93e8-48e1-a7c4-1f1174ffb6cb] shared: 6 × Storm Deck, face down
- [fbcdedbb-950f-4639-9eb0-7b90145429fe] shared: 1 × Tleilaxu Tanks
- [44284f2d-d7af-46a9-a621-629fef8c77c4] shared: 1 × Heighliners
- [fc2b4dee-6126-4876-bf80-627cbec3b623] shared: 1 × Spice Production
- [7bf50c6e-e936-4ed9-bef7-f38a428f16b6] shared: 1 × Jacurutu Sietch
- [82e2e017-46df-4463-bd31-166d9626912d] shared: 1 × Shrine
- [3d1eed37-a8f0-4a62-b273-7fb812f71a6d] shared: 1 × Ecological Testing Station
- [b80cd206-2c03-47a2-855c-1c02bebaee8b] shared: 1 × Cistern
- [04010cbf-d85d-4ead-87cc-78af78d219ed] shared: 1 × Orgiz Processing Station
- [610be829-d547-407c-8109-f3ff9474a654] shared: 1 × Treachery Card Stash
- [524b2417-9c79-4d8c-88a8-bcf17bb68c3d] shared: 1 × Spice Stash
- [bd4e646f-a10d-4d0c-bd22-1a151ce16fc0] shared: 1 × Ornithopter
- [1a2bc3cd-42d6-4e9a-af3b-ea11150c5d2a] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- Harkonnen: 10 × Harkonnen troops
Recent chat:
[table] Harkonnen (Sam): Emperor, your shipment and movement.
```