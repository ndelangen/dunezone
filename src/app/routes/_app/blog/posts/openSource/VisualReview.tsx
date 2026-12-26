import { startingTreacheryCards, treacheryCardsLabel } from '@shared/factions/treacheryCards';
import { ComplexityGlyph } from '@ui/content/ComplexityGlyph';
import { TopicIcon } from '@ui/content/TopicIcon';
import { Stats } from '@ui/list/Stats';
import type { StatsItem } from '@ui/list/Stats';
import clsx from 'clsx';

import { Token } from '@game/assets/faction/token/Token';
import { factionTokenFixtures } from '@game/fixtures/factionTokens';

import bandPoster from '../../../../../../../public/video/band-poster.jpg?url';
import type { SceneProps } from './ChangeScenes';
import { Mark } from './Mark';
import styles from './VisualReview.module.css';

/*
 * The scene for the visual review: what its report showed for pull request #3162, "Add starting Treachery cards as a faction rule", merged on December 22, 2026.
 * The review photographs two screens in the pull request's build and in main's, and reports a screen whose pixels differ. Here the faction page differed by 227 pixels: the pull request added a fifth count to the page's header.
 * The story follows another pull request, #3168; this scene borrows #3162's report because that one has a change to show. The scene says so on its first line.
 *
 * The scene plays the report through its three ways of comparing, the way a reviewer reads it.
 * Side by side: two pictures of the page's header come up, main's and the branch's.
 * Slider: the branch's slides under main's, and the report's slider wipes across them. Left of it is main, right of it the branch, and the new count comes and goes as the slider passes it.
 * Highlight: the branch's picture alone, dimmed, with the pixels that differ in the pink the report paints them. A line leads from them to the same pixels enlarged, beside the report's count of them.
 * Last comes what no job can give: the reviewer's own verdict, as a stamp.
 *
 * The pictures are not screenshots. Each is the header drawn here from the site's own parts with the story faction's numbers: the artwork band, the faction's token, and the `Stats` row of counts.
 */

/** The story faction's numbers, as the faction page's header counts them. */
const FACTION = { complexity: 0.2, leaders: 5, troops: 20, spice: 10, rules: {} };

const ICON = 17;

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

const CARDS = startingTreacheryCards(FACTION.rules);

/**
 * The same counts with the one the pull request added: the Treachery cards a faction starts with.
 * The new count carries what the report says about it, so the ring, the line and the enlarged pixels hang from the count itself wherever the row puts it.
 * The reviewer's verdict under them is stamped once the reviewer has looked.
 */
function withTreachery(approved: boolean): StatsItem[] {
  return [
    ...MAIN,
    {
      key: 'treachery',
      icon: (
        <span className={styles.changed}>
          <TopicIcon topic="cards" size={ICON} />
        </span>
      ),
      value: (
        <span className={clsx(styles.changed, styles.count)}>
          {CARDS}
          <span className={styles.callout}>
            <span className={styles.loupe}>
              <TopicIcon topic="cards" size={ICON * 2} />
              {CARDS}
            </span>
            <span className={styles.finding}>
              <strong>227 pixels changed</strong>
              <span>A new count in the faction header: the Treachery cards a faction starts with.</span>
              <span className={styles.verdict}>
                <Mark state={approved ? 'passed' : 'waiting'} stamped /> looks right
              </span>
            </span>
          </span>
        </span>
      ),
      label: treacheryCardsLabel(CARDS),
    },
  ];
}

/** The words for the report, for a reader who cannot see the scene. */
export const VISUAL_REVIEW_SUMMARY =
  'The visual review\u2019s report for an earlier pull request, #3162, on the faction page. It compares two pictures of the header of the House Atreides page. On main the header counts complexity 2 out of 10, 5 leaders, 20 troops and 10 spice. On the branch it counts those and 1 Treachery card. The report shows the branch\u2019s picture with the new count painted pink, and the same pixels enlarged beside the words 227 pixels changed. A stamp says it looks right.';

/** The report's three ways of comparing two pictures, in the order the scene goes through them. */
const MODES = ['Side by side', 'Slider', 'Highlight'];

export function VisualReview({ beat, compact }: SceneProps) {
  const mode = Math.min(Math.max(beat, 0), MODES.length - 1);
  return (
    <div
      className={styles.root}
      data-compact={compact || undefined}
      data-taken={beat >= 0 || undefined}
      data-over={beat >= 1 || undefined}
      data-painted={beat >= 2 || undefined}
      data-approved={beat >= 3 || undefined}
    >
      <div className={styles.head}>
        <span className={styles.title}>Visual changes</span>
        <span className={styles.facts}>pull request #3162, December 22</span>
        <span className={styles.modes}>
          {MODES.map((name, index) => (
            <span key={name} className={styles.mode} data-on={index === mode || undefined}>
              {name}
            </span>
          ))}
        </span>
      </div>
      <div className={styles.frame}>
        <div className={styles.pictures}>
          <Shot className={styles.branch} items={withTreachery(beat >= 3)} />
          <Shot className={styles.main} items={MAIN} />
          <span className={styles.slider}>
            <span className={styles.grip} />
          </span>
          {/* The names lie over both pictures, so the slider never cuts one off. */}
          <span className={clsx(styles.side, styles.onMain)}>main</span>
          <span className={clsx(styles.side, styles.onBranch)}>this branch</span>
          <span className={clsx(styles.side, styles.legend)}>differs from main</span>
        </div>
      </div>
    </div>
  );
}

/** One picture of the report: the header of the faction page. */
function Shot({ className, items }: Readonly<{ className?: string; items: StatsItem[] }>) {
  return (
    <div className={clsx(styles.shot, className)}>
      <img className={styles.art} src={bandPoster} alt="" />
      <div className={styles.identity}>
        <div className={styles.emblem}>
          <Token {...factionTokenFixtures.atreides} />
        </div>
        <div className={styles.text}>
          <span className={styles.crumb}>Factions</span>
          <span className={styles.name}>House Atreides</span>
        </div>
        <div className={styles.stats}>
          <Stats items={items} />
        </div>
      </div>
    </div>
  );
}
