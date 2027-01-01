import { drawnCover } from '@ui/list/RulesetCovers.stories.fixture';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { ref, rulesetCover } from '@db/storybook';
import type { StorybookDatabase } from '@db/storybook';
import { withFactionVariants } from '@app/pickers/factionVariants.stories.fixture';

const PLAYERS = ['Irulan', 'Stilgar', 'Chani', 'Gurney', 'Thufir', 'Jessica'];

/** The factions and Rulesets a video may be tagged with, and a table of people: three named on one game, one of them on a second. */
export function withVideoTags(baseline: StorybookDatabase) {
  withFactionVariants(baseline);
  /* All but the last Ruleset have a cover, so the picker shows both a cover and the initial that stands in for one. */
  for (const row of baseline.rulesets.slice(0, -1)) {
    row.cover = rulesetCover(drawnCover('#27445c', '#c98a3c'));
  }
  const at = Date.parse('2026-12-30T12:00:00Z');
  const video_id = ref('video:Js_WINTqtjo');
  for (const name of PLAYERS) {
    const key = `player:${name.toLowerCase()}`;
    baseline.users.push({ $key: key, name });
    baseline.profiles.push({
      $key: `profile:${name.toLowerCase()}`,
      user_id: ref(key),
      username: name,
      slug: name.toLowerCase(),
      account_state: 'active',
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    });
  }
  for (const name of PLAYERS.slice(0, 3)) {
    baseline.video_players.push({ video_id, user_id: ref(`player:${name.toLowerCase()}`), created_at: at });
  }
  baseline.video_players.push({
    video_id: ref('video:ZoYrZiwKYyk'),
    user_id: ref('player:irulan'),
    created_at: at,
  });
  /* An invented channel, added by a member and not reviewed yet, whose maker has a profile here. */
  baseline.video_channels.push({
    $key: 'channel:arrakeen_table',
    key: 'twitch:arrakeen_table',
    source: 'twitch',
    path: 'arrakeen_table',
    name: 'Arrakeen Table',
    about: 'A full table of Dune every Thursday evening.',
    languages: ['English'],
    makes: ['play'],
    dedicated: false,
    user_id: ref('player:irulan'),
    added_by: ref('player:stilgar'),
    created_at: at,
  });
  return baseline;
}

/** Lets a story show pictures straight from YouTube, whose server turns away requests that name localhost; the site serves its own copies. */
export function sourcePictures() {
  const policy = document.createElement('meta');
  policy.name = 'referrer';
  policy.content = 'no-referrer';
  document.head.append(policy);
  return () => policy.remove();
}

/**
 * Opens one of the pickers beside a video's details, as a viewer would.
 * The button only answers once the page knows the viewer is signed in, which is when it says it opens something.
 */
export async function openVideoPicker(canvasElement: HTMLElement, name: string) {
  const page = within(canvasElement.ownerDocument.body);
  await page.findByRole('button', { name }, { timeout: 30_000 });
  await waitFor(() => expect(page.getByRole('button', { name })).toHaveAttribute('aria-haspopup', 'dialog'), {
    timeout: 10_000,
  });
  await userEvent.click(page.getByRole('button', { name }));
  return page;
}
