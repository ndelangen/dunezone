import preview from '@sb/preview';

import { pageStoryMeta } from '../../../storybookConfig';

const meta = preview.meta({
  ...pageStoryMeta,
  title: 'Tutorial/Tabletop Simulator',
  args: { path: '/tutorial/tabletop-simulator' },
});

/** One path for a new player: buy it, learn the controls, join a game, our table with a placeholder for its video, then hosting. */
export const Guide = meta.story({});

export const Phone = meta.story({ globals: { viewport: { value: 'appMobile' } } });
