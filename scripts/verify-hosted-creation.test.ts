import { chromium } from 'playwright';
import type { Browser } from 'playwright';
import { afterAll, beforeAll, expect, onTestFinished, test } from 'vite-plus/test';

import { submitGame } from './verify-hosted-creation.ts';
import type { BrowserError } from './verify-hosted-types.ts';

let browser: Browser;
beforeAll(async () => {
  browser = await chromium.launch({ headless: true });
});
/* Chromium can take 30 s to exit on a loaded Mac. */
afterAll(() => browser?.close(), 65_000);

async function fixture(submit: string) {
  const page = await browser.newPage();
  onTestFinished(() => page.close());
  const label = 'player-a';
  const consoleErrors: BrowserError[] = [];
  page.on('console', (entry) => {
    if (entry.type() === 'error') {
      consoleErrors.push({ label, message: entry.text() });
    }
  });
  await page.route('**/play/create', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<form aria-label="New game"><button>Create game</button></form>
        <script>
          const form = document.querySelector('form');
          function refuse(reason) {
            form.insertAdjacentHTML('beforeend', '<div role="alert">Game could not be created<p>' + reason + '</p></div>');
          }
          form.onsubmit = (event) => {
            event.preventDefault();
            ${submit}
          };
        </script>`,
    })
  );
  await page.goto('http://127.0.0.1:8787/play/create');
  return { page, label, consoleErrors };
}

/* The console and form on the failed WebGPU run in #3236. */
const timedOut =
  '[CONVEX A(playGames:createGeneratedGame)] [Request ID: 20c1be5a35962c6c] Server Error\nUncaught Error: Function execution timed out (maximum duration: 3s)';

test('a failed creation reports the server error and the form message while still on the create page', async () => {
  const who = await fixture(
    `console.error(${JSON.stringify(timedOut)}); refuse("The game could not be created. Try again.");`
  );
  const attempt = submitGame(who, who.consoleErrors);
  await expect(attempt).rejects.toThrow(timedOut);
  await expect(attempt).rejects.toThrow('The game could not be created. Try again.');
  expect(who.consoleErrors).toEqual([{ label: who.label, message: timedOut }]);
});

test('a refusal without a server exception reports just this attempt', async () => {
  const who = await fixture(
    'console.error("[CONVEX Q(playCatalogue:rulesetSupply)] unrelated"); refuse("That ruleset cannot start a game right now.");'
  );
  who.consoleErrors.push({ label: who.label, message: timedOut });
  who.page.on('console', () => who.consoleErrors.push({ label: 'player-b', message: timedOut }));
  const attempt = submitGame(who, who.consoleErrors);
  await expect(attempt).rejects.toThrow('That ruleset cannot start a game right now.');
  await expect(attempt).rejects.not.toThrow('CONVEX');
  expect(who.consoleErrors).toContainEqual({ label: 'player-b', message: timedOut });
});

test('the regular flow accepts the expected name refusal but still reports a failed name check', async () => {
  const expected = 'Choose a game name without profanity.';
  const who = await fixture(`refuse("${expected} Your other choices are still here.");`);
  await submitGame(who, who.consoleErrors, expected);
  const failure = timedOut.replace('createGeneratedGame', 'createGameWithName');
  const other = await fixture(
    `console.error(${JSON.stringify(failure)}); refuse("The game could not be created. Try again.");`
  );
  await expect(submitGame(other, other.consoleErrors, expected)).rejects.toThrow(failure);
});

test('a successful creation reaches the game address', async () => {
  const who = await fixture('history.pushState(null, "", "/play/picnic");');
  await submitGame(who, who.consoleErrors);
  expect(new URL(who.page.url()).pathname).toBe('/play/picnic');
});
