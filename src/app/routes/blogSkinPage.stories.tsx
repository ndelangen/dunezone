import preview from '@sb/preview';

import { asset, db } from '@db/storybook';

import { pageStoryMeta } from './storybookConfig';

const KEYS: Record<string, string> = {
  sand: '8bd322e2201dedd51cdbb7ebcd95808ff5f25bf790fa32d56e2f9f87c30a5948',
  rock: '9b7b31fcfeea431e8fcedd91dbe65cb6cd34ebb9b393be4f8db56deb0cee5f98',
  stronghold: 'fdc771eb04fef5a6dbfe17caec690eebd1c250d593f6a7348e66b611881e15a0',
  polar: 'd575e6821868803c16e424597223f8239b1d9aecbd52d3746d472a3493126b28',
};
const tex = (terrain: string) => ({
  url: `${window.location.origin}/user-images/${KEYS[terrain]}.jpg`,
  source_url: `https://example.com/deep-space/${terrain}.jpg`,
  width: 2048,
  height: 2048,
});
const withSpace = db((baseline) => {
  baseline.assets.push(
    asset({
      type: 'skin',
      data: { name: 'Deep space', textures: { sand: tex('sand'), rock: tex('rock'), stronghold: tex('stronghold'), polar: tex('polar') } },
    })
  );
});
const meta = preview.meta({
  title: 'Blog/Skin page',
  ...pageStoryMeta,
  tags: ['!test'],
  parameters: { ...pageStoryMeta.parameters, database: withSpace },
});
export const DeepSpace = meta.story({ args: { path: '/assets/skin/deep-space' } });
export const DeepSpaceEdit = meta.story({ args: { path: '/assets/skin/deep-space/edit' } });
