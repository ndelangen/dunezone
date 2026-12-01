import { testingPreview } from '@sb/preview';
import { finishTransitions, waitForFrame } from '@sb/storyWaits';
import { expect, userEvent, within } from 'storybook/test';

import { setChatNotices } from '../../../play/notices/chatNotices';
import { factionTokenSpot } from '../../../play/notices/noticeEvents';
import { panelNamed, unpinPanel } from './controls.stories.fixture';
import { gameMeta } from './game.stories.fixture';
import {
  askViewer,
  biddingReachesViewer,
  liveSnapshot,
  movementReachesViewer,
  otherFactions,
  ownPiecesSpot,
  ownPiecesTerritory,
  recordLooks,
  lastLook,
  toastName,
  pingFromOtherSeat,
  writeToViewer,
  changeTable,
  holdNotices,
  noticeLog,
  noticesListening,
  noticeSetup,
  otherSeat,
  ownFaction,
  payViewer,
  tableShown,
  loadIntoBox,
  noticeViewerSeat,
  otherSeatAt,
  requestOpenSeat,
  startRemovalVote,
  vacateSeat,
} from './softNotices.stories.fixture';

/* What raises a soft notification for the viewer (#2981), and what clicking one opens. */
const meta = testingPreview.meta({
  ...gameMeta,
  title: 'Play/Soft notifications',
  loaders: [
    async () => {
      await import('../../../play/table/HostedTable');
    },
  ],
  decorators: [...gameMeta.decorators, holdNotices],
  beforeEach: noticeSetup(),
});

/* Another faction pays the viewer: a toast names who and how much, and nothing glows, since it is not their turn. */
export const PaidByAnotherFaction = meta.story({
  play: async ({ canvasElement }) => {
    const page = await tableShown(canvasElement);
    let giver = '';
    changeTable((snapshot) => {
      giver = payViewer(snapshot);
    });
    const { log, glowing } = noticeLog(page);
    const toast = await waitForFrame(() => log.getByRole('button', { name: `${giver} paid you 3 spice` }));
    await expect(finishTransitions(toast)).toBeVisible();
    await expect(glowing()).toBe(false);
  },
});

/* Spice paid during setup toasts as well, though setup has no turns to announce. */
export const PaidDuringSetup = meta.story({
  beforeEach: noticeSetup((snapshot) => {
    snapshot.stage = 'setup';
  }),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await page.findByRole('log', { name: 'Notifications' }, { timeout: 30_000 });
    let giver = '';
    changeTable((snapshot) => {
      giver = payViewer(snapshot);
    });
    const { log } = noticeLog(page);
    const toast = await waitForFrame(() => log.getByRole('button', { name: `${giver} paid you 3 spice` }));
    await expect(finishTransitions(toast)).toBeVisible();
  },
});

/* Clicking a spice toast opens the Logs Panel at the spice transfers, which record the payment. */
export const SpiceToastOpensLogsAtTransfers = meta.story({
  play: async ({ canvasElement }) => {
    const page = await tableShown(canvasElement);
    let giver = '';
    changeTable((snapshot) => {
      giver = payViewer(snapshot);
    });
    const { log } = noticeLog(page);
    await userEvent.click(await waitForFrame(() => log.getByRole('button', { name: `${giver} paid you 3 spice` })));
    const logs = within(await page.findByRole('group', { name: 'Logs' }));
    await expect(await logs.findByRole('tab', { name: 'Spice transfers' })).toHaveAttribute('aria-selected', 'true');
    await expect(await logs.findByRole('region', { name: 'Public spice transfers' })).toBeVisible();
  },
});

/* An alliance offer to the viewer toasts, and clicking it opens the Alliances panel, where the offer is answered. */
export const AllianceOfferOpensAlliances = meta.story({
  play: async ({ canvasElement }) => {
    const page = await tableShown(canvasElement);
    let from = '';
    changeTable((snapshot) => {
      const other = otherSeat(snapshot);
      from = other.faction.name;
      snapshot.alliances = {
        groups: [],
        offers: [{ from: other.faction.id, to: ownFaction(snapshot).id, at: snapshot.revision, id: 0 }],
      };
    });
    const { log } = noticeLog(page);
    await userEvent.click(
      await waitForFrame(() => log.getByRole('button', { name: `${from} offers you an alliance` }))
    );
    await expect(await page.findByText('Offers you an alliance')).toBeVisible();
    await expect(log.queryByRole('button', { name: `${from} offers you an alliance` })).toBeNull();
  },
});

/*
 * A page that joins while it is already the viewer's turn raises nothing: only what happens while it watches is news.
 * A payment after joining shows the notices are raised, so the missing turn toast is not just one that has yet to arrive.
 */
export const JoiningRaisesNothing = meta.story({
  beforeEach: noticeSetup(biddingReachesViewer),
  play: async ({ canvasElement }) => {
    const page = await tableShown(canvasElement);
    let giver = '';
    changeTable((snapshot) => {
      giver = payViewer(snapshot);
    });
    const { log, glowing } = noticeLog(page);
    await waitForFrame(() => log.getByRole('button', { name: `${giver} paid you 3 spice` }));
    await expect(log.queryByRole('button', { name: /Your turn to bid/ })).toBeNull();
    await expect(glowing()).toBe(false);
  },
});

/* The viewer's turn passing to another faction takes its toast with it, so a stale "Your turn" never lingers. */
export const PassedTurnLeaves = meta.story({
  play: async ({ canvasElement }) => {
    const page = await tableShown(canvasElement);
    changeTable(biddingReachesViewer);
    const { log } = noticeLog(page);
    await waitForFrame(() => log.getByRole('button', { name: /Your turn to bid/ }));
    changeTable((snapshot) => {
      snapshot.bidding = { ...snapshot.bidding!, turn: otherSeat(snapshot).faction.id };
    });
    await waitForFrame(() => expect(log.queryByRole('button', { name: /Your turn to bid/ })).toBeNull());
  },
});

/* The viewer claims their side of a battle first; the opponent claiming the other side makes it ready, and that is their turn. */
export const OpponentCompletesBattle = meta.story({
  beforeEach: noticeSetup((snapshot) => {
    snapshot.battle = {
      id: 'notice-battle',
      anchor: [1.32, 0.18, -2.94],
      territory: 'Arrakeen',
      territoryId: 'arrakeen',
      stage: 'preparing',
      sides: [{ factionId: ownFaction(snapshot).id, ready: false, choice: null }, null],
      deadline: null,
    };
  }),
  play: async ({ canvasElement }) => {
    const page = await tableShown(canvasElement);
    changeTable((snapshot) => {
      const sides = snapshot.battle!.sides;
      snapshot.battle = {
        ...snapshot.battle!,
        sides: [sides[0], { factionId: otherSeat(snapshot).faction.id, ready: false, choice: null }],
      };
    });
    const { log } = noticeLog(page);
    const toast = await waitForFrame(() => log.getByRole('button', { name: 'Your battle in Arrakeen is up' }));
    await expect(finishTransitions(toast)).toBeVisible();
  },
});

/* A mention's toast opens the table chat, where the message is answered. */
export const MentionOpensTableChat = meta.story({
  play: async ({ canvasElement }) => {
    const page = await tableShown(canvasElement);
    const snapshot = liveSnapshot();
    const [asker] = otherFactions(snapshot);
    await writeToViewer(asker!.id, askViewer(snapshot));
    const { log } = noticeLog(page);
    await userEvent.click(
      await waitForFrame(() => log.getByRole('button', { name: new RegExp(`${asker!.name} mentioned you`) }))
    );
    await expect(await page.findByRole('textbox', { name: 'Message' })).toBeVisible();
  },
});

/* A table chat message that names another faction is not about the viewer, so it raises nothing; a payment after it shows notices still arrive. */
export const OtherMentionRaisesNothing = meta.story({
  play: async ({ canvasElement }) => {
    const page = await tableShown(canvasElement);
    const [asker, other] = otherFactions(liveSnapshot());
    await writeToViewer(asker!.id, `@${other!.name} your turn to pay up.`);
    let giver = '';
    changeTable((snapshot) => {
      giver = payViewer(snapshot);
    });
    const { log } = noticeLog(page);
    await waitForFrame(() => log.getByRole('button', { name: `${giver} paid you 3 spice` }));
    await expect(log.queryByRole('button', { name: /mentioned you/ })).toBeNull();
  },
});

/* With chat notifications turned off in the game menu, a private message raises nothing; a payment after it shows notices still arrive. */
export const ChatNotificationsOff = meta.story({
  beforeEach: () => {
    setChatNotices(false);
    return () => setChatNotices(true);
  },
  play: async ({ canvasElement }) => {
    const page = await tableShown(canvasElement);
    const [, writer] = otherFactions(liveSnapshot());
    await writeToViewer(writer!.id, 'Want to team up against the Emperor this turn?', writer!.id);
    let giver = '';
    changeTable((snapshot) => {
      giver = payViewer(snapshot);
    });
    const { log } = noticeLog(page);
    await waitForFrame(() => log.getByRole('button', { name: `${giver} paid you 3 spice` }));
    await expect(log.queryByRole('button', { name: /wrote to you/ })).toBeNull();
    /* Turning them back on brings no late notice for what arrived while they were off. */
    setChatNotices(true);
    await noticesListening();
    await expect(log.queryByRole('button', { name: /wrote to you/ })).toBeNull();
  },
});

/* A ping away from the viewer's pieces is not about them, so it raises nothing; a payment after it shows notices still arrive. */
export const PingElsewhereRaisesNothing = meta.story({
  play: async ({ canvasElement }) => {
    const page = await tableShown(canvasElement);
    /* The polar sink, in the board's middle, where the story table has no pieces of the viewer's. */
    await pingFromOtherSeat([0, 0.02, 0]);
    let giver = '';
    changeTable((snapshot) => {
      giver = payViewer(snapshot);
    });
    const { log } = noticeLog(page);
    await waitForFrame(() => log.getByRole('button', { name: `${giver} paid you 3 spice` }));
    await expect(log.queryByRole('button', { name: /pinged/ })).toBeNull();
  },
});

/* Another faction writes to the viewer in their private chat: a toast says who, with the message under it, and opens that chat. */
export const PrivateMessage = meta.story({
  play: async ({ canvasElement }) => {
    const page = await tableShown(canvasElement);
    const [, writer] = otherFactions(liveSnapshot());
    const words = 'Want to team up against the Emperor this turn?';
    await writeToViewer(writer!.id, words, writer!.id);
    const { log } = noticeLog(page);
    const toast = await waitForFrame(() =>
      log.getByRole('button', { name: toastName(`${writer!.name} wrote to you`, words) })
    );
    await userEvent.click(toast);
    await expect(await page.findByRole('textbox', { name: 'Message' })).toBeVisible();
  },
});

/* Another player pings the viewer's own pieces: a toast names who, and the territory; clicking it asks the camera to look where the ping landed. */
export const PingOnYourPieces = meta.story({
  decorators: [recordLooks],
  play: async ({ canvasElement }) => {
    const page = await tableShown(canvasElement);
    const snapshot = liveSnapshot();
    const spot = ownPiecesSpot(snapshot);
    const pinger = await pingFromOtherSeat(spot);
    const { log } = noticeLog(page);
    const toast = await waitForFrame(() =>
      log.getByRole('button', { name: toastName(`${pinger} pinged your pieces in ${ownPiecesTerritory(snapshot)}`) })
    );
    await userEvent.click(toast);
    await expect(lastLook()).toEqual(spot);
  },
});

/* Shipment and Movement reaches the viewer: clicking their turn's toast asks the camera to look at their faction token. */
export const ShipToastLooksAtToken = meta.story({
  decorators: [recordLooks],
  play: async ({ canvasElement }) => {
    const page = await tableShown(canvasElement);
    changeTable(movementReachesViewer);
    const { log } = noticeLog(page);
    await userEvent.click(await waitForFrame(() => log.getByRole('button', { name: /Your turn to ship and move/ })));
    const snapshot = liveSnapshot();
    await expect(lastLook()).toEqual(factionTokenSpot(snapshot, ownFaction(snapshot).id));
    await expect(lastLook()).toBeDefined();
  },
});

/* Chats stay open once the game is finished, and a mention there still toasts. */
export const MentionAfterTheGame = meta.story({
  beforeEach: noticeSetup((snapshot) => {
    snapshot.stage = 'finished';
  }),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await page.findByRole('log', { name: 'Notifications' }, { timeout: 30_000 });
    const snapshot = liveSnapshot();
    const [asker] = otherFactions(snapshot);
    await writeToViewer(asker!.id, askViewer(snapshot));
    const { log } = noticeLog(page);
    const toast = await waitForFrame(() =>
      log.getByRole('button', { name: toastName(`${asker!.name} mentioned you`, askViewer(snapshot)) })
    );
    await expect(finishTransitions(toast)).toBeVisible();
  },
});

/* Another player loads into the game box (#3052): every other player gets a toast naming who added what, and clicking it opens the game box. */
export const GameBoxAdditionOpensGameBox = meta.story({
  play: async ({ canvasElement }) => {
    const page = await tableShown(canvasElement);
    let adder = '';
    changeTable((snapshot) => {
      const other = otherSeatAt(snapshot);
      adder = other.faction;
      loadIntoBox(snapshot, other.seat, 'HMS');
    });
    const { log } = noticeLog(page);
    await userEvent.click(
      await waitForFrame(() => log.getByRole('button', { name: `${adder} added HMS to the game box` }))
    );
    await waitForFrame(() => expect(panelNamed(page, 'Game box')).not.toBeNull());
  },
});

/* The player who loaded it is not told what they just did: a payment after it shows the notices are raised. */
export const OwnGameBoxAdditionRaisesNothing = meta.story({
  play: async ({ canvasElement }) => {
    const page = await tableShown(canvasElement);
    let giver = '';
    changeTable((snapshot) => loadIntoBox(snapshot, noticeViewerSeat, 'HMS'));
    changeTable((snapshot) => {
      giver = payViewer(snapshot);
    });
    const { log } = noticeLog(page);
    await waitForFrame(() => log.getByRole('button', { name: `${giver} paid you 3 spice` }));
    await expect(log.queryByRole('button', { name: /added HMS to the game box/ })).toBeNull();
  },
});

const SEATS = 'Seats & spectators';

/* A pinned panel is remembered from one story to the next, so each story that watches Seats & spectators open starts with it closed. */
async function seatsClosed(page: Awaited<ReturnType<typeof tableShown>>) {
  if (panelNamed(page, SEATS)) {
    await unpinPanel(page, SEATS);
  }
}

/* A spectator asks for a seat (#3053): every seated player gets a toast, and Seats & spectators opens by itself, with the request and its Approve. */
export const SeatRequestOpensSeats = meta.story({
  beforeEach: noticeSetup((snapshot) => {
    vacateSeat(snapshot);
  }),
  play: async ({ canvasElement }) => {
    const page = await tableShown(canvasElement);
    await seatsClosed(page);
    changeTable((snapshot) => requestOpenSeat(snapshot, 'IHasPinecone'));
    const { log } = noticeLog(page);
    const toast = await waitForFrame(() => log.getByRole('button', { name: 'IHasPinecone asks to sit at the table' }));
    await expect(finishTransitions(toast)).toBeVisible();
    const seats = await waitForFrame(() => panelNamed(page, SEATS) ?? Promise.reject(new Error('Closed.')));
    await expect(within(seats).getByRole('button', { name: 'Approve IHasPinecone' })).toBeVisible();
  },
});

/* A vote to remove a player starts (#3053): every seated player gets a toast naming the player, and Seats & spectators opens by itself, with the vote. */
export const RemovalVoteOpensSeats = meta.story({
  play: async ({ canvasElement }) => {
    const page = await tableShown(canvasElement);
    await seatsClosed(page);
    let removed = '';
    changeTable((snapshot) => {
      removed = startRemovalVote(snapshot, otherSeatAt(snapshot, 1).seat, otherSeatAt(snapshot, 0).seat);
    });
    const { log } = noticeLog(page);
    const toast = await waitForFrame(() =>
      log.getByRole('button', { name: `A vote to remove ${removed} has started` })
    );
    await expect(finishTransitions(toast)).toBeVisible();
    const seats = await waitForFrame(() => panelNamed(page, SEATS) ?? Promise.reject(new Error('Closed.')));
    await expect(within(seats).getByRole('region', { name: 'Removal votes' })).toBeVisible();
  },
});

/* The Panel opens once for each vote: closed, it stays closed while the same vote goes on, and its toast goes when the vote is decided. */
export const ClosedSeatsStaysClosed = meta.story({
  play: async ({ canvasElement }) => {
    const page = await tableShown(canvasElement);
    await seatsClosed(page);
    let removed = '';
    changeTable((snapshot) => {
      removed = startRemovalVote(snapshot, otherSeatAt(snapshot, 1).seat, otherSeatAt(snapshot, 0).seat);
    });
    await unpinPanel(page, SEATS);
    /* Another player votes: the same vote, so nothing opens again. */
    changeTable((snapshot) => {
      const ballot = snapshot.removalVotes![0]!.ballots.find((entry) => entry.choice === null)!;
      ballot.choice = 'keep';
    });
    let giver = '';
    changeTable((snapshot) => {
      giver = payViewer(snapshot);
    });
    const { log } = noticeLog(page);
    await waitForFrame(() => log.getByRole('button', { name: `${giver} paid you 3 spice` }));
    await expect(panelNamed(page, SEATS)).toBeNull();
    await expect(log.getByRole('button', { name: `A vote to remove ${removed} has started` })).toBeVisible();
    changeTable((snapshot) => {
      snapshot.removalVotes = [];
    });
    await waitForFrame(() =>
      expect(log.queryByRole('button', { name: `A vote to remove ${removed} has started` })).toBeNull()
    );
  },
});

/* The player who starts a vote gets the Panel like everyone else, but no toast for what they just did. */
export const OwnRemovalVoteRaisesNoToast = meta.story({
  play: async ({ canvasElement }) => {
    const page = await tableShown(canvasElement);
    await seatsClosed(page);
    changeTable((snapshot) => {
      startRemovalVote(snapshot, otherSeatAt(snapshot, 1).seat, noticeViewerSeat);
    });
    await waitForFrame(() => expect(panelNamed(page, SEATS)).not.toBeNull());
    const { log } = noticeLog(page);
    await expect(log.queryByRole('button', { name: /A vote to remove/ })).toBeNull();
  },
});
