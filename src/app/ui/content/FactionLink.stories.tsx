import preview from '@sb/preview';
import { publishedHref } from '@shared/asset-publishing/publicationTargets';

import { FactionLink } from './FactionLink';

const meta = preview.meta({
  component: FactionLink,
  parameters: { layout: 'centered' },
  args: {
    slug: 'house-atreides',
    name: 'House Atreides',
    image: publishedHref('faction-token', '000000000000000000010007factions'),
  },
});

/** The citation: the faction's published token and its name, one link, ready to sit inside a sentence. */
export const Default = meta.story({});

/** A faction whose token has not been captured yet: its initial holds the circle until it is. */
export const NotCapturedYet = meta.story({ args: { image: null } });
