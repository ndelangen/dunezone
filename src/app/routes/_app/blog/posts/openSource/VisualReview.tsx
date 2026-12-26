import { startingTreacheryCards, treacheryCardsLabel } from '@shared/factions/treacheryCards';
import { ComplexityGlyph } from '@ui/content/ComplexityGlyph';
import { TopicIcon } from '@ui/content/TopicIcon';
import { Stats } from '@ui/list/Stats';
import type { StatsItem } from '@ui/list/Stats';
import clsx from 'clsx';
import type { ReactNode } from 'react';

import type { SceneProps } from './ChangeScenes';
import styles from './VisualReview.module.css';

/*
 * The scene for the visual review: what its report showed for pull request #3162, "Add starting Treachery cards as a faction rule", merged on December 22, 2026.
 * The review photographs two screens in the pull request's build and in main's, and reports a screen whose pixels differ. Here the faction page differed by 227 pixels: the pull request added a fifth count to the page's header.
 * The frames hold the site's own `Stats` row with that story's numbers, not screenshots: main's four counts, the pull request's five, and the pull request's again with the new count in the pink the report paints over changed pixels.
 * The summary line, the story's name and the frame labels are the report's own words.
 * The story follows another pull request, #3168; this scene borrows #3162's report because that one has a change to show. The scene says so on its first line.
 * Main and the branch come first, side by side; the painted picture and the pixel count follow a beat later.
 */

/** The story faction's numbers, as the faction page's header counts them. */
const FACTION = { complexity: 0.2, leaders: 5, troops: 20, spice: 10, rules: {} };

const ICON = 17;

/** Wraps the part of the new count that the report paints. */
type Paint = (part: ReactNode) => ReactNode;

const plain: Paint = (part) => part;
const painted: Paint = (part) => <span className={styles.changed}>{part}</span>;

/** The counts main showed in the header of a faction page. */
const MAIN: StatsItem[] = [
  {
    key: 'complexity',
    icon: <ComplexityGlyph score={FACTION.complexity} size={ICON} decorative />,
    value: '2/10',
    label: 'Complexity 2/10',
  },
  {
    key: 'leaders',
    icon: <TopicIcon topic="leaders" size={ICON} />,
    value: FACTION.leaders,
    label: `${FACTION.leaders} leaders`,
  },
  {
    key: 'troops',
    icon: <TopicIcon topic="troops" size={ICON} />,
    value: FACTION.troops,
    label: `${FACTION.troops} troops`,
  },
  {
    key: 'spice',
    icon: <TopicIcon topic="spice" size={ICON} />,
    value: FACTION.spice,
    label: `${FACTION.spice} spice`,
  },
];

/** The same counts with the one the pull request added: the Treachery cards a faction starts with. */
function withTreachery(paint: Paint): StatsItem[] {
  const cards = startingTreacheryCards(FACTION.rules);
  return [
    ...MAIN,
    {
      key: 'treachery',
      icon: paint(<TopicIcon topic="cards" size={ICON} />),
      value: paint(cards),
      label: treacheryCardsLabel(cards),
    },
  ];
}

type Frame = { label: string; note: string; items: StatsItem[]; highlight?: boolean };

const FRAMES: readonly Frame[] = [
  { label: 'main', note: 'before', items: MAIN },
  { label: 'This branch', note: 'pull request #3162', items: withTreachery(plain) },
  { label: 'Highlight', note: 'changed pixels', items: withTreachery(painted), highlight: true },
];

/** The words for the report, for a reader who cannot see the scene. */
export const VISUAL_REVIEW_SUMMARY =
  'The visual review\u2019s report for an earlier pull request, #3162: 1 changed, 1 of 2 stories unchanged. The faction page differs by 227 pixels. On main, the header of the House Atreides page counts complexity 2 out of 10, 5 leaders, 20 troops and 10 spice. On the pull request it counts those and 1 Treachery card. A third picture marks that new count in pink.';

export function VisualReview({ beat, compact }: SceneProps) {
  const painted = beat >= 1;
  return (
    <div className={styles.root} data-compact={compact || undefined} data-painted={painted || undefined}>
      <div className={styles.head}>
        <span className={styles.title}>Visual changes</span>
        <span className={styles.facts}>report for pull request #3162, December 22</span>
      </div>
      <div className={styles.story}>
        <span className={styles.name}>Pages/Factions / Detail</span>
        <span className={clsx(styles.facts, styles.late)}>
          227 pixels<span className={styles.rest}> · 1 changed; 1 of 2 stories unchanged.</span>
        </span>
      </div>
      <div className={styles.frames}>
        {FRAMES.map((frame) => (
          <FrameView key={frame.label} frame={frame} />
        ))}
        <p className={styles.legend}>
          The row of counts in the header of the House Atreides page. The pull request added the fifth: the Treachery
          cards a faction starts with. The report paints the pixels that differ in pink.
        </p>
      </div>
    </div>
  );
}

/** One picture of the report: its label, and the row of counts in a frame. */
function FrameView({ frame }: Readonly<{ frame: Frame }>) {
  return (
    <div className={clsx(styles.frame, frame.highlight && styles.highlight, frame.highlight && styles.late)}>
      <span className={styles.label}>
        {frame.label} <span className={styles.note}>{frame.note}</span>
      </span>
      <div className={styles.shot}>
        <Stats items={frame.items} />
      </div>
    </div>
  );
}
