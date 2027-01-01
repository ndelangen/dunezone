import { createFileRoute } from '@tanstack/react-router';

import { pageHead } from '@app/routes/pageTitle';

import { Chapters } from './Chapters';
import { CheatSheet } from './CheatSheet';
import { FirstGame } from './FirstGame';
import { PARTS } from './guide';
import type { GuidePart } from './guide';
import { JoinOrHost } from './JoinOrHost';
import { Walkthrough } from './Walkthrough';

/*
 * PROTOTYPE, not for merging: five layouts of a guide to playing Dune in Tabletop Simulator, one Storybook story each.
 * `variant` picks the layout and `part` the tab it opens on.
 */
const VARIANTS = ['tabs', 'walkthrough', 'chapters', 'cheat-sheet', 'first-game'] as const;
type Variant = (typeof VARIANTS)[number];

export const Route = createFileRoute('/_app/tutorial/tabletop-simulator/')({
  validateSearch: (search: Record<string, unknown>): { variant?: Variant; part?: GuidePart['id'] } => ({
    variant: VARIANTS.find((variant) => variant === search.variant),
    part: PARTS.find((part) => part.id === search.part)?.id,
  }),
  head: () => pageHead('Dune in Tabletop Simulator', { noindex: true }),
  component: GuidePage,
});

function GuidePage() {
  const { variant, part } = Route.useSearch();
  switch (variant) {
    case 'walkthrough':
      return <Walkthrough />;
    case 'chapters':
      return <Chapters />;
    case 'cheat-sheet':
      return <CheatSheet />;
    case 'first-game':
      return <FirstGame />;
    default:
      return <JoinOrHost key={part} opened={part} />;
  }
}
