import { TutorialCatalogue } from '@app/widgets/tutorial-catalogue/TutorialCatalogue';
import type { CatalogueRow, CatalogueTile } from '@app/widgets/tutorial-catalogue/TutorialCatalogue';

import { PICTURES } from './guide';

const tile = (
  entry: Omit<CatalogueTile, 'link' | 'art'> & { art: keyof typeof PICTURES; part: 'join' | 'host' | 'host-mod' }
): CatalogueTile => ({
  slug: entry.slug,
  title: entry.title,
  goal: entry.goal,
  number: entry.number,
  minutes: entry.minutes,
  art: PICTURES[entry.art].src,
  link: { to: '/tutorial/tabletop-simulator', search: { variant: 'tabs', part: entry.part } },
});

const ROWS: readonly CatalogueRow[] = [
  {
    part: 'Get to a table',
    tiles: [
      tile({
        slug: 'join',
        part: 'join',
        number: 1,
        title: 'Join a game',
        goal: 'Find a server by name, with no mod to download',
        minutes: 1,
        art: 'table',
      }),
      tile({
        slug: 'host',
        part: 'host',
        number: 2,
        title: 'Host the Dune Zone table',
        goal: 'Load our table and open it to your group',
        minutes: 3,
        art: 'rulesets',
      }),
      tile({
        slug: 'host-mod',
        part: 'host-mod',
        number: 3,
        title: 'Host another Dune mod',
        goal: 'Subscribe on the Steam Workshop and load it',
        minutes: 2,
        art: 'discordMod',
      }),
    ],
  },
  {
    part: 'Play on the Dune Zone table',
    tiles: [
      {
        number: 4,
        slug: 'draft',
        title: 'Draft factions',
        goal: 'Fill the draw and deal one to each seat',
        art: PICTURES.draft.src,
      },
      {
        number: 5,
        slug: 'keys',
        title: 'Move pieces',
        goal: 'The keys that flip, turn and stack',
        art: PICTURES.table.src,
      },
      {
        number: 6,
        slug: 'fight',
        title: 'Fight a battle',
        goal: 'Claim a side, plan and reveal',
        art: PICTURES.battle.src,
      },
    ],
  },
];

/** PROTOTYPE, chapters: the same tiles as the Learn to play page, one short page behind each. */
export function Chapters() {
  return (
    <TutorialCatalogue
      track="play"
      title="Dune in Tabletop Simulator"
      subtitle="Join a table or host your own"
      lede="Short chapters with the steps in pictures. Start with joining, or go straight to hosting."
      rows={ROWS}
    />
  );
}
