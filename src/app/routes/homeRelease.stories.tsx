import preview from '@sb/preview';
import type { ReactNode } from 'react';
import { expect, within } from 'storybook/test';

import { ReleaseVariantContext } from './_app/homepage/releaseVariant';
import type { ReleaseVariantKey } from './_app/homepage/releaseVariant';
import { pageStoryMeta } from './storybookConfig';

/*
 * The six release homepages, for Norbert to choose between (2026-12-07).
 * Each story is the whole page with one variant's header and Play opening; the chapters below are the same in all six.
 * Once one is chosen this file goes with the other five.
 */
const meta = preview.meta({
  title: 'Home/Release',
  ...pageStoryMeta,
});

const variant = (key: ReleaseVariantKey) => (Story: () => ReactNode) => (
  <ReleaseVariantContext value={key}>
    <Story />
  </ReleaseVariantContext>
);

const leadsToTheLobby = async ({ canvasElement }: { canvasElement: HTMLElement }) => {
  const page = within(canvasElement.ownerDocument.body);
  await expect(page.findByRole('link', { name: 'Play now' })).resolves.toHaveAttribute('href', '/play');
};

/** A: the release said plainly, with the live board as the opening and the lobby one press away. */
export const ATableIsOpen = meta.story({ decorators: [variant('a')], play: leadsToTheLobby });

/** B: the celebration, then three cards for a first game: create it, draft a faction, learn the table. */
export const BThreeSteps = meta.story({ decorators: [variant('b')], play: leadsToTheLobby });

/** C: a tour of what the table does in six cards, the detail of each behind its (?). */
export const CFeatureTour = meta.story({ decorators: [variant('c')], play: leadsToTheLobby });

/** D: the release from the catalogue's side: every published faction can be played. */
export const DHomebrewOnTheTable = meta.story({ decorators: [variant('d')], play: leadsToTheLobby });

/** E: a two-word header and a taller live board, with the way in on one pane at its foot. */
export const EBoardAsHero = meta.story({ decorators: [variant('e')], play: leadsToTheLobby });

/** F: the page as it stood, with only its words and links changed. */
export const FQuietRelease = meta.story({ decorators: [variant('f')], play: leadsToTheLobby });
