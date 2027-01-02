import assert from 'node:assert/strict';

import type { Page } from 'playwright';

import { phaseAt } from '../src/shared/play/phases.ts';
import { describeResult } from '../src/shared/play/result.ts';
import type { HostedToolkit } from './verify-hosted-play-browser.ts';
import { required, requireView } from './verify-hosted-types.ts';
import type { HostedPeer } from './verify-hosted-types.ts';

/*
 * A fresh connection may have to outlast a stalled local Worker: one CI run held every request for 12 s, so the first socket missed the client's 5 s view wait and the retry opened only after `until`'s default 15 s had passed.
 * 30 s covers that stall, one pending timeout and one retry, and the product's own retry stays what is being tested.
 */
export const FRESH_CONNECTION_TIMEOUT_MS = 30_000;

/**
 * A real game played to a declared result and continued, through ordinary browser controls.
 * The native journeys prove the rules.
 * This flow proves the lobby, the Result window and Continue playing in signed-in browsers.
 */
export async function verifyResults({
  seated,
  factionOf,
  spectator,
  button,
  act,
  converged,
  openTab,
  panelOf,
  capture,
  until,
  passed,
  origin,
  currentGameSlug,
}: HostedToolkit) {
  const { a, b, observer } = await seated();
  const everyone: HostedPeer[] = [a, b, observer];
  const stage = (who: HostedPeer) => requireView(who).snapshot.stage;
  /* The end of the game opens the Result window once for everyone; the finished result also heads the phase chip. */
  const bar = (who: HostedPeer) => panelOf(who, 'Result');
  const header = (who: HostedPeer) => who.page.locator('.seated-header');
  const winner = factionOf(a);
  const gamePath = new URL(a.page.url()).pathname;
  assert.equal(gamePath, `/play/${currentGameSlug()}`);

  for (const who of everyone) {
    await openTab(who, 'Phase');
  }
  /* Determine winner is offered only during Mentat Pause, where the turn's phases end. */
  while (phaseAt(requireView(a).snapshot.phase).id !== 'mentat-pause') {
    assert.equal(await button(a, 'Determine winner').count(), 0);
    await act(a, 'Next phase');
  }
  await converged(everyone);
  await button(a, 'Determine winner').waitFor();
  await button(b, 'Determine winner').waitFor();
  assert.equal(await button(observer, 'Determine winner').count(), 0);
  passed('Determine winner appears for both players at Mentat Pause and never for a spectator');

  await act(a, 'Determine winner');
  await converged(everyone);
  assert.equal(requireView(a).snapshot.ending?.by.seat, requireView(a).viewer.viewerSeat);
  const declared = bar(a);
  await declared.getByText('Declare the result', { exact: true }).waitFor();
  const name = required(requireView(a).snapshot.ending, 'ending').by.name;
  for (const who of [b, observer]) {
    await bar(who).getByText(`${name} is determining the winner`, { exact: true }).waitFor();
    assert.equal(await bar(who).getByRole('button', { name: 'Declare', exact: true }).count(), 0);
  }
  assert.equal(await button(b, 'Determine winner').count(), 0);
  assert.equal(await declared.getByRole('button', { name: 'Declare', exact: true }).isDisabled(), true);
  await capture(a, 'after-declare-result-tab-1440x1000');
  passed('Opening the sequence opens the Result window: Declare for its player, their name for everyone else');

  await declared.getByRole('combobox', { name: 'Winning faction', exact: true }).click();
  await a.page.getByRole('option', { name: winner.name, exact: true }).click();
  await act(a, 'Declare');
  await until(
    () => everyone.every((who: HostedPeer) => stage(who) === 'finished'),
    'The declared result did not finish the game.'
  );
  await converged(everyone);
  const result = required(requireView(a).snapshot.result, 'game result');
  assert.equal(result.kind, 'faction');
  assert.deepEqual(result.factionIds, [winner.id]);
  const title = describeResult('faction', [winner.name]);
  for (const who of everyone) {
    await bar(who).getByText(title, { exact: true }).waitFor();
    await bar(who).getByText(`Declared by ${name}.`).waitFor();
  }
  for (const who of everyone) {
    await header(who).getByText(title, { exact: true }).waitFor();
  }
  /* Continue playing sits in the header where Next phase did. */
  await header(a).getByRole('button', { name: 'Continue playing', exact: true }).waitFor();
  await header(b).getByRole('button', { name: 'Continue playing', exact: true }).waitFor();
  assert.equal(await observer.page.getByRole('button', { name: 'Continue playing', exact: true }).count(), 0);
  await bar(observer)
    .getByText(/The table stays as it was\.$/u)
    .waitFor();
  assert.equal(requireView(observer).viewer.viewerSeat, spectator);
  await capture(b, 'after-finished-1440x1000');
  passed('Declaring a faction finishes the game for every panel; players may continue and the spectator may not');

  /* A reload re-admits into the finished game from the room's stored state, not from anything the page kept. */
  const reloadedFrom = requireView(b).viewer.connectionId;
  await b.page.reload({ waitUntil: 'domcontentloaded' });
  await until(
    () => requireView(b).viewer.connectionId !== reloadedFrom,
    'The reload did not get a fresh connection.',
    FRESH_CONNECTION_TIMEOUT_MS
  );
  await b.page.locator('[data-connection="authorized"]').waitFor();
  assert.equal(stage(b), 'finished');
  await bar(b).getByText(title, { exact: true }).waitFor();
  /* The reloaded table opens the Result window alone, so Phase is opened again for the checks after Continue playing. */
  await openTab(b, 'Phase');
  passed('A reloaded player re-enters the finished game with its declared result');

  /* The lobby shows one view at a time: its toolbar picks Ongoing, Yours or Finished, and each game is a card holding its Open link. */
  const lobbyCard = (page: Page) =>
    page
      .getByRole('list', { name: 'Games' })
      .getByRole('listitem')
      .filter({ has: page.locator(`a[href="${gamePath}"]`) });
  const showGames = async (page: Page, view: string) => {
    await page.locator('input[aria-label="Show games"]:visible').first().click();
    await page.getByRole('option', { name: new RegExp(`^${view}`) }).click();
  };
  const observerLeft = requireView(observer).viewer.connectionId;
  await observer.page.goto(`${origin}/play`, { waitUntil: 'domcontentloaded' });
  await observer.page.getByRole('heading', { name: 'Play Dune!' }).waitFor();
  await showGames(observer.page, 'Finished');
  await lobbyCard(observer.page).getByText(`${winner.name} won`).waitFor({ timeout: 20_000 });
  assert.equal(await lobbyCard(observer.page).getByRole('link').getAttribute('href'), gamePath);
  await capture(observer, 'after-lobby-past-1440x1000');
  await showGames(observer.page, 'Ongoing');
  /* The Finished list can still be on screen right after the choice, so the card is waited out rather than counted at once. */
  await lobbyCard(observer.page).waitFor({ state: 'detached', timeout: 20_000 });
  passed('The lobby lists the finished game under Finished with its winner, and not under Ongoing');

  await act(b, 'Continue playing');
  await until(() => [a, b].every((who: HostedPeer) => stage(who) === 'play'), 'Continue playing did not resume play.');
  await converged([a, b]);
  assert.equal(requireView(a).snapshot.result ?? null, null);
  assert.equal(phaseAt(requireView(a).snapshot.phase).id, 'mentat-pause');
  for (const who of [a, b]) {
    assert.equal(await header(who).getByText(title, { exact: true }).count(), 0);
    /* The Result window goes with the result; Phase is opened again so the check does not depend on what is left open. */
    await openTab(who, 'Phase');
    await button(who, 'Determine winner').waitFor();
  }
  passed('Continue playing drops the result and resumes the same turn at Mentat Pause');

  /* The observer's lobby still shows Ongoing, so the game returns to it live, without its result. */
  await lobbyCard(observer.page).waitFor({ timeout: 20_000 });
  assert.equal(await lobbyCard(observer.page).getByText(`${winner.name} won`).count(), 0);
  /* The observer still holds the finished game's frames, so its return waits for a fresh connection before reading the stage. */
  await lobbyCard(observer.page).getByRole('link').click();
  await until(
    () => requireView(observer).viewer.connectionId !== observerLeft,
    'The observer did not get a fresh connection.',
    FRESH_CONNECTION_TIMEOUT_MS
  );
  await observer.page.locator('[data-connection="authorized"]').waitFor();
  assert.equal(stage(observer), 'play');
  await observer.page.getByRole('group', { name: 'Table view' }).waitFor();
  await capture(observer, 'after-continue-1440x1000');
  passed('The continued game moves back to Ongoing in the lobby and opens in play');
}
