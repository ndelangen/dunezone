import type { ChapterNotes } from './chapterScript';

export const FRIEND_GAME = 'Midnight Caladan tea break';

export const welcomeNotes: ChapterNotes = {
  slug: 'welcome',
  learned: [
    'Press {Z} or use the speaking mode button to turn spoken instructions on or off',
    'Agree on the rules with the other players and enforce them together',
    "Find each player's faction token around the board",
    'Check the turn and phase in the top left or on the trackers above the board',
    'Press Next phase when everyone is ready to move on',
    'Open the gear menu for settings and Copy game link',
  ],
  example:
    'In a real game, open the gear menu and choose Copy game link. Send the link to a friend so they can watch your first turn. Here in the tutorial, the link opens a separate practice table for them.',
};

export const findAGameNotes: ChapterNotes = {
  slug: 'find-a-game',
  learned: [
    'Search the ongoing games by player or game name',
    "Check who's playing and how many seats are open",
    'Open the table to watch or ask for a seat',
  ],
  example: `Your friend is playing at ${FRIEND_GAME}. Type the first three letters of your friend's name in the lobby search box. Open their game to watch as a spectator before asking for a seat.`,
};

export const createAGameNotes: ChapterNotes = {
  slug: 'create-a-game',
  learned: [
    'Choose a ruleset for the board, decks and factions',
    'Set the minimum number of players and the last turn',
    'Turn on Set a custom name, type the name and press {Enter}',
    'Press Create game to open the table and take the first seat',
  ],
  example:
    'Four friends want a shorter game. Choose Dreamrules, set Minimum players to 4 and Last turn to 8, then name the game Arrakis with friends. Press Create game to take the first seat.',
};

export const takeASeatNotes: ChapterNotes = {
  slug: 'take-a-seat',
  learned: [
    'Follow a game link to watch as a spectator',
    'Click the + below the players to ask for a seat during drafting',
    'Any seated player can approve your request',
    'To leave your seat and keep watching, open the gear menu and hold Give up your place',
  ],
  example:
    'You arrive while the table is drafting factions. Click the + below the players and wait for someone to approve your request. Once you have a seat, you can join the draft.',
};

export const draftAndTradeNotes: ChapterNotes = {
  slug: 'draft-and-trade',
  learned: [
    'Search for a faction and check whether it suits the ruleset',
    'Draft one variant of each faction you want in the pool',
    'Ban a faction to rule out all its variants',
    'Press Ready. When everyone is ready, each player gets a random faction and seat',
    'Offer a trade. If the other player accepts, you swap factions and seats',
    'Setup starts after four minutes of trading or when everyone presses Ready',
  ],
  example:
    'Your group wants Space Orks in the draft. Turn on Show all factions, search for "ork" and press Draft. If someone else gets the Orks, click their token below the table and choose Offer trade.',
};

export const whatGoesWhereNotes: ChapterNotes = {
  slug: 'what-goes-where',
  learned: [
    'Press Next phase to move the game and camera to the next phase',
    'During Spice Blow, flip a Spice card and right-click it to place spice in the highlighted territory',
    'After winning a bid, right-click the Treachery deck and choose Draw a card',
    'Look below the board for the Tleilaxu Tanks during Revival',
    'Ship a stack from reserves, move a stack on the board and click your faction token to finish',
  ],
  example:
    'Suppose you turn over Broken Land during Spice Blow. The territory lights up on the board. Right-click the card and choose Place 8 spice on Broken Land.',
};

export const lookingAroundNotes: ChapterNotes = {
  slug: 'looking-around',
  learned: [
    'Scroll up over the board to zoom in or down to zoom out',
    'Move the view with the arrow keys or {W}, {A}, {S} and {D}',
    'Click the camera button or press {U} to switch between top-down and tilted views',
    'Hold {Alt} over a card to read it up close',
    'Press {Tab} over the table to ping a spot for everyone',
  ],
  example:
    'A friend asks where Arrakeen is. Scroll up over the city to check the location, then press {Tab} with the pointer over it. Everyone sees a ripple in your colour and hears the ping.',
};

export const movingPiecesNotes: ChapterNotes = {
  slug: 'moving-pieces',
  learned: [
    'Drag straight away to move the top piece',
    'Press and hold before dragging to carry a whole stack',
    'Hold a number key over a stack to split off that many pieces, or {0} for ten',
    'Press {T} or right-click over the stack while carrying a piece to take one more',
    'Drop matching pieces together to combine them',
    'Press {Q} or {E} to rotate a stack and {F} to flip it',
    'Drag your faction token along the rim or press {F} over it to sit out',
  ],
  example:
    'Hold {3} over your reserves to split off three troops. Press and hold the new stack, then drag it onto a territory. Drop one more reserve troop on top to make a stack of four.',
};

export const decksAndDealingNotes: ChapterNotes = {
  slug: 'decks-and-dealing',
  learned: [
    'Press {R} over a deck to shuffle it',
    'Choose Peek at the deck to see the cards privately. Others can see that you peeked',
    'Drag a card in the preview to change the deck order for everyone',
    'Right-click a deck, choose Deal a card and select a faction',
    'Hold a number key over a deck to split off that many cards',
    'Hold a card over the deck and press {T} or right-click to pick up another',
  ],
  example:
    'You need six cards for bidding. Hold {6} over the Treachery deck on the left. The top six cards form a separate face-down pile.',
};

export const windowsNotes: ChapterNotes = {
  slug: 'windows',
  learned: [
    'Press {Space} to open the compass',
    'Go left for your hand or twice left for your private side-table',
    'Go right for table chat or twice right for your ally',
    'Go up for your battle plan or down for search',
    'Hover over the question mark beside a panel title for help',
    'Pin a panel to the bottom left or right to keep it open',
    'Drag the top edge of a pinned panel to change its height',
    'Type on the compass to search for a control',
    'Use {H} for your hand, {J} for the side-table, {G} for chat, {F} for your ally and {B} for battle',
  ],
  example:
    'Keep an eye on table chat while sorting your cards. Open your hand with {H} and pin it on the left. Press {G} and pin chat on the right so both stay open when you click the board.',
};

export const yourHandAndSpiceNotes: ChapterNotes = {
  slug: 'your-hand-and-spice',
  learned: [
    'Hover over a deck and press {T} or choose Draw a card from its menu',
    'Press {H} or hold {Space} and tap {←} to open Hand & spice',
    'Hold {Alt} over a card in your hand to read it',
    'Drag cards along the Treachery row to sort your hand',
    'Drag a piece from your hand to the table to play it face down',
    'Hover over a played card and press {F} to reveal it',
    'Choose an amount of spice, then drag it from your reserve onto the table',
  ],
  example:
    'Press {T} four times over the Treachery deck to draw four cards. Drag one from your hand to a clear spot on the table. It lands face down until you hover over it and press {F}.',
};

export const thePrivateSideTableNotes: ChapterNotes = {
  slug: 'the-private-side-table',
  learned: [
    'Pin your hand with {[} or {]} to keep it open beside another panel',
    'Press {J} or hold {Space} and tap {←} twice to open your private side-table',
    'Only you can see the pieces you place there',
    'Drag a piece from your hand onto the felt or right-click it and choose Move to private side-table',
    "Place a counter on a card's track. It stays where you put it",
    'Scroll over the side-table to zoom in on a card',
    'Track Atreides losses in battle. Seven lost troops earn the Kwisatz Haderach',
  ],
  example:
    'Atreides loses one troop in battle. Drag the Battle Loss Counter to space 1 on the Kwisatz Haderach card. After two more losses, move it to space 3 to keep a running total.',
};

export const setupNotes: ChapterNotes = {
  slug: 'setup',
  learned: [
    'Follow the steps in the Setup panel and check the current step in the header',
    'Lock your prediction to add a private card to your hand',
    'Open your hand to find your leaders, alliance card and faction Extras',
    'Gather the tabletop traitors, shuffle with {R} and press Deal 4 beside your faction in the Setup panel',
    'Keep one traitor and drag the other three to the table face down',
    'Gather the leftovers and check your hand before deleting the pile',
    'Press Ready at shared steps and wait for everyone before choosing Next phase',
    'Follow the starting troop placements in the Setup panel',
  ],
  example:
    'As the Bene Gesserit, choose a winner and turn in the Setup panel. Press Lock prediction, then {H} to open your hand. Hold {Alt} over your prediction card to check it in private.',
};

export const phasesAndTurnsNotes: ChapterNotes = {
  slug: 'phases-and-turns',
  learned: [
    'Any player can choose Next phase to advance the game',
    'Use the arrow beside Next phase and choose Previous phase to go back',
    'Each turn starts with Storm and ends with the Mentat Pause',
    'Some phases wait for everyone to press Ready',
    'Listen for the chime and watch for Ready to flash when the table needs you',
    'Hover over the count to see who is ready',
  ],
  example:
    'At the Mentat Pause of turn 1, hover over the Ready count to see who has confirmed. Once everyone is ready, press Next phase. The tracker moves to Storm on turn 2.',
};

export const biddingNotes: ChapterNotes = {
  slug: 'bidding',
  learned: [
    'Click a faction on the bidding disc to start the round there',
    'Press {I} to raise by one spice or {O} to undo a raise from this turn',
    'Press {P} to hand the turn to the next bidder',
    'When everyone else passes, the high bidder pays and draws the card',
    'Between turns, press {P} to turn your faction token face down and sit out',
    'Press {U} to turn your token face up and rejoin the next round',
  ],
  example:
    'Another faction has bid 2 spice. When the disc points to you, press {I} to bid 3 and {P} to pass the turn. If everyone else passes, place 3 spice beside the Emperor token and draw a Treachery card.',
};

export const battleNotes: ChapterNotes = {
  slug: 'battle',
  learned: [
    'Drag the battle marker from the phase tracker onto a contested territory',
    'Claim a side for your faction. The aggressor takes the left',
    'Choose a leader and cards in the Battle plan, then dial the troops you want to commit',
    'Reopen your plan with {B} or use the button below the marker or in your hand',
    'Press Ready for battle to lock your plan. Both plans reveal together',
    'Apply card effects together and select the same winner to end the battle',
    'Click the eye to reveal part of your plan early. You cannot change that part afterward',
  ],
  example:
    'Move two regular Fremen troops into Arrakeen and drag the battle marker there. Claim the left side, choose Otheym and Shield, dial 2 and press Ready for battle. Suppose both leaders survive and nothing else changes the totals. Otheym adds 5 to your 2, beating Atreides 7 to 5. Both players choose "Left won" to end the battle.',
};

export const alliancesAndTalkingNotes: ChapterNotes = {
  slug: 'alliances-and-talking',
  learned: [
    'Click a token on the chat bar to message that player privately',
    'Click the token beside the chat title to read their faction rules',
    'Right-click a faction token to offer an alliance. It starts when they accept',
    'Open Alliances from an incoming offer at the top of the screen',
    'Accepting a new alliance ends your current one',
    'Press {F} or go right twice on the compass to chat with your ally',
    "Right-click your ally's token and choose Break alliance to end it",
  ],
  example:
    'Offer Atreides an alliance and look for the coloured rings under both tokens when they accept. Now accept the Fremen offer. Your alliance with Atreides ends and {F} opens your chat with the Fremen.',
};

export const bringYourOwnPiecesNotes: ChapterNotes = {
  slug: 'bring-your-own-pieces',
  learned: [
    'Press {Space}, type Game box and press {Enter} to find the shared pieces',
    'Drag a piece from the box onto the table face down',
    'Use the + on a shelf to browse that kind of piece in the catalogue',
    'Any player can add a piece. Everyone else sees who added what',
  ],
  example:
    'Open the game box and click the + beside Pointer tokens. Search for HMS, preview it and press Add to the game box. Drag HMS onto the table so anyone can use it.',
};

export const endingAGameNotes: ChapterNotes = {
  slug: 'ending-a-game',
  learned: [
    'Open the Phase panel during the Mentat Pause and choose Determine winner',
    'Check any predictions and agree on the result with the other players',
    'Choose the winner in the Result panel. One player presses Declare to end the game without a vote',
  ],
  example:
    'Suppose Atreides wins alone. At the Mentat Pause, choose Determine winner and check any predictions with the table. Leave Faction selected, choose Atreides and press Declare to record the result.',
};

export const mentatRecallNotes: ChapterNotes = {
  slug: 'mentat-recall',
  learned: [
    'Ask for Mentat recall through Controls. More than half the seated players must agree',
    'Inspect a saved position together without undoing any moves',
    'Use your camera, cursor and pings while the pieces stay frozen',
    'Check your hand, private side-table and spice for that checkpoint',
    'Move the Shared history slider to take everyone to another checkpoint',
    'In Recall chat, press {Enter} to send or {Shift} + {Enter} for a new line',
    'Choose Return to the game to restore your panels and resume play. Recall messages and drafts disappear',
  ],
  example:
    'Check your recalled hand during Storm on turn 1. You have 10 spice and no Treachery cards. Move the Shared history slider to Spice Blow on turn 3 and check again to see 6 spice and two cards.',
};

export const moderationNotes: ChapterNotes = {
  slug: 'moderation',
  learned: [
    'Check Game log for public events and Audit for seats and votes',
    "Open the player's faction details and choose Start removal vote",
    'Look in Seats & spectators for the vote',
    'More than half of all seats must vote Remove',
    'Enough Keep votes end the vote early',
    "Once the seat opens, a seated player can approve a spectator's request to take over",
  ],
  example:
    'The Harkonnen player has stopped responding. Open their faction details and start a removal vote. At a six-player table, four votes to remove the player open the Harkonnen seat for someone else to take over.',
};

/* The lesson route loads just these notes. Practice imports the same text alongside each chapter's tasks. */
export const CHAPTER_NOTES: Readonly<Record<string, ChapterNotes>> = {
  [welcomeNotes.slug]: welcomeNotes,
  [findAGameNotes.slug]: findAGameNotes,
  [createAGameNotes.slug]: createAGameNotes,
  [takeASeatNotes.slug]: takeASeatNotes,
  [draftAndTradeNotes.slug]: draftAndTradeNotes,
  [whatGoesWhereNotes.slug]: whatGoesWhereNotes,
  [lookingAroundNotes.slug]: lookingAroundNotes,
  [movingPiecesNotes.slug]: movingPiecesNotes,
  [decksAndDealingNotes.slug]: decksAndDealingNotes,
  [windowsNotes.slug]: windowsNotes,
  [yourHandAndSpiceNotes.slug]: yourHandAndSpiceNotes,
  [thePrivateSideTableNotes.slug]: thePrivateSideTableNotes,
  [setupNotes.slug]: setupNotes,
  [phasesAndTurnsNotes.slug]: phasesAndTurnsNotes,
  [biddingNotes.slug]: biddingNotes,
  [battleNotes.slug]: battleNotes,
  [alliancesAndTalkingNotes.slug]: alliancesAndTalkingNotes,
  [bringYourOwnPiecesNotes.slug]: bringYourOwnPiecesNotes,
  [endingAGameNotes.slug]: endingAGameNotes,
  [mentatRecallNotes.slug]: mentatRecallNotes,
  [moderationNotes.slug]: moderationNotes,
};
