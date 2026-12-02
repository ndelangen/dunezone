import { MantineProvider } from '@mantine/core';
import addonDocs from '@storybook/addon-docs';
import { definePreview } from '@storybook/tanstack-react';
import { sb } from 'storybook/test';

import { loadStorybookDatabase, StorybookDatabaseProvider, storybookViewer } from '../src/app/db/storybook';
import type { DatabaseDefinition, WorkerIdentity } from '../src/app/db/storybook';
import { TutorialPlayersContext } from '../src/app/routes/_app/tutorial/players';
import '../src/app/styles/mantine.generated.css';
import '../src/app/styles/fonts.css';
import '@fontsource/caladea/latin-700.css';
import '../src/app/styles/tokens.css';
import '../src/app/styles/mantine-shell-compatibility.css';
import { setMotionOverride } from '../src/app/styles/motion';
import { appColorSchemeManager, appContentTheme } from '../src/app/ui/theme';
import { TableArrivalContext } from '../src/app/widgets/tabletop/tableArrival';
import * as sizes from '../src/game/data/sizes';
import { TUTORIAL_PLAYERS } from '../src/shared/tutorial/players';
import { coreColors } from '../src/shared/uiPalette';
import { emulateReducedMotion } from './browserMotion';
import { keepNestedEventsInOneActScope } from './eventAct';
import { applyPlayUiLadder, PLAY_UI_LADDER_ITEMS } from './playUiLadder';
import { settleStoryViewport } from './storyViewport';
import { resetFrameLag } from './storyWaits';

/* Storybook has no backend or auth context. Connected components must opt into
   deterministic, per-story return values from these network-incapable mocks. */
/* A box with a height of its own, for a Layout that fills the height its parent gives it (`SplitPanels`). */
const REGION = { width: 960, height: 600 };

sb.mock(import('../src/app/db/core/index.ts'));
sb.mock(import('../src/app/db/playBugReports.ts'));

/* Storybook reads the sidebar order (`options.storySort`) from this file without running it, and finds it only through
   the default export's `parameters`, so the parameters are a constant both previews name. */
const parameters = {
  /* A capture of a moving frame differs from build to build. */
  chromatic: { prefersReducedMotion: 'reduce' as const },
  options: {
    storySort: {
      order: [
        'Rulebook',
        [
          'Document',
          ['Complete book', 'Sizes and styles'],
          'Page',
          [
            'Cover',
            ['Rendered', 'Editing'],
            'Details',
            ['Rendered', 'Editing'],
            'Layouts',
            ['Rendered', 'Editing'],
            'Composition',
            ['Rendered', 'Editing'],
          ],
          'Blocks',
          [
            'Annotated component',
            ['Rendered', 'Editing'],
            'Callout',
            ['Rendered', 'Editing'],
            'Card group',
            ['Rendered', 'Editing'],
            'Component entry',
            ['Rendered', 'Editing'],
            'Credits',
            ['Rendered', 'Editing'],
            'Faction introduction',
            ['Rendered', 'Editing'],
            'Illustration',
            ['Rendered', 'Editing'],
            'Inventory',
            ['Rendered', 'Editing'],
            'List',
            ['Rendered', 'Editing'],
            'Question and answer',
            ['Rendered', 'Editing'],
            'Section heading',
            ['Rendered', 'Editing'],
            'Table',
            ['Rendered', 'Editing'],
            'Text',
            ['Rendered', 'Editing'],
          ],
        ],
        'Pages',
        [
          'Admin',
          'Assets',
          'Auth',
          'Factions',
          'Groups',
          'Home',
          'Media',
          /* Play reads in the order a game runs, with the recorded game and the sandbox last. */
          'Play',
          [
            'Lobby',
            'Create',
            'Opening',
            'Drafting',
            'Trading',
            'Setup',
            'Table',
            'Panels',
            ['Layout', 'Hand and spice', 'Shared inventory', 'Log', 'Conversations', 'Players'],
            'Large screens',
            'Phases',
            'Bidding',
            'Battles',
            'Alliances',
            'Territory tints',
            'Results',
            'Journey',
            'Sandbox',
          ],
          /* The tutorial reads in chapter order, as `TUTORIAL_CHAPTERS` lists it; a test keeps the two in step. */
          'Tutorial',
          [
            'Landing',
            'Welcome',
            'Create your own game',
            'Join an existing game',
            'Take a seat',
            'Draft and trade',
            'Looking around',
            'Moving pieces',
            'Panels',
            'Your hand and spice',
            'Decks and dealing',
            'What goes where',
            'Setup',
            'Phases and turns',
            'Talking & Alliances',
            'Bidding',
            'Battle',
            'Ending a game',
            'The private side-table',
            'Bring your own pieces',
            'Mentat recall',
            'Moderation and disputes',
            'Chapter complete',
          ],
          '*',
        ],
        '*',
      ],
    },
  },
  layout: 'centered' as const,
  backgrounds: {
    options: {
      dark: { name: 'Warm dark', value: coreColors.ground },
      light: { name: 'Paper', value: coreColors.paper },
    },
  },
  viewport: {
    options: {
      /* Constrained widths a story can select when its subject *is* the behaviour at that
         width. Stories are otherwise left responsive, which is the more useful default. */
      contentNarrow: { name: 'Content narrow', styles: { width: '260px', height: '620px' } },
      contentColumn: { name: 'Content column', styles: { width: '620px', height: '620px' } },
      page: {
        name: 'Page',
        styles: {
          width: `${Math.round(sizes.page.width)}px`,
          height: `${Math.round(sizes.page.height)}px`,
        },
      },
      card: {
        name: 'Card',
        styles: {
          width: `${Math.round(sizes.card.width)}px`,
          height: `${Math.round(sizes.card.height)}px`,
        },
      },
      shield: {
        name: 'Shield',
        styles: {
          width: `${Math.round(sizes.shield.width)}px`,
          height: `${Math.round(sizes.shield.height)}px`,
        },
      },
      tokenRectangle: {
        name: 'Rectangle token',
        styles: {
          width: `${Math.round(sizes.tokenRectangle.width)}px`,
          height: `${Math.round(sizes.tokenRectangle.height)}px`,
        },
      },
      disc: {
        name: 'Disc',
        styles: {
          width: `${Math.round(sizes.disc.width)}px`,
          height: `${Math.round(sizes.disc.height)}px`,
        },
      },
      appDesktop: {
        name: 'App desktop',
        styles: {
          width: '1200px',
          height: '900px',
        },
      },
      appAuthoringWide: {
        name: 'Authoring wide',
        styles: {
          width: '1280px',
          height: '900px',
        },
      },
      appAuthoringCompact: {
        name: 'Authoring compact',
        styles: {
          width: '1074px',
          height: '1199px',
        },
      },
      appAuthoringTablet: {
        name: 'Authoring tablet',
        styles: {
          width: '900px',
          height: '1000px',
        },
      },
      appLarge: {
        name: 'App large',
        styles: {
          width: '1440px',
          height: '1200px',
        },
      },
      appShort: {
        name: 'App short',
        styles: {
          width: '1200px',
          height: '320px',
        },
      },
      appLow: {
        name: 'App low',
        styles: {
          width: '1200px',
          height: '445px',
        },
      },
      appConstrained: {
        name: 'App constrained',
        styles: {
          width: '860px',
          height: '760px',
        },
      },
      region: {
        name: 'Region',
        styles: {
          width: `${REGION.width}px`,
          height: `${REGION.height}px`,
        },
      },
      /* The play table at the widths its chrome is checked at: the narrowest it lays out, a middling and a wide one. */
      table760: { name: 'Table 760', styles: { width: '760px', height: '800px' } },
      table1000: { name: 'Table 1000', styles: { width: '1000px', height: '800px' } },
      table1280: { name: 'Table 1280', styles: { width: '1280px', height: '800px' } },
      appMobile: {
        name: 'App mobile',
        styles: {
          width: '390px',
          height: '844px',
        },
      },
      /* The narrowest phone the authoring toolbar is held to, beside the tablet and laptop widths it is also checked at. */
      appMobileNarrow: {
        name: 'App mobile narrow',
        styles: {
          width: '360px',
          height: '800px',
        },
      },
      appShortCanvas: {
        name: 'App short canvas',
        styles: {
          width: '360px',
          height: '298px',
        },
      },
      appTablet: {
        name: 'App tablet',
        styles: {
          width: '768px',
          height: '1024px',
        },
      },
      appLaptop: {
        name: 'App laptop',
        styles: {
          width: '1100px',
          height: '900px',
        },
      },
      /* A window just wider than a phone, where the widest editor row (the faction editor with its name cleared) must still fit unfolded. */
      appAuthoringToolbarUnfolded: {
        name: 'Authoring toolbar unfolded',
        styles: {
          width: '552px',
          height: '900px',
        },
      },
    },
  },
};

const preview = definePreview({
  addons: [addonDocs()],
  loaders: [loadStorybookDatabase],
  globalTypes: {
    motion: {
      description: "Ambient motion: the chrome's band video and orbital background",
      toolbar: {
        title: 'Motion',
        icon: 'play',
        items: [
          { value: 'auto', title: 'Motion: follow this browser' },
          { value: 'on', title: 'Motion: on' },
          { value: 'reduce', title: 'Motion: reduced' },
        ],
        dynamicTitle: true,
      },
    },
    /* For the large-screen review (`playUiLadder.ts`); it goes when a ladder is chosen. */
    playUiLadder: {
      description: 'The large-screen ladder the Play interface steps up by',
      toolbar: { title: 'Large screens', icon: 'grow', items: PLAY_UI_LADDER_ITEMS, dynamicTitle: true },
    },
  },
  /* Stories use the app's warm dark UI. Chromatic and the Vitest story shards run with reduced motion,
     so a capture or a play never lands on a moving frame; a story that shows motion pins `motion: 'on'`. */
  /* Runs after the React renderer's own beforeAll has installed its act() wrappers. */
  beforeAll: keepNestedEventsInOneActScope,
  beforeEach: async ({ globals }) => {
    await settleStoryViewport();
    resetFrameLag();
    await emulateReducedMotion(globals.motion !== 'on');
    setMotionOverride(globals.motion === 'on' ? 'on' : globals.motion === 'reduce' ? 'off' : null);
    /* The app marks <html> with the verdict for its stylesheets, so a story pinned to motion gets the same mark; AppRoot sets its own. */
    if (globals.motion === 'on' || globals.motion === 'reduce') {
      document.documentElement.dataset.motion = globals.motion === 'on' ? 'ok' : 'reduce';
    } else {
      delete document.documentElement.dataset.motion;
    }
    document.documentElement.setAttribute('data-mantine-color-scheme', 'dark');
    applyPlayUiLadder(globals.playUiLadder);
  },
  parameters,
  decorators: [
    /* Every story mounts its page afresh; only a story about the table's arrival (`tableArrival: 'play'`) replays the opening. */
    (Story, { parameters }) => (
      <TableArrivalContext value={parameters.tableArrival === 'play'}>
        <TutorialPlayersContext value={TUTORIAL_PLAYERS}>
          <Story />
        </TutorialPlayersContext>
      </TableArrivalContext>
    ),
    (Story, { globals, title }) => {
      const { viewport } = globals;
      const viewportValue = viewport.value as keyof typeof sizes;
      let size: typeof REGION | undefined;
      if (viewportValue === 'page') {
        size = sizes.page;
      } else if (viewportValue === 'card') {
        size = sizes.card;
      } else if (viewportValue === 'shield') {
        size = sizes.shield;
      } else if (viewportValue === 'disc') {
        size = sizes.disc;
      } else if (viewportValue === 'tokenRectangle') {
        size = sizes.tokenRectangle;
      } else if (viewportValue === 'region') {
        size = REGION;
      }
      const story = size ? (
        <div style={{ ...size }}>
          <Story />
        </div>
      ) : (
        <Story />
      );

      /* Everything but the game assets is themed interface. Game assets are self-contained SVG
         renderers that carry their own colour and must not inherit the app's palette. */
      if (!title.startsWith('Game Assets/')) {
        return (
          <MantineProvider theme={appContentTheme} forceColorScheme="dark" colorSchemeManager={appColorSchemeManager}>
            {story}
          </MantineProvider>
        );
      }

      return story;
    },
    (Story, { parameters, loaded }) => {
      const database = parameters.database as DatabaseDefinition | undefined;
      if (!database) {
        return <Story />;
      }
      const identity =
        parameters.identity === undefined ? storybookViewer : (parameters.identity as WorkerIdentity | null);
      const prepared = loaded.storybookDatabase as Awaited<
        ReturnType<typeof loadStorybookDatabase>
      >['storybookDatabase'];
      if (!prepared) {
        throw new Error('Storybook database setup did not finish before rendering.');
      }
      return (
        <StorybookDatabaseProvider key={prepared.key} identity={identity ?? undefined} prepared={prepared}>
          <Story />
        </StorybookDatabaseProvider>
      );
    },
  ],
  initialGlobals: {
    motion: 'auto',
    playUiLadder: 'off',
    backgrounds: {
      value: 'dark',
      grid: true,
    },
  },
});

/* Stories that exist to drive behaviour rather than to show a state. Their plays still run in the
   Vitest story shards on every pull request; Chromatic skips them, because a long play times out
   its capture and the end state is not what the story is about. A story file opts in with
   `testingPreview.meta(...)`; each CSF file renders with the preview its meta came from. It sets no
   tags: Storybook reads project tags statically from this file, so a tag here would land on every story.
   Each `definePreview` call also replaces Storybook's global project annotations, so the default
   export is defined again last and stays the global one. */
export const testingPreview = definePreview({
  ...preview.input,
  addons: [addonDocs()],
  parameters: { ...preview.input.parameters, chromatic: { disableSnapshot: true } },
});

export default definePreview({ ...preview.input, parameters, addons: [addonDocs()] });
