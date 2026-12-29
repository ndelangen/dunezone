export const guidePages = [
  {
    id: 'draft',
    title: 'Choose factions',
    icon: '/vector/generic/sun.svg',
    steps: [
      {
        title: 'Pick a ruleset',
        body: 'Turn a token to open or close its rulebooks. Flip it to play. Turn or flip Setup to set 2 to 16 seats, choose a map skin, change rulesets or borrow missing pieces.',
      },
      {
        title: 'Find a faction',
        body: 'Only linked factions appear below at first. Show all factions expands the list. Use Search all factions to find any faction or variant. Clear it to go back. Picks stay on top.',
      },
      {
        title: 'Pick factions and deal',
        body: 'Flip a crest or drag it to the top row to add it. Flip it again or drag it down to remove it. Press Q or E to change variants. Turn the sun to add a random faction. Flip it to deal.',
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
        body: 'Turn your crest to read your sheet. Drop it on another crest to offer a swap. Drop an offer on yours to compare sheets.',
      },
      {
        title: 'Swap with two lines',
        body: 'In Game Keys, bind Trade line to Tab. Start on opposite crests. Hold Tab and point at the other crest. Keep both lines in place for 0.6 seconds.',
      },
      {
        title: 'Finish trading',
        body: 'Press F on an offer or drop the receiving crest on it to accept. Turn to decline. Anyone can flip a crest to mark it ready. Once all are ready, flip the sun.',
      },
    ],
  },
  {
    id: 'setup',
    title: 'Board setup',
    icon: '/vector/icon/tools.svg',
    steps: [
      {
        title: 'Choose your traitors',
        body: 'Click the gold text to deal to everyone, or a crest for one faction. Keep your choices in hand or behind your shield. Return the rest face down.',
      },
      {
        title: 'Deal treachery',
        body: 'To advance either deal, hover over the gold phase icon. Press F to flip or E to rotate right. In Dreamrules, deal Fate before Treachery.',
      },
      {
        title: 'Place troops',
        body: 'Turn a crest to see starting areas. Place troops and flip each crest when ready. Flip the gold icon. The two nearest players choose how far the storm moves.',
      },
    ],
  },
  {
    id: 'payments',
    title: 'Pay and collect spice',
    icon: '/vector/icon/spice.svg',
    steps: [
      {
        title: 'Send spice',
        body: "Drop spice on another player's crest. Outside Charity, you can also type an amount on your crest and drop it on theirs or the bank. Flip to cancel.",
      },
      {
        title: 'Collect when ready',
        body: 'Stacks in front of your shield show who paid and when. Right-click a stack and choose Collect spice, or drop it on your crest or spice case.',
      },
      {
        title: 'Whisper to a player',
        body: 'Right-click their crest and choose Whisper. Start your message with !whisper and send it within two minutes. Plain chat stays public. Use !cancel to stop.',
      },
    ],
  },
  {
    id: 'dialing',
    title: 'Battle dialing',
    icon: '/vector/icon/battle-phase.svg',
    steps: [
      {
        title: 'Plan behind your shield',
        body: 'Drop leaders and up to four cards on the wheel. Lifting a leader carries those above it. Press 1 over a card to take it back. Click a dial to add one or press Q to subtract.',
      },
      {
        title: 'Basic and Advanced',
        body: 'Basic uses full strength. In Advanced, turn the spice disc to spend or flip a troop disc to support one more troop. The wheel shows half points as ½.',
      },
      {
        title: 'GF9 2.0 and KISS',
        body: 'In GF9 2.0, turn the spice disc to choose a bonus. KISS waives the two highest troop costs and caps the dial at 20.',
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
        body: 'From turn 2, flip the weather coin to draw. Flip again to move the storm or turn to skip. Flip once more to shuffle the card back in.',
      },
      {
        title: 'Move the marker by hand',
        body: 'Flip the marker to move one sector. Type a distance on it or drag it to the destination sector.',
      },
      {
        title: 'Place the opening storm',
        body: 'The two nearest players each confirm a number from 0 to 20 in private or submit a random roll. The storm moves by their total.',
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
        body: 'Turn the coin to choose left or right. Flip to reveal the face-down card in the eye above that pile, or draw from the deck if the eye is empty.',
      },
      {
        title: 'Place spice and tokens',
        body: 'Hover to check for mines or discoveries. Flip for the turquoise territory or drop the coin on an ivory alternative. Turn to skip.',
      },
      {
        title: 'Offer an alliance',
        body: 'Offer on a crest for one minute. This ends your current alliance. To accept, put either stand on the other faction’s plate. Drop a stand on the map to leave.',
      },
    ],
  },
  {
    id: 'choam-charity',
    title: 'CHOAM Charity',
    icon: '/vector/generic/choam.svg',
    steps: [
      {
        title: 'Take a stack',
        body: 'Type an amount on your case or the bank. Press 0 for ten. Right-click for common amounts. Drop a stack back to return it.',
      },
      {
        title: 'Take your spice',
        body: 'Flip your crest on the brass ring for one spice or type your full claim on it. Put any excess back in the bank.',
      },
      {
        title: 'Prepare for bidding',
        body: 'Click Lay out cards, then Start bidding. In Manual, pick the opening faction. For other auctions, right-click Worthless and choose Open bidder.',
      },
    ],
  },
  {
    id: 'bidding',
    title: 'Bidding',
    icon: '/vector/icon/bidding_disc.svg',
    steps: [
      {
        title: 'Join or sit out',
        body: 'Find hand counts and History below the current card, beside the reserve slot. Full hands sit out. Flip your crest to skip or rejoin. Your bid stands.',
      },
      {
        title: 'Bid or pass',
        body: 'Anyone can click for the active faction. Pass, type a bid or adjust it with + and −, then Confirm. The rim flashes for the last five seconds.',
      },
      {
        title: 'Finish the auction',
        body: 'Click Pay, then a faction or Bank. Factions collect at their shields. In Auto, click Take. If all pass, cards return in order. In Manual, move cards and pick the opener.',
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
        body: 'Drop casualties in the Tanks. Right-click a ring crest to pause sorting. Return a leader behind your shield to fill their slot.',
      },
      {
        title: 'Take my free revival',
        body: 'Click the gold figure beside the Tanks or type your free count on a troop stack. Right-click the figure to revive one troop. Pay costs by hand.',
      },
      {
        title: 'Check the phase track',
        body: 'Only factions still to revive appear here. Take a piece out or right-click your crest to pass. Right-click the gold figure to undo a pass.',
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
        body: 'Find your stacks on the planets or brass wells in front of your shield. Type a number on a stack to set that many troops aside on the left.',
      },
      {
        title: 'Ship and move',
        body: 'Gold arrows mark the first face-up crest in storm order. Pay for shipping and move. Right-click the phase token to pause or reset the timer.',
      },
      {
        title: 'Finish your turn',
        body: 'Flip your crest when done. It flips after three minutes. Flip it back for more time. The last flip turns all crests face up and starts the next phase.',
      },
    ],
  },
  {
    id: 'battle',
    title: 'Battle',
    icon: '/vector/icon/combat_disc.svg',
    steps: [
      {
        title: 'Mark the territory',
        body: 'Gold arrows mark the first face-up crest in storm order. Drag the marker above the Battle coin onto the battle site. Hover over Cancel and press Q or E to move the panel.',
      },
      {
        title: 'Claim a side and plan',
        body: 'Claim a side. Your wheel sets aside spice from your case as you dial. Spend less to get the difference back. Drop spice on the wheel to pay by hand.',
      },
      {
        title: 'Call the result',
        body: 'Click Ready battleplan below your wheel. After the reveal, choose Left won, Right won or No winner. Flip your rim crest after your last battle. The phase ends when everyone finishes.',
      },
    ],
  },
  {
    id: 'spice-collection',
    title: 'Spice Collection',
    icon: '/vector/icon/collection_disc.svg',
    steps: [
      {
        title: 'Check a faction sheet',
        body: 'Right-click a ring crest and choose Read faction sheet. The sheet opens behind your shield. Point at it and type a page number.',
      },
      {
        title: 'Collect a whole pile',
        body: 'Drop your ring crest on a spice pile on the board. The spice goes into your case and the crest returns to its sector.',
      },
      {
        title: 'Take part of a pile',
        body: 'Pick up just the coins you can collect. Drop them on your ring crest to put them in your case.',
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
        body: 'Flip your crest when ready. Press E over the gold phase to continue. After turn 10, Fremen revival, movement and battle repeat.',
      },
    ],
  },
] as const;
