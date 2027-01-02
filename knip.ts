import type { KnipConfig } from 'knip';

const config: KnipConfig = {
  /**
   * The authoring tool is a self-contained workspace with its own conventions and test/typecheck gates;
   * it is extraction-destined (see wayfinder #298).
   */
  ignoreWorkspaces: ['tools/svg-authoring'],
  workspaces: {
    '.': {
      entry: [
        /* The setup action invokes this entry through github.action_path. */
        '.github/actions/setup/install-dependencies.ts',
        /* TanStack Start file-based routing: routes are loaded by the router
           plugin, not imported anywhere knip can see. */
        'src/app/router.tsx',
        'src/app/routes/start.ts',
        /* The server entry, named by server.entry in vite.config.ts. */
        'src/app/routes/server.ts',
        'src/app/routes/**/{index,route,*.route,__root}.tsx',
        /* Scene pragmas load these JSX compiler entries. */
        'src/app/widgets/tabletop/three-jsx/*.{ts,tsx}',
        /* Type fixtures are checked by tsc without a runtime importer. */
        'src/**/*.typecheck.{ts,tsx}',
        /* The persistent launcher writes a private Wrangler config that names this entry. */
        'workers/publisher/local-review.ts',
        /* The isolated stack's load runs start the game Worker from this entry by filename. */
        'workers/game/load-entry.ts',
        /* Native workerd tests bundle these entries with esbuild by filename. */
        'workers/game/biddingTable.native.fixture.ts',
        'workers/game/bugReports.native.fixture.ts',
        'workers/game/game-room.native.fixture.ts',
        'workers/game/load-limits.native.fixture.ts',
        /* Standalone scripts run ad hoc with `bun run ./scripts/...`. Deliberately
           not scripts/lib/**, where helpers must be imported to count as used. */
        'scripts/*.{ts,mjs}',
        // The file-only GF9 authoring CLI is invoked directly by its documented Bun command.
        'content/gf9/authoring.ts',
        /* esbuild bundles the load runner by filename before the isolated stack launches it. */
        'scripts/play-load/run.ts',
        /* Node starts the runner. The headless simulator discovers each scenario by filename. */
        'tools/tts/scenarios/run.ts',
        'tools/tts/scenarios/upgrade.ts',
        'tools/tts/scenarios/*.scenario.ts',
        /* test-parity.py runs the TypeScript cases with Bun before comparing the compiled Lua. */
        'tools/tts/integration/parity.ts',
        /* storybook-addon-convex loads this module by the path named in .storybook/main.ts. */
        '.storybook/convex.backend.ts',
        /* test-lua-semantics.py compiles this fixture by path and runs the Lua. */
        'scripts/tts/fixtures/voidReturns.ts',
        /* A service worker, registered by its URL from .storybook/storyImages.ts. */
        'workers/storybook/story-images.sw.ts',
        /* The speech worker imports these pinned adapters by their content-addressed runtime URLs. */
        'public/tools/bidding-listener/v1/*.mjs',
      ],
      /**
       * Non-default vite config locations (custom `config` overrides the plugin default, so the root config must be listed too).
       * The .storybook one is referenced by string from .storybook/main.ts (viteConfigPath).
       */
      vite: {
        config: [
          'vite.config.ts',
          'workers/publisher/vite.config.ts',
          'workers/publisher/rulebook-html-renderer.vite.config.ts',
          '.storybook/vite.config.ts',
        ],
      },
      vitest: {
        config: ['vitest.*.config.ts'],
      },
      /* The app's Vite aliases are an array, which knip's Vite plugin does not read; this one names a source file. */
      paths: {
        '@app/widgets/tabletop/three-jsx': ['src/app/widgets/tabletop/three-jsx/jsx-runtime.ts'],
        'rulebook-html-renderer-runtime': ['src/app/print/rulebookHtmlRuntime.ts'],
        'application-ssr-runtime': ['node_modules/@tanstack/react-start/dist/esm/default-entry/server.js'],
      },
      ignoreDependencies: [
        /* The runner links the caller's simulator checkout into the temporary scenario directory. */
        'tts-simulator',
        /* scripts/oxlint-local-plugin.test.ts runs the oxlint binary by path; `vp lint` covers the lint scripts. */
        'oxlint',
        /* Oxlint loads it for `typeAware` lint; nothing imports it. */
        'oxlint-tsgolint',
        /* scripts/advisory-review.ts runs both by path, each inside a copy of the source tree. */
        'dependency-cruiser',
        'stylelint',
      ],
    },
  },
};

export default config;
