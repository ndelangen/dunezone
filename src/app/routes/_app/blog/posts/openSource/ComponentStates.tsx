import { CanvasScale } from '@ui/layout/CanvasScale';
import type { ComponentProps, CSSProperties } from 'react';

import { LeaderToken } from '@game/assets/faction/leader/Leader';
import { BattleWheel } from '@game/assets/generic/BattleWheel';
import { TreacheryCard } from '@game/assets/treachery/Treachery';
import { card } from '@game/data/sizes';
import { factionTokenFixtures } from '@game/fixtures/factionTokens';
import { treacheryCardFixtures } from '@game/fixtures/treacheryCards';

import { count, COUNTS } from './change';
import type { SceneProps } from './ChangeScenes';
import styles from './ComponentStates.module.css';
import { Mark } from './Mark';

/*
 * The scene for the Storybook checks: the battle wheel in each of the nine cases its story file covers, `src/game/assets/generic/BattleWheel.stories.tsx`.
 * The tiles are drawn one after another from the step's first beat on, and each gets a tick once it is drawn. When the job has passed, a tenth tile counts the other stories it drew.
 * Every tile is the site's own `BattleWheel` renderer with one story's arguments, under that story's name. The shared arguments repeat those in `BattleWheel.stories.fixture.tsx`, and what each story changes is copied from the story file: the build leaves every stories file out, so this module imports neither.
 * A change to a story there needs the same change here.
 */

type WheelProps = ComponentProps<typeof BattleWheel>;

const artwork = factionTokenFixtures.atreides;
const troop = {
  id: 'regular',
  name: 'Regular troops',
  dialed: 3,
  undialed: 2,
  artwork: {
    background: artwork.background,
    image: '/vector/troop/atreides.svg',
    star: undefined,
    hue: undefined,
    striped: undefined,
  },
} satisfies Extract<WheelProps, { state: 'revealed' }>['troops'][number];
const revealedArgs = {
  state: 'revealed',
  label: 'Atreides battle plan',
  background: artwork.background,
  strength: 3 * 1 + 2 * 0.5,
  spice: 3,
  adjustment: 0,
  troops: [troop],
} satisfies WheelProps;

/** The wheel is 170 pixels wide. The cards a plan plays fan out above it, and the ring of the hidden face runs 10 pixels outside it. */
const WHEEL = { width: 170, cardRoom: 62, margin: 12 };
const CANVAS = { width: WHEEL.width + 2 * WHEEL.margin, height: WHEEL.width + WHEEL.cardRoom + 2 * WHEEL.margin };

/** The side of a leader disc, and the width of a card, on the wheel. */
const ON_WHEEL = 60;

function leaderToken(name: string, image: ComponentProps<typeof LeaderToken>['image'], strength: string) {
  return (
    <div key={name} style={{ width: ON_WHEEL, height: ON_WHEEL }}>
      <LeaderToken
        background={artwork.background}
        image={image}
        emblem="/vector/emblem/atreides.svg"
        name={name}
        strength={strength}
      />
    </div>
  );
}

function wheelCard(front: ComponentProps<typeof TreacheryCard>) {
  return (
    <div key={front.name} style={{ width: ON_WHEEL, height: (ON_WHEEL * card.height) / card.width }}>
      <div
        style={{
          width: card.width,
          height: card.height,
          transform: `scale(${ON_WHEEL / card.width})`,
          transformOrigin: 'top left',
        }}
      >
        <TreacheryCard {...front} />
      </div>
    </div>
  );
}

const thufir = () => leaderToken('Thufir Hawat', '/image/leader/official/thufir.png', '5');
const duncan = () => leaderToken('Duncan Idaho', '/image/leader/official/duncan.png', '2');

type Story = { name: string; says: string; args: () => WheelProps };

/** The nine stories, in the story file's order, each with the arguments it passes. */
const STORIES: readonly Story[] = [
  { name: 'Revealed', says: 'a plan of 5 troops, 3 of them supported, at strength 4', args: () => revealedArgs },
  {
    name: 'Empty',
    says: 'no troops, strength 0',
    args: () => ({ ...revealedArgs, strength: 0, spice: 0, troops: [] }),
  },
  {
    name: 'WithLeader',
    says: 'Thufir Hawat in the leader slot',
    args: () => ({ ...revealedArgs, leaders: [thufir()] }),
  },
  {
    name: 'WithSeveralLeaders',
    says: 'Duncan Idaho stacked behind Thufir Hawat',
    args: () => ({ ...revealedArgs, leaders: [thufir(), duncan()] }),
  },
  {
    name: 'WithCards',
    says: 'a Maula Pistol and a Shield above the wheel, and a bonus of 1½',
    args: () => ({
      ...revealedArgs,
      cards: [treacheryCardFixtures.maulaPistol, treacheryCardFixtures.shield].map(wheelCard),
      adjustment: 1.5,
      strength: 3 * 1 + 2 * 0.5 + 1.5,
    }),
  },
  {
    name: 'MultipleTroopFaces',
    says: 'regular, elite and reserve troops in three rows',
    args: () => ({
      ...revealedArgs,
      troops: [
        { ...troop, dialed: 10, undialed: 2 },
        {
          ...troop,
          id: 'elite',
          name: 'Elite troops',
          dialed: 1,
          undialed: 0,
          artwork: { ...troop.artwork, star: '/vector/troop_modifier/star-right.svg' },
        },
        {
          ...troop,
          id: 'reserve',
          name: 'Reserve troops',
          dialed: 1,
          undialed: 0,
          artwork: { ...troop.artwork, striped: true },
        },
      ],
      spice: 12,
      adjustment: -0.5,
      strength: 10 * 1 + 2 * 0.5 + 1 * 2 + 1 * 1 - 0.5,
    }),
  },
  {
    name: 'Unrevealed',
    says: 'the hidden face, still preparing',
    args: () => ({ state: 'unrevealed', artwork, ready: false, label: 'Atreides, preparing' }),
  },
  {
    name: 'Ready',
    says: 'the hidden face with the ring that shows the plan is ready',
    args: () => ({ state: 'unrevealed', artwork, ready: true, label: 'Atreides, ready' }),
  },
  {
    name: 'Halves',
    says: 'strength 2½ with half a point taken off',
    args: () => ({ ...revealedArgs, strength: 2.5, adjustment: -0.5 }),
  },
];

/** The words for the nine stories, for a reader who cannot see the scene. */
export const COMPONENT_STATES_SUMMARY = `The battle wheel drawn once for each of the ${STORIES.length} stories in its story file, each with a tick: ${STORIES.map((story) => `${story.name}, ${story.says}`).join('; ')}.`;

export function ComponentStates({ beat, compact }: SceneProps) {
  return (
    <div
      className={styles.root}
      data-compact={compact || undefined}
      data-drawn={beat >= 1 || undefined}
      data-passed={beat >= 2 || undefined}
    >
      <div className={styles.head}>
        <span className={styles.title}>BattleWheel</span>
        <span className={styles.facts}>BattleWheel.stories.tsx · {STORIES.length} stories</span>
      </div>
      <ul className={styles.grid}>
        {STORIES.map((story, index) => (
          <StoryTile key={story.name} story={story} index={index} />
        ))}
        {/* The tenth place stands for the rest of the job: the other components' stories, drawn the same way. */}
        <li className={styles.rest} style={{ aspectRatio: `${CANVAS.width} / ${CANVAS.height}` }}>
          <Mark state="passed" />
          <strong>+{count(COUNTS.componentStories - STORIES.length)}</strong>
          <span>more stories{compact ? '' : `, in ${COUNTS.componentStoryFiles - 1} more files`}</span>
        </li>
      </ul>
    </div>
  );
}

/** One story: the wheel with that story's arguments in a thin frame, a tick on its corner, and the story's name under it. */
function StoryTile({ story, index }: Readonly<{ story: Story; index: number }>) {
  return (
    <li className={styles.tile} style={{ '--tile': index } as CSSProperties}>
      <div className={styles.shot}>
        <CanvasScale canvasWidth={CANVAS.width} canvasHeight={CANVAS.height}>
          <div className={styles.stage} style={{ padding: WHEEL.margin, paddingTop: WHEEL.cardRoom + WHEEL.margin }}>
            {/* The stories draw the hidden face in a box of the wheel's size, because that face fills whatever holds it. */}
            <div style={{ width: WHEEL.width, height: WHEEL.width }}>
              <BattleWheel {...story.args()} />
            </div>
          </div>
        </CanvasScale>
        <span className={styles.pass}>
          <Mark state="passed" />
        </span>
      </div>
      <span className={styles.name}>{story.name}</span>
    </li>
  );
}
