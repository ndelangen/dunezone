import preview from '@sb/preview';

import { SkinBakeComparison } from './SkinBakeComparison.stories.fixture';

/*
 * Review stories for drawing the skins on the server: drag the slider between today's GPU skin and the server's,
 * or tick Show difference to compare their bytes. Left out of the test run: the GPU bake takes minutes under software rendering.
 */
const meta = preview.meta({
  component: SkinBakeComparison,
  tags: ['!test'],
  parameters: { layout: 'fullscreen' },
});

export const GF9 = meta.story({ args: { skin: 'gf9' } });
export const Fancy = meta.story({ args: { skin: 'fancy' } });
export const Treachery = meta.story({ args: { skin: 'treachery' } });
