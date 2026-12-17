import assert from 'node:assert/strict';

import { isSpicePiece } from '../src/shared/play/spice.ts';
import { spiceBankSlot } from '../src/shared/play/spiceBank.ts';
import { planarDistance, stackTopHeight } from '../src/shared/play/tableGeometry.ts';
import { TRACKER_DISC_TOP_Y } from '../src/shared/play/tableTrackers.ts';
import type { HostedToolkit } from './verify-hosted-play-browser.ts';
import { required, requireView } from './verify-hosted-types.ts';
import type { HostedPeer, TablePiece } from './verify-hosted-types.ts';

/** Manual spice reserve transfers through the isolated hosted app, with raw recipient frames retained as evidence. */
export async function verifyPrivateSpiceReserves(toolkit: HostedToolkit) {
  const {
    peer,
    enter,
    seated,
    factionOf,
    button,
    converged,
    focus,
    openTab,
    panelOf,
    pinPanel,
    growSlot,
    uncover,
    point,
    coverAt,
    spiceBankShortcut,
    carrySteps,
    capture,
    until,
    passed,
    origin,
  } = toolkit;
  const { a, b, observer } = await seated();
  assert.notEqual(a.context.browser(), b.context.browser());
  assert.notEqual(requireView(a).viewer.userId, requireView(b).viewer.userId);
  /* Setup credits each faction's authored starting spice; every balance below counts from it. */
  const [factionA, factionB] = [factionOf(a).id, factionOf(b).id];
  const startingSpice = required(requireView(a).snapshot.spiceReserve, 'spice reserve').balance;
  assert.ok(startingSpice > 0);
  assert.deepEqual(requireView(a).snapshot.spiceReserve, {
    factionId: factionA,
    balance: startingSpice,
  });
  assert.deepEqual(requireView(b).snapshot.spiceReserve, {
    factionId: factionB,
    balance: startingSpice,
  });
  assert.equal(Object.hasOwn(requireView(observer).snapshot, 'spiceReserve'), false);
  const spices = (who: HostedPeer) => requireView(who).snapshot.table.pieces.filter(isSpicePiece);
  const reserveBalance = (who: HostedPeer) => required(requireView(who).snapshot.spiceReserve, 'spice reserve').balance;
  const withdrawals = (who: HostedPeer) =>
    who.sent.filter((message) => message.type === 'command' && message.action.kind === 'reserve-withdraw');
  const dropPosition: [number, number, number] = [0, 0.18, -1];
  async function act(who: HostedPeer, name: string) {
    await openTab(who, 'Spice');
    await toolkit.act(who, name);
    await converged([a, b, observer]);
  }
  async function stackPoint(who: HostedPeer, stack: TablePiece) {
    return point(who, [stack.position[0], stack.position[1] + stackTopHeight(stack), stack.position[2]]);
  }
  async function collect(who: HostedPeer, stack: TablePiece) {
    await focus(who, 'table');
    const position = await stackPoint(who, stack);
    if (who === b) {
      await who.page.mouse.click(position.x, position.y);
      const keyboardActions = button(who, 'Selected piece actions');
      await keyboardActions.focus();
      await keyboardActions.press('Enter');
    } else {
      await who.page.mouse.click(position.x, position.y, { button: 'right' });
    }
    const action = who.page.getByRole('menuitem', { name: 'Take into spice reserve', exact: true });
    await until(() => action.isEnabled(), 'The stack collection action did not become enabled.');
    const revision = requireView(who).snapshot.revision;
    await action.click();
    await until(() => requireView(who).snapshot.revision > revision, 'Stack collection did not commit.');
    await converged([a, b, observer]);
  }
  async function startWithdrawal(who: HostedPeer, amount: number) {
    await openTab(who, 'Spice');
    await who.page.getByRole('textbox', { name: 'Spice to withdraw' }).fill(String(amount));
    const token = button(who, `Drag ${amount} spice to the table`);
    await token.scrollIntoViewIfNeeded();
    const box = required(await token.boundingBox(), 'spice preview bounds');
    const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await who.page.mouse.move(start.x, start.y);
    await who.page.mouse.down();
    await who.page.mouse.move(start.x + 12, start.y);
    await who.page.locator('[data-carried="true"]').waitFor();
  }
  async function withdraw(who: HostedPeer, amount: number) {
    await focus(who, 'table');
    const balance = reserveBalance(who);
    const existing = new Set(spices(who).map((piece) => piece.id));
    const sentBefore = withdrawals(who).length;
    await startWithdrawal(who, amount);
    const target = await point(who, dropPosition);
    assert.equal(await coverAt(who, target), null, 'The spice drop point must show the board.');
    await who.page.mouse.move(target.x, target.y, { steps: 25 });
    await who.page.mouse.up();
    await until(() => reserveBalance(who) === balance - amount, 'The spice drop did not debit the reserve.');
    await converged([a, b, observer]);
    assert.equal(withdrawals(who).length, sentBefore + 1);
    const command = withdrawals(who).at(-1);
    assert.ok(command?.type === 'command' && command.action.kind === 'reserve-withdraw');
    assert.equal(command.action.amount, amount);
    assert.ok(planarDistance(required(command.action.position, 'chosen spice position'), dropPosition) < 0.05);
    const placed = spices(who).filter((piece) => !existing.has(piece.id));
    assert.equal(placed.length, 1);
    assert.equal(placed[0].items.length, amount);
    assert.ok(planarDistance(placed[0].position, dropPosition) < 0.05, 'Spice must land where the player dropped it.');
  }
  async function verifyCancelledWithdrawals() {
    const before = { balance: reserveBalance(a), pieces: structuredClone(spices(a)), sent: withdrawals(a).length };
    const amount = a.page.getByRole('textbox', { name: 'Spice to withdraw' });
    await amount.fill('1');
    await button(a, 'Drag 1 spice to the table').click();
    assert.equal(withdrawals(a).length, before.sent, 'Clicking the preview must not place spice.');

    await startWithdrawal(a, 1);
    const target = await point(a, dropPosition);
    assert.equal(await coverAt(a, target), null);
    await a.page.mouse.move(target.x, target.y, { steps: 25 });
    await a.page.keyboard.press('Escape');
    await a.page.mouse.up();
    await a.page.locator('[data-carried="true"]').waitFor({ state: 'detached' });
    assert.equal(withdrawals(a).length, before.sent, 'Escape must cancel the withdrawal.');

    await startWithdrawal(a, 1);
    const box = required(await amount.boundingBox(), 'withdrawal amount bounds');
    await a.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 25 });
    await a.page.mouse.up();
    await a.page.locator('[data-carried="true"]').waitFor({ state: 'detached' });
    assert.equal(withdrawals(a).length, before.sent, 'Dropping on the panel must not withdraw spice.');
    assert.equal(reserveBalance(a), before.balance);
    assert.deepEqual(spices(a), before.pieces);
    passed('A click, an Escape-cancelled drag and a drop onto the panel leave the spice reserve and table unchanged');
  }
  const slot = spiceBankSlot();
  await verifyTransfers();
  await verifyTurnBoundaries();
  await verifyDisposal();
  const tab = await verifyReconnect();
  await verifySignOut(tab);

  async function verifyTransfers() {
    await focus(a, 'table');
    await capture(a, 'after-hosted-map-1440x1000');
    await openTab(a, 'Spice');
    await openTab(observer, 'Spice transfers');
    /* No more than the spice reserve holds can be withdrawn. */
    await a.page.getByRole('textbox', { name: 'Spice to withdraw' }).fill(String(startingSpice + 1));
    assert.equal(await button(a, 'Drag 0 spice to the table').isDisabled(), true);
    assert.equal(await observer.page.getByRole('region', { name: 'Spice reserve' }).count(), 0);
    await verifyCancelledWithdrawals();
    await spiceBankShortcut(a, '7');
    await until(() => spices(a).length === 1, 'The Spice Bank did not create spice.');
    await collect(a, spices(a)[0]);
    assert.equal(required(requireView(a).snapshot.spiceReserve, 'spice reserve').balance, startingSpice + 7);
    assert.equal(required(requireView(b).snapshot.spiceReserve, 'spice reserve').balance, startingSpice);
    await withdraw(a, 7);
    assert.equal(required(requireView(a).snapshot.spiceReserve, 'spice reserve').balance, startingSpice);
    assert.equal(spices(a)[0].items.length, 7);
    await collect(b, spices(b)[0]);
    assert.equal(required(requireView(b).snapshot.spiceReserve, 'spice reserve').balance, startingSpice + 7);
    await pinPanel(b, 'Spice', 'left');
    await growSlot(b, 'left');
    await b.page.getByRole('region', { name: 'Spice reserve' }).scrollIntoViewIfNeeded();
    await capture(b, 'after-own-spice-reserve-and-public-transfers');
    await b.page.setViewportSize({ width: 900, height: 1000 });
    await b.page.getByRole('region', { name: 'Spice reserve' }).scrollIntoViewIfNeeded();
    await capture(b, 'after-spice-reserve-900x1000');
    await b.page.emulateMedia({ colorScheme: 'light' });
    await capture(b, 'after-spice-reserve-light-900x1000');
    await b.page.emulateMedia({ colorScheme: 'dark' });
    await b.page.setViewportSize({ width: 1440, height: 1000 });
    await withdraw(b, 3);
  }

  async function verifyTurnBoundaries() {
    const physical = structuredClone(spices(b));
    while (requireView(a).snapshot.phase < 8) {
      const phase = requireView(a).snapshot.phase;
      await act(a, 'Next phase');
      assert.equal(requireView(a).snapshot.phase, phase + 1);
    }
    await act(a, 'Ready');
    await act(b, 'Ready');
    await act(a, 'Next phase');
    assert.equal(requireView(a).snapshot.phase, 9);
    assert.deepEqual(spices(a), physical);
    assert.equal(required(requireView(b).snapshot.spiceReserve, 'spice reserve').balance, startingSpice + 4);
    await act(b, 'Previous phase');
    assert.deepEqual(spices(b), physical);
    assert.equal(required(requireView(b).snapshot.spiceReserve, 'spice reserve').balance, startingSpice + 4);
    passed(
      'Two distinct accounts in two browser processes manually collect and withdraw spice from their starting balances; turn end and revisit leave physical spice and both spice reserves unchanged'
    );
  }

  async function verifyDisposal() {
    await focus(a, 'table');
    const start = await stackPoint(a, spices(a)[0]);
    const target = await point(a, [slot.position[0], TRACKER_DISC_TOP_Y + 0.015, slot.position[2]]);
    await uncover(a, start);
    await uncover(a, target);
    await a.page.mouse.move(start.x, start.y);
    await a.page.mouse.down();
    await a.page.waitForTimeout(350);
    await a.page.mouse.move(target.x, target.y, { steps: carrySteps });
    await a.page.mouse.up();
    await until(
      () => spices(a).length === 0,
      'Dropping spice on the Spice Bank disc did not return it to the Spice Bank.'
    );
    /* B's unchanged spice reserve counts only once B's view holds the disposal (#1481). */
    await converged([a, b, observer]);
    assert.equal(required(requireView(a).snapshot.spiceReserve, 'spice reserve').balance, startingSpice);
    assert.equal(required(requireView(b).snapshot.spiceReserve, 'spice reserve').balance, startingSpice + 4);
    await until(
      () => required(requireView(observer).snapshot.spiceTransfers, 'spiceTransfers')[0].kind === 'disposal',
      'Disposal was not public.'
    );
    assert.equal(required(requireView(observer).snapshot.spiceTransfers, 'spiceTransfers')[0].amount, 3);
    await pinPanel(observer, 'Spice transfers', 'left');
    await growSlot(observer, 'left');
    await observer.page.getByRole('region', { name: 'Public spice transfers' }).scrollIntoViewIfNeeded();
    await capture(observer, 'after-observer-public-transfers');
    passed(
      'Dragging spice onto the Spice Bank disc destroys it without credit; observers see transfer amounts and no spice reserve control'
    );
  }

  async function verifyReconnect() {
    const previousDocumentSocket = b.sockets.at(-1);
    await b.page.goto(`${origin}/play`, { waitUntil: 'domcontentloaded' });
    /* Playwright does not report every socket close after its owning document is replaced. */
    required(previousDocumentSocket, 'previous socket').documentReplaced = true;
    await enter(b);
    assert.deepEqual(requireView(b).snapshot.spiceReserve, {
      factionId: factionB,
      balance: startingSpice + 4,
    });
    const tab = await peer('player-b-tab', b.context);
    await enter(tab);
    assert.deepEqual(requireView(tab).snapshot.spiceReserve, requireView(b).snapshot.spiceReserve);
    /* A Mentat recall the players agree to sends everyone the same public checkpoint with only their own seat's private contents. */
    await openTab(tab, 'Mentat recall');
    await panelOf(tab, 'Mentat recall').getByRole('button', { name: 'Ask the table to recall' }).click();
    await a.page.getByRole('group', { name: 'Mentat recall vote' }).getByRole('button', { name: 'Agree' }).click();
    await until(
      () => tab.rawMessages.some((message) => message.type === 'history'),
      'Reviewed checkpoint did not arrive.'
    );
    await until(
      () => observer.rawMessages.some((message) => message.type === 'history'),
      'Observer was not shown the reviewed checkpoint.'
    );
    for (const [who, factionId] of [
      [a, factionA],
      [b, factionB],
      [tab, factionB],
      [observer, undefined],
    ] as const) {
      inspectFrames(who, factionId);
      const denied = await who.context.request.get(
        who.sockets
          .at(-1)!
          .url.replace(/^ws/, 'http')
          .replace(/socket$/, `private/${factionB}`)
      );
      assert.equal(denied.status(), 403);
      assert.deepEqual(await denied.json(), { error: 'Request refused.' });
    }
    passed(
      'Raw snapshots, compact deltas and historical frames contain only the spice reserve of the recipient faction; observer and guessed HTTP paths expose no spice reserve; reconnect and a second tab restore the current spice reserve'
    );
    /* Return to the game returns every viewer to the live table, where the sign-out step opens the Spice window again. */
    await tab.page
      .getByRole('group', { name: 'Mentat recall in progress' })
      .getByRole('button', { name: 'Return to the game' })
      .click();
    for (const who of [tab, observer]) {
      await until(
        async () => (await who.page.getByRole('group', { name: 'Mentat recall in progress' }).count()) === 0,
        `${who.label} stayed in the Mentat recall.`
      );
      await openTab(who, who === observer ? 'Spice transfers' : 'Spice');
    }
    return tab;
  }

  function inspectFrames(who: HostedPeer, factionId: string | undefined) {
    for (const frame of who.rawMessages) {
      const snapshot = 'snapshot' in frame ? frame.snapshot : undefined;
      assert.equal(JSON.stringify(frame).includes('spiceReserves'), false);
      if (snapshot?.spiceReserve) {
        assert.equal(required(snapshot.spiceReserve, 'spice reserve').factionId, factionId);
        assert.deepEqual(
          Object.keys(snapshot.spiceReserve).sort((left, right) => left.localeCompare(right)),
          ['balance', 'factionId']
        );
      }
      if (!factionId && snapshot) {
        assert.equal(Object.hasOwn(snapshot, 'spiceReserve'), false);
      }
      for (const transfer of snapshot?.spiceTransfers ?? ('entries' in frame ? frame.entries : []) ?? []) {
        assert.equal(Object.hasOwn(transfer, 'balance'), false);
        assert.equal(Object.hasOwn(transfer, 'userId'), false);
      }
    }
  }

  async function verifySignOut(tab: HostedPeer) {
    /* Both tabs show the spice reserve first, so its disappearance below is the sign-out's doing, not a hidden tab's. */
    await openTab(b, 'Spice');
    await openTab(tab, 'Spice');
    await b.page.getByRole('region', { name: 'Spice reserve' }).waitFor();
    await tab.page.getByRole('region', { name: 'Spice reserve' }).waitFor();
    /* The other two leave the camera and the panel where a freshly mounted table would not put them: Spice is never the first tab (#1418). */
    const others = [a, observer];
    for (const who of others) {
      await focus(who, 'bottom');
      await openTab(who, who === observer ? 'Spice transfers' : 'Spice');
    }
    const tables = await Promise.all(
      others.map((who: HostedPeer) => who.page.locator('.dune-play-shell canvas').elementHandle())
    );
    const signedOutFrom = [b.rawMessages.length, tab.rawMessages.length];
    const othersFrom = others.map((who: HostedPeer) => who.rawMessages.length);
    /* Only the sockets open before sign-out must close: the pages reconnect as signed-out watchers right after. */
    const signedInSockets = [b, tab].flatMap((who: HostedPeer) => [...who.sockets]);
    const accountPage = await b.context.newPage();
    await accountPage.goto(`${origin}/play`, { waitUntil: 'domcontentloaded' });
    await accountPage.getByRole('heading', { name: 'Play Dune!' }).waitFor();
    await accountPage.locator('[data-app-band] button[aria-haspopup="menu"]').last().click();
    await accountPage.getByRole('menuitem', { name: 'Sign out', exact: true }).click();
    await until(
      () => signedInSockets.every((socket) => socket.closed || socket.documentReplaced),
      'Sign-out did not close both sockets.'
    );
    await until(
      async () =>
        (await b.page.getByRole('region', { name: 'Spice reserve' }).count()) === 0 &&
        (await tab.page.getByRole('region', { name: 'Spice reserve' }).count()) === 0,
      'Signed-out spice reserve remained visible.'
    );
    const counts = [b.rawMessages.length, tab.rawMessages.length];
    await focus(a, 'table');
    await spiceBankShortcut(a, '2');
    await until(() => spices(a).length === 1, 'Post-sign-out Spice Bank spawn did not commit.');
    /* Signed-out tabs may go on watching as guests (Norbert, 2026-12-14), so public fanout can reach them, but never a spice reserve. */
    for (const [index, who] of [b, tab].entries()) {
      for (const message of who.rawMessages.slice(counts[index])) {
        assert.equal(
          JSON.stringify(message).includes('"spiceReserve"'),
          false,
          `${who.label} saw a spice reserve signed out.`
        );
      }
    }
    await converged([a, observer]);
    for (const [index, who] of others.entries()) {
      const paused = who.rawMessages.slice(othersFrom[index]).filter((message) => message.type === 'admission');
      assert.deepEqual(paused, [], `The sign-out paused ${who.label}.`);
      assert.equal(
        await tables[index].evaluate((canvas) => canvas.isConnected),
        true,
        `${who.label}'s table remounted.`
      );
      assert.equal(
        await panelOf(who, who === observer ? 'Spice transfers' : 'Spice').count(),
        1,
        `${who.label} lost the Spice window.`
      );
    }
    /* Player A's own press above moved A's camera; the observer's stays where it was put. */
    assert.equal(
      await observer.page.locator('.dune-play-shell').evaluate((shell) => shell.dataset.cameraPlace),
      'bottom'
    );
    /* When B's pages close their own sockets before the Worker refuses them, the room never checks accounts and this run proves less. */
    const workerRefusedSignOut = [b, tab].some((who, index) =>
      who.rawMessages
        .slice(signedOutFrom[index])
        .some((message) => message.type === 'admission' && message.status === 'denied')
    );
    passed(
      'Real sign-out removes the spice reserve in every tab and fences subsequent private fanout; the other players keep their table, camera and panel',
      { workerRefusedSignOut }
    );
  }
}
