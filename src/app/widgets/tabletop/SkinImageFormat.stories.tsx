import preview from '@sb/preview';

import { SkinImageFormat } from './SkinImageFormat.stories.fixture';

/*
 * Review stories for how skin images are stored: drag the slider between the lossless image and a JPEG,
 * and switch skins with the buttons to see the blend. Left out of the test run: each skin is drawn in this browser first.
 */
const meta = preview.meta({
  component: SkinImageFormat,
  tags: ['!test'],
  parameters: { layout: 'fullscreen' },
});

export const GF9 = meta.story({ args: { skin: 'gf9' } });
export const Fancy = meta.story({ args: { skin: 'fancy' } });
export const Treachery = meta.story({ args: { skin: 'treachery' } });
