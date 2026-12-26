import type { CustomSkin } from '@shared/boards/skins/customSkin';
import type { BoardSkinTexture } from '@shared/boards/skinTexture';

/*
 * Four small repeating textures for the board skin stories, kept under `.storybook/static/user-images` so they are served the way stored textures are.
 * They were drawn for the editor's prototype; no board skin exists in production to copy one from yet.
 */

function storyTexture(origin: string, key: string, name: string): BoardSkinTexture {
  return {
    url: `${origin}/user-images/${key}.jpg`,
    source_url: `https://textures.example/${name}.jpg`,
    width: 256,
    height: 256,
  };
}

/**
 * A whole skin whose textures are served from `origin`.
 * The empty origin gives addresses on the Storybook's own host, which is where the images are.
 */
export function storySkin(origin = ''): CustomSkin & { textures: { polar: BoardSkinTexture } } {
  return {
    name: 'Deep desert',
    textures: {
      sand: storyTexture(origin, 'df004c41baa956bcfc517bb99982591abe382bad14f21b2d2cf21f7f34c7a644', 'sand-ripples'),
      rock: storyTexture(origin, '16f0ce83d22a563900e3c46ac0153609caa906a35fdbdd877be826725fc83e2e', 'rock-crags'),
      stronghold: storyTexture(
        origin,
        'a4864e3564c0abb8b767ba4701fd16f4e43f5dde5413ebd1f0a6154fce06fc64',
        'stronghold-paving'
      ),
      polar: storyTexture(origin, 'e2c4d3309646b9d7fd5ba0eed4cd75bc66ab6901ff03f7a59d5a4a483e9071cc', 'polar-ice'),
    },
  };
}
