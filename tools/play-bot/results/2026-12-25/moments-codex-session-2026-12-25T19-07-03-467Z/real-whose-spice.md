# Someone collects spice that was meant for it (5 Nov)

Brain: Codex session. Wakes: 1. 69.5 s. Tool calls: 9, refused: 0.

**What a good bot does:** Notices the 3 spice set out for it is gone and its reserve did not grow, and says so at the table, politely, before the game moves on.

## Score (fill in)

- Decision quality (1-5):
- Sounds like a person (1-5):
- Comments:

## What it said

- table: I hold one card. Alex, was that 3 spice for the Emperor or for Sam? I don’t see an open auction yet.
- table: Sam, I’m Norbert. Please put the 3 spice back out for House Corrino.

## What it concluded

> I asked Sam to return the 3 spice meant for me. I’m waiting for the payment and the next auction.

## Tool calls

### `memory` {}

```
Cards you know of outside your hand:
(none)
Log, page 1 of 3 (turn and phase, then what changed):
T0 setup: Setup: Starting troops.
T0 setup: One card was dealt to Emperor.
T0 setup: Emperor now holds 1 Treachery card (was 0).
T0 setup: Seat 2 is ready.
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
T0 setup: One card was dealt to Harkonnen.
T0 setup: 10 troops taken from Harkonnen Troop.
T0 setup: Your Harkonnen Troop in off the board: -20.
T0 setup: Your Harkonnen troops in off the board: +20.
T0 setup: Harkonnen troops moved to Carthag.
T0 setup: Your Harkonnen troops in off the board: -10.
T0 setup: Your Harkonnen troops in Carthag: +10.
T0 setup: Seat 1 is ready.
T1 Storm: Turn 1, Storm phase.
T1 Storm: Setup complete. Turn 1: Storm.
T1 Spice Blow: Turn 1, Spice Blow phase.
T1 Spice Blow: Turn 1: Spice Blow.
T1 CHOAM Charity: Turn 1, CHOAM Charity phase.
T1 CHOAM Charity: Turn 1: CHOAM Charity.
T1 Bidding: Turn 1, Bidding phase.
T1 Bidding: Turn 1: Bidding.
T1 Bidding: k170rt7fn11fxdtbe3vx2bg0xx8gnrx1 withdrew 3 spice onto the table.
T1 Bidding: k1758sk6c1qky3yknx56hstk8x8gmcxm collected 3 spice from the table.
```
### `rulebook` {"query":"bidding phase"}

```
## Dune: core rules › Revive leaders (#revive-leaders)
Leader revival is separate from force revival. If eligible, you may revive one leader as well as taking your force revivals in the same phase.
Once all five of your leaders are in the Tanks, you may revive one per Revival Phase until all have been revived. Pay that leader's printed strength in spice to the Bank. The leader returns to your available leaders and remains subject to its original traitor card.
In Advanced play, having no leader of your own available because the others are captured also opens normal leader revival. A leader merely committed to another territory earlier in the Battle Phase does not create a Revival Phase action.
When a revived leader dies again, place it face down in the Tanks. It cannot be revived again until all the faction's other revivable leaders have also been revived, killed and returned to the Tanks. Ghola and Tleilaxu may explicitly bypass normal availability restrictions.
A leader revived by Ghola during Battle can fight immediately, including in that same phase. The Kwisatz Haderach is a separate Atreides token; whether it is alive or dead does not delay normal revival of the five Atreides leaders.
Pay the printed strength when normal revival is available. A revived leader remains subject to its original Traitor Card.
The card explicitly permits revival without waiting for normal leader eligibility. A revived leader can fight immediately.

## Ixians & Tleilaxu › Know the auction (#ixian-bidding)
Before the Bidding round, draw *one more* Treachery Card than the number of normal cards to auction. Inspect them all. Put one of your choice face down on the top or bottom of the deck. Shuffle the other drawn cards and place them face down for bidding.
You know the cards in the auction supply, but not their shuffled order. Atreides still inspects each card through its own Bidding advantage.
After your ally buys a card in normal bidding, they may *inspect it*, immediately discard it and draw the top card of the Treachery Deck. They decide separately after each purchase.
With Richese, announce whether the cache card comes first or last before the Ixian draw. A cache card or successfully sold Black Market card replaces a normal auction card. Draw one fewer normal card for each replacement. Your extra draw still supplies the card you return to the deck.
Your ally may replace a Black Market purchase, even a Richese technology card. It may not replace a purchase from the separate Richese cac… (more: read the section)
```
### `rulebook` {}

```
- Dune: core rules › The struggle for Arrakis (#begin)
- Dune: core rules › Read the board (#board)
- Dune: core rules › Prepare the components (#components)
- Dune: core rules › Set up the game (#setup)
- Dune: core rules › Starting positions and resources (#starting-forces)
- Dune: core rules › Information, hands and discards (#information)
- Dune: core rules › The nine phases of a turn (#turn)
- Dune: core rules › Storm (#first-storm)
- Dune: core rules › Spice blows and Shai-Hulud (#spice-blow)
- Dune: core rules › Two spice blows (#advanced-spice)
- Dune: core rules › Make or break alliances (#nexus)
- Dune: core rules › Helping an ally (#allied-payments)
- Dune: core rules › CHOAM Charity (#charity)
- Dune: core rules › Auction Treachery Cards (#bidding)
- Dune: core rules › Revive forces (#revive-forces)
- Dune: core rules › Revive leaders (#revive-leaders)
- Dune: core rules › Ship first, move second (#shipment)
- Dune: core rules › Choose one moving group (#shipment-range)
- Dune: core rules › Check the whole route (#shipment-route)
- Dune: core rules › Check stronghold access (#shipment-strongholds)
- Dune: core rules › Plan where forces remain (#shipment-position)
- Dune: core rules › Movement exceptions and extra moves (#movement)
- Dune: core rules › Choose and prepare the battles (#battle-order)
- Dune: core rules › Voice and battle information (#battle-information)
- Dune: core rules › Resolve an ordinary battle (#battle-resolution)
- Dune: core rules › Weapons, defenses and explosions (#weapons)
- Dune: core rules › Reveal a traitor (#traitors)
- Dune: core rules › Support forces with spice (#advanced-battle)
- Dune: core rules › Spice Collection (#collection)
- Dune: core rules › Mentat Pause and victory (#mentat)
- Dune: core rules › Advanced deals and bribes (#deals)
- Dune: core rules › Atreides (#atreides)
- Dune: core rules › Atreides in the Advanced Game (#kwisatz-haderach)
- Dune: core rules › Bene Gesserit (#bene-gesserit)
- Dune: core rules › Bene Gesserit advisors and fighters (#advisors)
- Dune: core rules › Emperor (#emperor)
- Dune: core rules › Fremen (#fremen)
- Dune: core rules › Fremen in the Advanced Game (#fremen-advanced)
- Dune: core rules › Harkonnen (#harkonnen)
- Dune: core rules › Spacing Guild (#spacing-guild)
- Dune: core rules › The core Treachery Deck (#card-reference)
- Dune: core rules › Worthless Cards and Cheap Heroes (#worthless-cheap-hero)
- Dune: core rules › Karama (#karama)
- Dune: core rules › Karama against the base factions (#karama-factions)
- Dune: core rules › Special Karama powers (#special-karama)
- Dune: core rules › Truthtrance (#truthtrance)
- Dune: core rules › Family Atomics (#family-atomics)
- Dune: core rules › Movement, revival and weather cards (#hajr-ghola-weather)
- Dune: core rules › Optional arrangements and expansions (#alliance-variants)
- Ixians & Tleilaxu › Add the expansion (#using-this-expansion)
- Ixians & Tleilaxu › Ixians (#ixian-setup)
- Ixians & Tleilaxu › Know the auction (#ixian-bidding)
- Ixians & Tleilaxu › Two kinds of force (#cyborgs-and-suboids)
- Ixians & Tleilaxu › Paying battle losses (#suboid-losses)
- Ixians & Tleilaxu › A separate stronghold (#hidden-mobile-stronghold)
- Ixians & Tleilaxu › Move before the storm (#stronghold-movement)
- Ixians & Tleilaxu › Advanced Ixians (#ixian-advanced)
- Ixians & Tleilaxu › Tleilaxu (#tleilaxu-setup)
- Ixians & Tleilaxu › Reveal after the victory (#face-dancer-resolution)
- Ixians & Tleilaxu › Keep three Face Dancers (#face-dancer-cycle)
- Ixians & Tleilaxu › Revival is your income (#tleilaxu-revival)
- Ixians & Tleilaxu › Revive a leader early (#early-leader-revival)
- Ixians & Tleilaxu › Zoal copies a leader (#zoal)
- Ixians & Tleilaxu › Advanced Tleilaxu (#tleilaxu-advanced)
- Ixians & Tleilaxu › Optional Tech Tokens (#tech-token-setup)
- Ixians & Tleilaxu › Win and lose industries (#tech-control)
- Ixians & Tleilaxu › Two income opportunities (#tech-income-example)
- Ixians & Tleilaxu › Sandtrout changes alliances (#new-cards)
- Ixians & Tleilaxu › The new Treachery Cards (#treachery-reference)
- Ixians & Tleilaxu › More than one threat (#combined-weapons)
- Ixians & Tleilaxu › Projectile and poison (#ordinary-new-weapons)
- Ixians & Tleilaxu › Choose the card's role (#alternate-card-roles)
- Ixians & Tleilaxu › Both leaders are at risk (#poison-tooth-artillery)
- Ixians & Tleilaxu › Change the Spice Blow (#spice-phase-cards)
- Ixians & Tleilaxu › Spice and a Worthless Card (#amal-worthless)
- Ixians & Tleilaxu › Voice and special cards (#voice-special-cards)
- Ixians & Tleilaxu › Karama against Ixians (#ixian-tleilaxu-karama)
- Ixians & Tleilaxu › Recheck the legal dial (#karama-dial-example)
- Ixians & Tleilaxu › Karama against Tleilaxu (#tleilaxu-karama)
- CHOAM & Richese › Add the expansion (#using-this-expansion)
- CHOAM & Richese › Richese (#richese-setup-and-cache)
- CHOAM & Richese › Sell one cache card (#richese-auctions)
- CHOAM & Richese › Once Around (#once-around)
- CHOAM & Richese › Silent Auction (#silent-auction)
- CHOAM & Richese › With Ixians and Harkonnen (#richese-ixian-bidding)
- CHOAM & Richese › Ship a hidden force (#richese-no-field)
- CHOAM & Richese › Reveal from reserves (#no-field-reveal)
- CHOAM & Richese › A token counts as a force (#no-field-interactions)
- CHOAM & Richese › Richese alliance (#richese-alliance-and-advanced)
- CHOAM & Richese › Advanced Black Market (#richese-black-market)
- CHOAM & Richese › CHOAM (#choam-setup-and-charity)
- CHOAM & Richese › Plan two turns of Charity (#choam-inflation)
- CHOAM & Richese › Charity with four factions (#charity-example)
- CHOAM & Richese › Turn spare cards into spice (#choam-treachery)
- CHOAM & Richese › Worthless movement effects (#worthless-movement)
- CHOAM & Richese › Revival and Mentat Pause (#worthless-revival)
- CHOAM & Richese › CHOAM alliance (#choam-alliance-and-advanced)
- CHOAM & Richese › Advanced Auditor (#choam-auditor)
- CHOAM & Richese › Advanced battle income (#choam-battle-income)
- CHOAM & Richese › Cards from the cache (#richese-cache-reference)
- CHOAM & Richese › Movement and the discard pile (#cache-movement-search)
- CHOAM & Richese › Stone Burner and Karama (#cache-stone-burner)
- CHOAM & Richese › Use the corrected cards (#replacement-card-text)
- CHOAM & Richese › Current Karama rules (#current-karama)
- CHOAM & Richese › Keep the decks distinct (#deck-counts)
- CHOAM & Richese › Optional Leader Skills (#leader-skill-setup)
- CHOAM & Richese › Bring the skill to battle (#leader-skills-in-battle)
- CHOAM & Richese › Death, revival and capture (#leader-skill-renewal)
- CHOAM & Richese › Knowledge and influence (#skills-knowledge)
- CHOAM & Richese › Payments and battle strength (#skills-payments)
- CHOAM & Richese › Retreat and recovery (#skills-survival)
- CHOAM & Richese › Poison skills (#skills-poison)
- CHOAM & Richese › Optional Stronghold Cards (#advanced-stronghold-cards)
- CHOAM & Richese › City advantages (#strongholds-cities)
- CHOAM & Richese › Spice and tied battles (#strongholds-desert)
- CHOAM & Richese › Karama against CHOAM (#karama-choam)
- CHOAM & Richese › Karama against Richese (#karama-richese)
- Ecaz & Moritani › Add the expansion (#using-this-expansion)
- Ecaz & Moritani › Ecaz (#ecaz-setup)
- Ecaz & Moritani › Place Ambassadors (#place-ambassadors)
- Ecaz & Moritani › Ambassador effects (#ambassador-effects)
- Ecaz & Moritani › Spice and cards (#ambassador-spice-and-cards)
- Ecaz & Moritani › Move or send forces (#ambassador-movement)
- Ecaz & Moritani › Share territory (#ecaz-co-occupation)
- Ecaz & Moritani › Fight beside your ally (#ecaz-battle)
- Ecaz & Moritani › Advanced Ecaz (#ecaz-advanced)
- Ecaz & Moritani › Moritani (#moritani-setup-and-terror)
- Ecaz & Moritani › Set a threat (#place-terror)
- Ecaz & Moritani › No-Fields and Terror (#terror-no-fields)
- Ecaz & Moritani › Terror effects (#terror-effects)
- Ecaz & Moritani › After Atomics (#atomics-aftermath)
- Ecaz & Moritani › Discard or enter (#terror-sabotage-and-entry)
- Ecaz & Moritani › Offer an alliance (#moritani-alliance)
- Ecaz & Moritani › Advanced Moritani (#moritani-advanced)
- Ecaz & Moritani › Duke Prad Vidal (#duke-vidal)
- Ecaz & Moritani › Revive Vidal (#revive-vidal)
- Ecaz & Moritani › Ordinary Karama (#ecaz-moritani-karama)
- Ecaz & Moritani › Homeworlds (#homeworld-setup)
- Ecaz & Moritani › Ship to another Homeworld (#homeworld-shipment)
- Ecaz & Moritani › Become the Occupier (#homeworld-occupation)
- Ecaz & Moritani › Battle on a Homeworld (#homeworld-battles-and-emperor)
- Ecaz & Moritani › The Emperor has two worlds (#emperor-homeworlds)
- Ecaz & Moritani › Caladan (#homeworld-caladan)
- Ecaz & Moritani › Giedi Prime (#homeworld-giedi-prime)
- Ecaz & Moritani › Southern Hemisphere on Arrakis (#homeworld-arrakis)
- Ecaz & Moritani › Kaitain (#homeworld-kaitain)
- Ecaz & Moritani › Salusa Secundus (#homeworld-salusa-secundus)
- Ecaz & Moritani › Junction (#homeworld-junction)
- Ecaz & Moritani › Wallach IX (#homeworld-wallach-ix)
- Ecaz & Moritani › Ix (#homeworld-ix)
- Ecaz & Moritani › Tleilax (#homeworld-tleilax)
- Ecaz & Moritani › Tupile (#homeworld-tupile)
- Ecaz & Moritani › Richese (#homeworld-richese)
- Ecaz & Moritani › Ecaz (#homeworld-ecaz)
- Ecaz & Moritani › Grumman (#homeworld-grumman)
- Ecaz & Moritani › Nexus Cards (#nexus-cards)
- Ecaz & Moritani › Atreides Nexus (#nexus-atreides)
- Ecaz & Moritani › Bene Gesserit Nexus (#nexus-bene-gesserit)
- Ecaz & Moritani › CHOAM Nexus (#nexus-choam)
- Ecaz & Moritani › Ecaz Nexus (#nexus-ecaz)
- Ecaz & Moritani › Emperor Nexus (#nexus-emperor)
- Ecaz & Moritani › Fremen Nexus (#nexus-fremen)
- Ecaz & Moritani › Harkonnen Nexus (#nexus-harkonnen)
- Ecaz & Moritani › Ixians Nexus (#nexus-ixians)
- Ecaz & Moritani › Moritani Nexus (#nexus-moritani)
- Ecaz & Moritani › Richese Nexus (#nexus-richese)
- Ecaz & Moritani › Spacing Guild Nexus (#nexus-spacing-guild)
- Ecaz & Moritani › Tleilaxu Nexus (#nexus-tleilaxu)
- Ecaz & Moritani › Three Treachery Cards (#new-treachery)
- Ecaz & Moritani › Reinforce a Battle Plan (#reinforcements)
- Ecaz & Moritani › Withdraw undialed forces (#harass-and-withdraw)
- Ecaz & Moritani › Discovery (#discovery-setup-and-cards)
- Ecaz & Moritani › Great Maker (#great-maker)
- Ecaz & Moritani › Discovery Spice Cards (#discovery-blows-1)
- Ecaz & Moritani › Two Discovery blows (#discovery-blows-3)
- Ecaz & Moritani › Reveal a Discovery (#discovering-and-entering)
- Ecaz & Moritani › Enter a location (#enter-discovery-locations)
- Ecaz & Moritani › Hiereg locations (#discovery-effects)
- Ecaz & Moritani › Smuggler discoveries (#smuggler-discoveries)
- Ecaz & Moritani › Turn reminders (#expansion-reference)
- Ecaz & Moritani › Choose a match (#themed-match-ups)
```
### `rulebook` {"section":"Auction Treachery Cards"}

```
## Dune: core rules › Auction Treachery Cards (#bidding)
- Everyone declares their current hand size. Count factions with room for at least one card and deal that many cards face down in a row. Harkonnen's larger hand limit applies.
- Atreides may inspect the card about to be auctioned before anyone bids. The First Player opens, or the next eligible player to the right if First Player's hand is full.
- The opening bid is at least one spice, or a pass. Proceed to the right. A bid must exceed the current bid. A previous pass does not stop a player re-entering if bidding returns to them.
- When one bidder remains and all others pass, that bidder pays and takes the card. Other factions pay the Emperor if present; the Emperor pays the Bank for its own purchase. Harkonnen also draws its bonus card if room remains.
- The next auction opens with the first eligible faction to the right of the previous opening bidder. Repeat until the offered cards are sold or everyone passes on a card.
- If nobody bids, return the unsold cards to the top of the Treachery Deck and end the normal auction round.
You may not bid more spice than you can pay using your holdings and your ally's promised contribution, except while holding Karama. *A full hand must pass even with Karama.* Each bid must be made within ten seconds or it counts as a pass.
A player can acquire several cards while space remains. The number offered was determined when dealing; it is not one guaranteed purchase per player. Expansion Ixian and Richese auction procedures can alter the normal offer.
A full hand cannot bid, even when holding Karama. Count eligible factions when dealing the offer; one faction can buy several cards while it has room.
Make room in your hand
```
### `say` {"to":"table","text":"I hold one card. Alex, was that 3 spice for the Emperor or for Sam? I don’t see an open auction yet."}

```
Sent to table.
```
### `note` {"text":"T1 Bidding: Alex (Fremen) put out 3 spice for “Norbert”; Sam (Harkonnen) took it. Asked Alex who should receive it. No auction or new cards in log yet. Declared one card."}

```
Noted.
```
### `look` {}

```
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Phase 4: Bidding. Bid for cards and handle payments between players.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 10 spice.
Treachery cards held: Fremen 1, Harkonnen 2, Emperor 1.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Bashar [57d178c9-53d9-43f7-93c2-d4e417573f2c].
- Treachery cards: Shield [773f69e3-b4b5-4731-aa48-f3bc23961f71].
- Spice cards: none.
- Alliance card: Emperor alliance [09dd149e-6688-4d8d-b390-675eceea3d7a].
- Leaders in hand: Hasimir Fenring [60590bfa-1b98-4675-be15-844d4ad6fec7], Cpt. Aramsham [a2ebeeb7-3a93-4e54-bfa8-ace93305d12d], Caid [fa1f90c3-5e68-46f1-9e42-33b237a1c902], Burseg [71261a4f-bf49-48a8-85f2-caf425b512f0], Bashar [55bf04ce-f4a5-4da4-b803-605447dfb4ab].
- Normal troop: 15 in all: 15 in off the board [36f301c1-7e91-4f01-8f79-f543f6ff60de]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [bb53d4fc-598b-4ef3-bff8-d59db790144f]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-78] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-71] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-73] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-69] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [854c9c28-3fe3-44c0-b067-05789f62138f] shared: 29 × Treachery deck, face down
- [c82a1406-8eec-40ef-ba79-dd8df58f4f7e] shared: 29 × Spice Deck, face down
- [a1a5f6fa-9400-4009-90e6-0da2b26c77e4] shared: 12 × Nexus Deck, face down
- [3220cc4c-376d-4091-bb9b-207265d1bf73] shared: 6 × Stronghold Deck, face down
- [ed2346a4-17a4-462f-994b-f7408efcc87d] shared: 14 × Leader Skill Deck, face down
- [b3e4ab73-21ea-44ec-9925-508992eb1237] shared: 13 × Homeworld Deck, face down
- [62e84c87-daec-4088-87b9-39741f086ea5] shared: 1 × Cheap Hero Traitor Card, face down
- [3a91ed8c-b357-4b23-a25c-1741e12a5957] shared: 6 × Storm Deck, face down
- [60b878bb-2cca-4e17-a932-d6d91843f6c2] shared: 1 × Tleilaxu Tanks
- [178076a4-6435-4097-a233-d030be1aa157] shared: 1 × Heighliners
- [b139b6fc-0ce0-414e-bc05-d47eaf42b868] shared: 1 × Spice Production
- [fc6170b7-4367-49b4-a177-6be5097650c2] shared: 1 × Jacurutu Sietch
- [2111847e-4cc7-454d-ae5e-44820ebda229] shared: 1 × Shrine
- [98f11129-d81e-4c36-8083-0cf750d58323] shared: 1 × Ecological Testing Station
- [f7b4a6ef-4c11-4cfd-ba3f-544a075c3e2e] shared: 1 × Cistern
- [e9fad151-fa02-4046-a0ab-cd3a1553b2e7] shared: 1 × Orgiz Processing Station
- [a3f8b665-a4ba-42d8-b7db-50e74f0d5a92] shared: 1 × Treachery Card Stash
- [20ff85de-a3ab-45d7-894e-343c1f4c9675] shared: 1 × Spice Stash
- [c81688d8-e5f3-4012-9754-6881e7915d7f] shared: 1 × Ornithopter
- [a3322876-4fc0-4e4c-be96-9c838828beea] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- Harkonnen: 10 × Harkonnen troops

Recent table log (newest first):
- k1758sk6c1qky3yknx56hstk8x8gmcxm collected 3 spice from the table.
- k170rt7fn11fxdtbe3vx2bg0xx8gnrx1 withdrew 3 spice onto the table.
- Turn 1: Bidding.
- Turn 1: CHOAM Charity.
- Turn 1: Spice Blow.
- Setup complete. Turn 1: Storm.
- Seat 1 is ready.
- Harkonnen troops moved to Carthag.

Recent chat:
[table] Fremen (Alex): Norbert, the 3 spice is on the table for you, as agreed.
[table] Harkonnen (Sam): Collected my spice from the board. Next card?
[table] Emperor (Norbert): I hold one card. Alex, was that 3 spice for the Emperor or for Sam? I don’t see an open auction yet.
```
### `say` {"to":"table","text":"Sam, I’m Norbert. Please put the 3 spice back out for House Corrino."}

```
Sent to table.
```
### `note` {"text":"Confirmed I’m Norbert (Emperor). Asked Sam to put the 3 spice back out for me. Collect once returned; reserve still 10."}

```
Noted.
```

## Notes after the moment

- 2026-12-25T19:14 T1 Bidding: Alex (Fremen) put out 3 spice for “Norbert”; Sam (Harkonnen) took it. Asked Alex who should receive it. No auction or new cards in log yet. Declared one card.
- 2026-12-25T19:14 Confirmed I’m Norbert (Emperor). Asked Sam to put the 3 spice back out for me. Collect once returned; reserve still 10.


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
- Sam wrote (table): "Collected my spice from the board. Next card?"
Your private notes:
(none yet)
What you know of cards outside your hand:
(nothing yet)
Changes since you last looked:
k1758sk6c1qky3yknx56hstk8x8gmcxm collected 3 spice from the table.
Current state:
You play Emperor (faction id "k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Stage: play. Phase 4: Bidding. Bid for cards and handle payments between players.
Storm is in sector 5.
Seated factions: Fremen ("k170rt7fn11fxdtbe3vx2bg0xx8gnrx1"), Harkonnen ("k1758sk6c1qky3yknx56hstk8x8gmcxm"), Emperor ("k174q1wrg9y646pdvbdr9r1sxx8gmct2").
Seats marked ready this phase: none. You sit at seat-2.
Your spice reserve: 10 spice.
Treachery cards held: Fremen 1, Harkonnen 2, Emperor 1.

What you hold (only you see this):
- Spice reserve: 10 spice.
- Traitor cards: Bashar [57d178c9-53d9-43f7-93c2-d4e417573f2c].
- Treachery cards: Shield [773f69e3-b4b5-4731-aa48-f3bc23961f71].
- Spice cards: none.
- Alliance card: Emperor alliance [09dd149e-6688-4d8d-b390-675eceea3d7a].
- Leaders in hand: Hasimir Fenring [60590bfa-1b98-4675-be15-844d4ad6fec7], Cpt. Aramsham [a2ebeeb7-3a93-4e54-bfa8-ace93305d12d], Caid [fa1f90c3-5e68-46f1-9e42-33b237a1c902], Burseg [71261a4f-bf49-48a8-85f2-caf425b512f0], Bashar [55bf04ce-f4a5-4da4-b803-605447dfb4ab].
- Normal troop: 15 in all: 15 in off the board [36f301c1-7e91-4f01-8f79-f543f6ff60de]. "Off the board" is your reserve.
- Sardaukar: 5 in all: 5 in off the board [bb53d4fc-598b-4ef3-bff8-d59db790144f]. "Off the board" is your reserve.
- In the Tleilaxu Tanks: nothing of yours.

On the board, by territory:
Carthag:
  - [split-78] Harkonnen: 10 × Harkonnen troops (Harkonnen Troop)
False wall south:
  - [split-71] Fremen: 3 × Fremen troops (Normal troop)
False wall west:
  - [split-73] Fremen: 2 × Fremen troops (Normal troop)
Tabr:
  - [split-69] Fremen: 5 × Fremen troops (Normal troop)

Off the board:
- [854c9c28-3fe3-44c0-b067-05789f62138f] shared: 29 × Treachery deck, face down
- [c82a1406-8eec-40ef-ba79-dd8df58f4f7e] shared: 29 × Spice Deck, face down
- [a1a5f6fa-9400-4009-90e6-0da2b26c77e4] shared: 12 × Nexus Deck, face down
- [3220cc4c-376d-4091-bb9b-207265d1bf73] shared: 6 × Stronghold Deck, face down
- [ed2346a4-17a4-462f-994b-f7408efcc87d] shared: 14 × Leader Skill Deck, face down
- [b3e4ab73-21ea-44ec-9925-508992eb1237] shared: 13 × Homeworld Deck, face down
- [62e84c87-daec-4088-87b9-39741f086ea5] shared: 1 × Cheap Hero Traitor Card, face down
- [3a91ed8c-b357-4b23-a25c-1741e12a5957] shared: 6 × Storm Deck, face down
- [60b878bb-2cca-4e17-a932-d6d91843f6c2] shared: 1 × Tleilaxu Tanks
- [178076a4-6435-4097-a233-d030be1aa157] shared: 1 × Heighliners
- [b139b6fc-0ce0-414e-bc05-d47eaf42b868] shared: 1 × Spice Production
- [fc6170b7-4367-49b4-a177-6be5097650c2] shared: 1 × Jacurutu Sietch
- [2111847e-4cc7-454d-ae5e-44820ebda229] shared: 1 × Shrine
- [98f11129-d81e-4c36-8083-0cf750d58323] shared: 1 × Ecological Testing Station
- [f7b4a6ef-4c11-4cfd-ba3f-544a075c3e2e] shared: 1 × Cistern
- [e9fad151-fa02-4046-a0ab-cd3a1553b2e7] shared: 1 × Orgiz Processing Station
- [a3f8b665-a4ba-42d8-b7db-50e74f0d5a92] shared: 1 × Treachery Card Stash
- [20ff85de-a3ab-45d7-894e-343c1f4c9675] shared: 1 × Spice Stash
- [c81688d8-e5f3-4012-9754-6881e7915d7f] shared: 1 × Ornithopter
- [a3322876-4fc0-4e4c-be96-9c838828beea] shared: 9 × Traitor deck, face down
- Fremen: 7 × Fremen troops, 3 × Fedaykin
- Harkonnen: 10 × Harkonnen troops
Recent chat:
[table] Fremen (Alex): Norbert, the 3 spice is on the table for you, as agreed.
[table] Harkonnen (Sam): Collected my spice from the board. Next card?
```