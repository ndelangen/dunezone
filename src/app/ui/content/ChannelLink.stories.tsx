import preview from '@sb/preview';

import { ChannelLink } from './ChannelLink';

const meta = preview.meta({
  component: ChannelLink,
  args: { name: 'Landsraad of Las Vegas', href: 'https://www.youtube.com/@landsraad', picture: '/web/logo.svg' },
});

export const Default = meta.story();

/** No picture: the channel's initial. */
export const NoPicture = meta.story({ args: { picture: null } });
