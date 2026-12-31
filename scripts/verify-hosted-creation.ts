import type { BrowserError, HostedPeer } from './verify-hosted-types.ts';

function creationError(errors: readonly BrowserError[], label: string) {
  const action = /^\[CONVEX A\(playGames:create(?:GeneratedGame|GameWithName)\)\]/u;
  return errors.find((entry) => entry.label === label && action.test(entry.message))?.message;
}

/** A rejected submission stays on the form, so waiting for navigation alone hides the server error (#3236). */
export async function submitGame(
  { page, label }: Pick<HostedPeer, 'page' | 'label'>,
  consoleErrors: readonly BrowserError[],
  expectedRefusal?: string
) {
  const alert = page
    .getByRole('form', { name: 'New game' })
    .getByRole('alert')
    .filter({ hasText: 'Game could not be created' });
  const before = consoleErrors.length;
  await page.getByRole('button', { name: 'Create game', exact: true }).click();
  const controller = new AbortController();
  const { signal } = controller;
  const refusal = await Promise.race([
    page.waitForURL((url) => /^\/play\/(?!create$)[^/]+$/u.test(url.pathname), { signal }),
    alert.innerText({ signal }),
  ]).finally(() => controller.abort());
  if (refusal === undefined) {
    if (expectedRefusal) {
      throw new Error(`The game opened despite the expected refusal "${expectedRefusal}".`);
    }
    return;
  }
  const server = creationError(consoleErrors.slice(before), label);
  const expected = expectedRefusal && refusal.includes(expectedRefusal);
  if (expected && !server) {
    return;
  }
  /* The job summary shows only the first 200 characters. Keep the request id and server error first. */
  throw new Error([`${label} failed to create a game.`, server, refusal].filter(Boolean).join('\n'));
}
