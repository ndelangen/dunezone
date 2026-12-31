import type { HostedPeer } from './verify-hosted-types.ts';

/* A rejected submission stays on the form, so waiting for navigation alone hides the server error (#3236). */
export async function submitGame(
  { page, label }: Pick<HostedPeer, 'page' | 'label'>,
  consoleErrors: readonly { label: string; message: string }[],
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
  const server = consoleErrors
    .slice(before)
    .find(
      (entry) =>
        entry.label === label && /^\[CONVEX A\(playGames:create(?:GeneratedGame|GameWithName)\)\]/u.test(entry.message)
    );
  if (!server && expectedRefusal && refusal.includes(expectedRefusal)) {
    return;
  }
  /* The job summary shows only the first 200 characters. Keep the request id and server error first. */
  throw new Error([`${label} failed to create a game.`, server?.message, refusal].filter(Boolean).join('\n'));
}
