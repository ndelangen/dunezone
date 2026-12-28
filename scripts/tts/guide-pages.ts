export const guidePages = [
  {
    id: 'draft',
    title: 'Choose factions',
    icon: '/vector/generic/sun.svg',
    steps: [
      {
        title: 'Set the table',
        body: 'The host flips a ruleset token or drops it on DUNE to choose. Type 2 to 16 on Seats. Turn the map to pick a skin.',
      },
      {
        title: 'Build the pool',
        body: 'The ring updates as you type. Turn a faction token to change variants. Flip to add or remove it. Gold rims mark your picks.',
      },
      {
        title: 'Compare and deal',
        body: 'Drop a faction token on each eye to compare sheets. The host turns the sun to add a random faction or flips it to deal.',
      },
    ],
  },
  {
    id: 'swap',
    title: 'Faction trades',
    icon: '/vector/icon/hand.svg',
    steps: [
      {
        title: 'Offer a trade',
        body: "Turn your large faction token to read your sheet. Drop it on another player's token to offer a swap.",
      },
      {
        title: 'Check an offer',
        body: 'Drop the offer on your token to compare sheets. Yours is on the left. Flip the offer to accept or turn it to decline.',
      },
      {
        title: 'Start the game',
        body: "TTS tries your faction's preferred colors after a deal or swap. Flip your token when ready. The host flips the sun to start.",
      },
    ],
  },
  {
    id: 'setup',
    title: 'Board setup',
    icon: '/vector/icon/tools.svg',
    steps: [
      {
        title: 'Follow the gold coin',
        body: 'The host flips the coin to act or turns it to skip. Leave unwanted traitor cards face down outside your shield.',
      },
      {
        title: 'Place troops',
        body: 'Turn your crest on the track to find reserves and starting areas. Type a count on a reserve case. Flip your crest when ready.',
      },
      {
        title: 'Find a guide',
        body: 'Drop the lamp on a phase for help or on your shield for this step. Flip it to close the page. Turn it for published rules.',
      },
    ],
  },
  {
    id: 'payments',
    title: 'Payments and bribes',
    icon: '/vector/icon/spice.svg',
    steps: [
      {
        title: 'Pay from your case',
        body: 'Outside Charity, type an amount on your faction token. Drop it on another faction token or the bank. Flip to cancel.',
      },
      {
        title: 'Leave a bribe',
        body: "After typing, turn your token to Bribe. Drop it on another player's faction token to leave the spice on their emblem.",
      },
      {
        title: 'Receive loose spice',
        body: 'Turn your token before typing to choose where loose spice lands. Payments go into your case. Bribes stay on your emblem.',
      },
    ],
  },
  {
    id: 'dialing',
    title: 'Battle dialing',
    icon: '/vector/icon/battle-phase.svg',
    steps: [
      {
        title: 'Basic and Advanced',
        body: 'Basic uses full troop strength. In Advanced, turn the spice disc to spend. Flip a troop disc to support one more troop.',
      },
      {
        title: 'GF9 2.0',
        body: 'Turn the spice disc to choose a bonus your strength allows. If all your troops fight for free, the bonus is free too.',
      },
      {
        title: 'KISS',
        body: 'Type counts on the troop discs. The wheel waives the two highest troop costs and limits troop strength to 20.',
      },
    ],
  },
  {
    id: 'storm',
    title: 'Storm',
    icon: '/vector/icon/storm_disc.svg',
    steps: [
      {
        title: 'Draw a storm card',
        body: 'Flip the weather coin to draw. Flip again to move the storm or turn to skip. Flip once more to shuffle the card back in.',
      },
      {
        title: 'Move the marker by hand',
        body: 'Flip the storm marker to move one sector. For a longer move, type a distance on it or drag it to the destination sector.',
      },
      {
        title: 'Advance the phase',
        body: 'Flip the active medallion to advance. To jump to a different phase, flip its medallion or drop the active one on it.',
      },
    ],
  },
  {
    id: 'spice-blow',
    title: 'Spice Blow',
    icon: '/vector/icon/spice-blow_disc.svg',
    steps: [
      {
        title: 'Choose a discard pile',
        body: 'Turn the weather coin to switch between piles A and B. Flip to draw a card. Resolve special cards by hand.',
      },
      {
        title: 'Place the spice',
        body: 'Flip for the turquoise territory or drop the coin on an ivory alternative. Turn the coin to skip placement.',
      },
      {
        title: 'Offer an alliance',
        body: "When alliances are allowed, drop your alliance card on another player's token. They flip the gold-rimmed crest to accept.",
      },
    ],
  },
  {
    id: 'choam-charity',
    title: 'CHOAM Charity',
    icon: '/vector/generic/choam.svg',
    steps: [
      {
        title: 'Check your claim',
        body: 'Check the spice in your case against your ruleset. During Charity, numbers on your faction token draw spice from the bank.',
      },
      {
        title: 'Take your spice',
        body: 'Flip your faction token for one spice or type your full claim on it. Put any excess back in the bank.',
      },
      {
        title: 'Prepare for bidding',
        body: 'Before Bidding, the host turns the bidding coin to set the number of lots or chooses Manual to set out cards by hand.',
      },
    ],
  },
  {
    id: 'bidding',
    title: 'Bidding',
    icon: '/vector/icon/bidding_disc.svg',
    steps: [
      {
        title: 'Check the lots',
        body: 'Auto counts face-up factions with room in hand. The first card goes up for bid. The rest wait face down.',
      },
      {
        title: 'Bid or pass',
        body: 'Type your bid on the hammer or turn it to adjust the amount. Flip to end your turn. Flip without bidding to pass.',
      },
      {
        title: 'Take the card',
        body: 'To pay, turn the hammer and drop it on a crest or the bank. Skip this if paying by hand. Flip to take the card.',
      },
    ],
  },
  {
    id: 'revival',
    title: 'Revival',
    icon: '/vector/icon/revival_standalone.svg',
    steps: [
      {
        title: 'Sort casualties',
        body: 'Drop fallen troops and leaders anywhere in the Tleilaxu Tanks. Right-click a crest there to turn sorting off.',
      },
      {
        title: 'Revive troops',
        body: 'Turn your crest in the Tanks to choose a troop type. Flip it to return one troop to your reserves.',
      },
      {
        title: 'Revive leaders and pay',
        body: 'Hover over your crest in the Tanks for revival details. Move leaders by hand and pay any costs separately.',
      },
    ],
  },
  {
    id: 'shipment-and-movement',
    title: 'Shipment and Movement',
    icon: '/vector/icon/shipment_disc.svg',
    steps: [
      {
        title: 'Draw reserves',
        body: 'Type the total you want on a reserve case. The troop beside the case counts toward that total.',
      },
      {
        title: 'Ship and move',
        body: 'Move the stack to the board and pay for shipping. Drop spare troops on your faction token to return them to their cases.',
      },
      {
        title: 'Finish your turn',
        body: 'Flip your crest above the phase track when done. Flip again to undo. Drop it on another unfinished crest to change the order.',
      },
    ],
  },
  {
    id: 'battle',
    title: 'Battle',
    icon: '/vector/icon/combat_disc.svg',
    steps: [
      {
        title: 'Plan behind your shield',
        body: 'Turn the troop discs or type counts on them. Drop your leader and cards on the wheel. Turn the wheel to adjust strength.',
      },
      {
        title: 'Seal and reveal',
        body: 'Set the wheels in the open, rims at most 1.5 inches apart. Flip yours to seal. Your opponent flips theirs to reveal both.',
      },
      {
        title: 'Pay after traitor calls',
        body: 'Drop your faction token on your wheel to pay the printed cost to the bank. Wait for Paid. Skip this if paying by hand.',
      },
    ],
  },
  {
    id: 'spice-collection',
    title: 'Spice Collection',
    icon: '/vector/icon/collection_disc.svg',
    steps: [
      {
        title: 'Check your faction sheet',
        body: 'Drop your faction token on your shield to read in private. Type a page number on the sheet. Drop the token again to close.',
      },
      {
        title: 'Collect a whole pile',
        body: 'Drop your faction token on a spice pile on the board. The spice goes into your case and the token returns home.',
      },
      {
        title: 'Take part of a pile',
        body: 'Pick up just the coins you can collect. Drop them on your faction token to put them in your case.',
      },
    ],
  },
  {
    id: 'mentat-pause',
    title: 'Mentat Pause',
    icon: '/vector/icon/mentat.svg',
    steps: [
      {
        title: 'Name the winners',
        body: "Drop each winner's turn crest on the wreath. Move a copy away to remove it or turn the wreath to clear them all.",
      },
      {
        title: 'Announce the result',
        body: 'Flip the wreath to declare victory. Flip it empty to declare no winner. Flip again to resume play.',
      },
      {
        title: 'Play another turn',
        body: 'To keep playing, leave the wreath alone. Flip your crest on the turn track when ready, then advance the last phase.',
      },
    ],
  },
] as const;
