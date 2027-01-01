import { spawnSync } from 'node:child_process';
import path from 'node:path';

import { defineMain } from '@storybook/tanstack-react/node';

import { storySort } from './storySort';
import { isolateConvexClientUrls } from './worker-async-transform';

/*
 * `storybook dev` brings the generated art (public/m, image, vector, obj) up to date first, however it was started, so a fresh worktree shows no blank icon (Norbert, 2026-12-09).
 * It stops Storybook rather than start it on missing art. CI generates the art in its own steps, and tests and builds never start the dev server.
 */
if (process.argv.includes('dev') && !process.env.CI && process.env.DUNEZONE_STORYBOOK_ASSETS !== 'current') {
  const assets = spawnSync('bun', [path.join(import.meta.dirname, '../scripts/storybook-assets.ts')], {
    stdio: 'inherit',
  });
  if (assets.error) {
    throw new Error(`Storybook needs its generated art, and bun could not run to make it: ${assets.error.message}`);
  }
  if (assets.status !== 0) {
    throw new Error('Storybook needs its generated art: bun run generate:storybook-assets failed (see above).');
  }
  process.env.DUNEZONE_STORYBOOK_ASSETS = 'current';
}

const managerTitleScript = `
  <script>
    (() => {
      const brandedTitle = 'Dune Zone Storybook';
      const updateTitle = () => {
        const current = document.title;
        const next = current.endsWith(' ⋅ Storybook')
          ? current.replace(/ ⋅ Storybook$/, ' ⋅ ' + brandedTitle)
          : current.endsWith(' - Storybook')
            ? current.replace(/ - Storybook$/, ' - ' + brandedTitle)
            : current === 'Storybook'
              ? brandedTitle
              : current;
        if (next !== current) document.title = next;
      };
      const title = document.querySelector('title');
      if (title) new MutationObserver(updateTitle).observe(title, { childList: true });
      updateTitle();
    })();
  </script>
`;

export default defineMain({
  stories: [
    {
      directory: '../src/app/routes/_app/rulesets/$rulesetSlug/rulebooks/$rulebookSlug/edit',
      files: 'rulebook*Edit?(.testing).stories.tsx',
      titlePrefix: 'Rulebook',
    },
    {
      directory: '../src/app/routes',
      files: '**/!(rulebook*Edit|rulebook*Edit.testing).stories.@(js|jsx|mjs|ts|tsx)',
      titlePrefix: 'Pages',
    },
    {
      /* The Play table client sits beside the routes it serves, and its stories keep the Pages/Play titles they had there. */
      directory: '../src/app/play',
      titlePrefix: 'Pages',
    },
    {
      directory: '../src/game/assets/faction',
      titlePrefix: 'Game Assets/Faction',
    },
    {
      directory: '../src/game/assets/board',
      titlePrefix: 'Game Assets/Boards',
    },
    {
      directory: '../src/game/assets/card',
      titlePrefix: 'Game Assets/Cards',
    },
    {
      directory: '../src/game/assets/treachery',
      titlePrefix: 'Game Assets/Cards/Treachery',
    },
    {
      directory: '../src/game/assets/token',
      titlePrefix: 'Game Assets/Tokens',
    },
    {
      directory: '../src/game/assets/utils',
      titlePrefix: 'Game Assets/Composition',
    },
    {
      directory: '../src/game/assets/generic',
      titlePrefix: 'Game Assets/Generic',
    },
    {
      directory: '../src/game/rulebook',
      titlePrefix: 'Rulebook',
    },
    {
      directory: '../src/app/widgets/tabletop',
      titlePrefix: 'Widgets/Tabletop',
    },
    {
      directory: '../src/app/widgets/faction-editor',
      titlePrefix: 'Widgets/Faction Editor',
    },
    {
      directory: '../src/app/widgets/authoring',
      titlePrefix: 'Widgets/Authoring',
    },
    {
      directory: '../src/app/widgets/background-composer',
      titlePrefix: 'Widgets/Background Composer',
    },
    {
      directory: '../src/app/widgets/token-editor',
      titlePrefix: 'Widgets/Token Editor',
    },
    {
      directory: '../src/app/widgets/cardback-editor',
      titlePrefix: 'Widgets/Cardback Editor',
    },
    {
      directory: '../src/app/widgets/deck-editor',
      titlePrefix: 'Widgets/Deck Editor',
    },
    {
      directory: '../src/app/widgets/card-editor',
      titlePrefix: 'Widgets/Card Editor',
    },
    { directory: '../src/app/widgets/related-faq', titlePrefix: 'Widgets/Related FAQ' },
    {
      directory: '../src/app/widgets/asset-face',
      titlePrefix: 'Widgets/Asset Face',
    },
    {
      directory: '../src/app/widgets/page-message',
      titlePrefix: 'Widgets/Page Message',
    },
    {
      directory: '../src/app/widgets/blog-byline',
      titlePrefix: 'Widgets/Blog Byline',
    },
    {
      directory: '../src/app/widgets/leader-strength',
      titlePrefix: 'Widgets/Leader Strength',
    },
    {
      directory: '../src/app/widgets/faction-seating',
      titlePrefix: 'Widgets',
    },
    {
      directory: '../src/app/widgets/group-form',
      titlePrefix: 'Widgets/Group Form',
    },
    {
      directory: '../src/app/widgets/board-skin-editor',
      titlePrefix: 'Widgets/Board Skin Editor',
    },
    { directory: '../src/app/widgets/video', titlePrefix: 'Widgets/Video' },
    {
      directory: '../src/app/pickers',
      titlePrefix: 'Pickers',
    },
    {
      directory: '../src/app/ui/block',
      titlePrefix: 'Blocks',
    },
    {
      directory: '../src/app/ui/control',
      titlePrefix: 'Controls',
    },
    {
      directory: '../src/app/ui/content',
      titlePrefix: 'Content',
    },
    {
      directory: '../src/app/ui/list',
      titlePrefix: 'Lists',
    },
    {
      directory: '../src/app/ui/surface',
      titlePrefix: 'Surfaces',
    },
    {
      directory: '../src/app/ui/layout',
      titlePrefix: 'Layout',
    },
    {
      directory: '../src/app/shell',
      titlePrefix: 'Shell',
    },
    {
      directory: '../src/app/db/storybook',
      titlePrefix: 'Foundation',
    },
  ],
  addons: [
    '@storybook/addon-docs',
    '@storybook/addon-vitest',
    /* Page stories run the real Convex functions in a browser worker, over each story's own rows. */
    {
      name: 'storybook-addon-convex',
      options: { backend: '.storybook/convex.backend.ts', lowerPaths: ['src/shared'] },
    },
  ],
  framework: {
    name: '@storybook/tanstack-react',
    options: {
      builder: {
        viteConfigPath: '.storybook/vite.config.ts',
      },
    },
  },
  storySorts: [storySort],
  managerHead: (head) => `${head}${managerTitleScript}`,
  staticDirs: (existing = []) => [...existing, '../public', './static'],
  /*
   * Published faces live on dune.zone, so a story that shows a real catalogue token or card draws a stand-in here.
   * STORYBOOK_LIVE_PUBLISHED=1 passes those requests on to dune.zone for a by-hand look at the real art; tests never set it, so they stay offline.
   * It is set here because the builder replaces the vite config's own server block with its dev server settings.
   */
  viteFinal: (input) => {
    const config = { ...input, plugins: [...(input.plugins ?? []), isolateConvexClientUrls()] };
    return process.env.STORYBOOK_LIVE_PUBLISHED === '1'
      ? {
          ...config,
          server: {
            ...config.server,
            proxy: { ...config.server?.proxy, '/published': { target: 'https://dune.zone', changeOrigin: true } },
          },
        }
      : config;
  },
});
