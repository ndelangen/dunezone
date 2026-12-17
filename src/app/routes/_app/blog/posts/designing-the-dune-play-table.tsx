import { Section } from '@ui/block/Section';

import { BulletList, Figure, Lead, Paragraph, PostLink } from '../postContent';
import { TableStory } from './playTable/TableStory';
import type { Shot, StoryChapter } from './playTable/TableStory';

const IMAGES = '/web/blog/designing-the-dune-play-table';
/** Every screenshot in this post is a 1440 by 900 capture of the real table. */
const SCREEN = 900 / 1440;

/*
 * The screenshots the story moves through, each with the caption it carries under it.
 * The tutorial's picture comes from another post and has the same proportions, so it shares the stage with the rest.
 */
const TODAY: Shot = {
  imageKey: `${IMAGES}/table-today.jpg`,
  alt: 'The Dune Play table today: the Arrakis board fills the screen, a small phase chip sits top left, Next phase top right, a column of panel icons on the right edge and a bar of faction tokens at the bottom',
  caption: 'The table as it is today. Almost everything you see is the game.',
};
const FIRST_TABLE: Shot = {
  imageKey: `${IMAGES}/first-table.jpg`,
  alt: 'The first Dune Play table inside Dune Zone, 8 September: a small 3D board in the top half and a Controls area with a selected piece and a debug storm control below it',
  caption: '8 September. The table\u2019s first day inside Dune Zone.',
};
const ONE_TAB_SET: Shot = {
  imageKey: `${IMAGES}/one-tab-set.jpg`,
  alt: 'The table on 15 September: the board on top, and below it one panel with a column of tabs on its left edge, showing the Storm phase',
  caption: '15 September. One panel under the board, with its tabs down the left side.',
};
const TWO_TAB_SETS: Shot = {
  imageKey: `${IMAGES}/two-tab-sets.jpg`,
  alt: 'The table on 2 October: below the board, a Controls panel showing leaders and cards in hand on the left, and a Players panel with a chat on the right',
  caption: '2 October. Game tabs on the left, players and chat on the right.',
};
const FLOATING_HEADER: Shot = {
  imageKey: `${IMAGES}/floating-header.jpg`,
  alt: 'The table on 12 October: the board now reaches the top of the screen, with a phase chip top left, Next phase and a gear top right, and a round camera dial; the two tab panels still sit below',
  caption: '12 October. No more header bar: the board runs to the top.',
};
const THREE_COLUMNS: Shot = {
  imageKey: `${IMAGES}/three-columns.jpg`,
  alt: 'The three-column layout on 17 October: the hand on the left, the board in a narrow middle column, and the players and chat on the right',
  caption: '17 October. Three columns, with the table in the middle.',
};
const COMPASS_OPEN: Shot = {
  imageKey: `${IMAGES}/compass-open.jpg`,
  alt: 'The compass open over the table on 25 October: a search box in the centre, Battle plan above, Hand and spice and Hidden zone to the left, Table chat and Ally chat to the right, and a list of suggested panels and commands below',
  caption: '25 October. The compass: a panel in every direction and search in the middle.',
  entrance: 'iris',
};
const COMPASS_PANELS: Shot = {
  imageKey: `${IMAGES}/compass-panels.jpg`,
  alt: 'Three panels open at once during a battle: Hand and spice pinned bottom left, the Battle plan in the middle and a chat with the Spacing Guild pinned bottom right',
  caption: 'Hand, battle plan and a chat, all open at once.',
};
const TUTORIAL: Shot = {
  imageKey: '/web/blog/learn-to-play-dune-online/meet-arrakis.jpg',
  alt: 'The first chapter of the dune.zone tutorial: a list of tasks on the left, and an arrow pointing at the centre of the Arrakis board',
  caption: 'The first tutorial chapter.',
};
const BEFORE_DOCK: Shot = {
  imageKey: `${IMAGES}/before-panel-dock.jpg`,
  alt: 'The table on 8 November, before the panel dock: the board with the camera dial top right and nothing on the right edge',
  caption: 'Before: 8 November. The panels are all behind Space.',
};
const PANEL_DOCK: Shot = {
  imageKey: `${IMAGES}/panel-dock.jpg`,
  alt: 'The table today with the panel dock: the same board with a column of panel icons on the right edge',
  caption: 'After: every panel on the right edge.',
  entrance: 'wipe',
};

/*
 * The rail under the stage counts days from the first screenshot, 8 September, to the day of the last one.
 * It marks the day of every dated screenshot, and the day the panel dock arrived.
 */
const DAY = { sep8: 0, sep15: 7, oct2: 24, oct12: 34, oct17: 39, oct25: 47, nov8: 61, dec1: 84, today: 90 };
const MONTHS = [
  { day: 0, name: 'Sep' },
  { day: 23, name: 'Oct' },
  { day: 54, name: 'Nov' },
  { day: 84, name: 'Dec' },
];

/*
 * The table's history, a step at a time.
 * Each step names its screenshot and, as fractions of the 1440 by 900 frame, the part of the table it is about:
 * `view` is where the camera closes in, `rings` are the parts it outlines.
 */
const CHAPTERS: readonly StoryChapter[] = [
  {
    steps: [
      {
        shot: TODAY,
        day: DAY.today,
        stamp: 'Today',
        stills: [TODAY],
        body: (
          <Paragraph>
            Every picture here is the real table at that point in time. I went back to the code as it was on each date
            and took the same kind of screenshot, so you can see exactly what changed and why.
          </Paragraph>
        ),
      },
    ],
  },
  {
    title: 'One set of tabs, then two',
    steps: [
      {
        shot: FIRST_TABLE,
        day: DAY.sep8,
        stamp: '8 Sep',
        rings: [
          { x: 0.672, y: 0.02, w: 0.322, h: 0.052 },
          { x: 0.09, y: 0.508, w: 0.82, h: 0.27 },
        ],
        stills: [FIRST_TABLE],
        body: (
          <Paragraph>
            Dune Play started as its own little app. On 8 September the table moved into Dune Zone, at an address nobody
            could find yet. It had a header with the phase and four camera buttons, and a controls area under the board.
          </Paragraph>
        ),
      },
      {
        shot: ONE_TAB_SET,
        day: DAY.sep15,
        stamp: '15 Sep',
        view: { x: 0.04, y: 0.69, w: 0.44, h: 0.31 },
        rings: [{ x: 0.066, y: 0.712, w: 0.04, h: 0.276 }],
        stills: [ONE_TAB_SET],
        body: (
          <Paragraph>
            For the controls I went with a single tabbed interface. It seemed the obvious thing: one panel under the
            board, one tab per topic.
          </Paragraph>
        ),
      },
      {
        shot: TWO_TAB_SETS,
        day: DAY.oct2,
        stamp: '2 Oct',
        rings: [
          { x: 0.022, y: 0.533, w: 0.475, h: 0.455 },
          { x: 0.504, y: 0.533, w: 0.475, h: 0.455 },
        ],
        stills: [TWO_TAB_SETS],
        body: (
          <Paragraph>
            Then I split it in two. One set held all the game tabs: your hand, the phase, the spice, the log. The other
            held the players and their chats. That way you could talk to someone and keep your hand in view.
          </Paragraph>
        ),
      },
    ],
  },
  {
    title: 'Giving the board more room',
    steps: [
      {
        shot: FLOATING_HEADER,
        day: DAY.oct12,
        stamp: '12 Oct',
        rings: [
          { x: 0.006, y: 0.008, w: 0.108, h: 0.116 },
          { x: 0.838, y: 0.008, w: 0.156, h: 0.066 },
          { x: 0.916, y: 0.352, w: 0.078, h: 0.142 },
        ],
        stills: [FLOATING_HEADER],
        body: (
          <Paragraph>
            The header was the first thing to go. On 11 October the solid bar on top made way for small chips that float
            over the table, and the four camera buttons became one dial.
          </Paragraph>
        ),
      },
      {
        shot: THREE_COLUMNS,
        day: DAY.oct17,
        stamp: '17 Oct',
        rings: [
          { x: 0.006, y: 0.01, w: 0.246, h: 0.98 },
          { x: 0.788, y: 0.01, w: 0.206, h: 0.98 },
        ],
        stills: [THREE_COLUMNS],
        body: (
          <Paragraph>
            Next I added a layout where the two tab sets sandwiched the 3D scene: controls on the left, the table in the
            middle, players and chat on the right. You could pick it from the game menu and drag both edges.
          </Paragraph>
        ),
      },
      {
        shot: THREE_COLUMNS,
        day: DAY.oct17,
        stamp: '17 Oct',
        rings: [{ x: 0.262, y: 0.006, w: 0.516, h: 0.988 }],
        body: (
          <Paragraph>
            Then I got feedback that the 3D scene should be as visible as possible. Looking at that screenshot, that is
            fair. The board is the game, and here it gets about half the screen.
          </Paragraph>
        ),
      },
    ],
  },
  {
    title: 'Playing against myself',
    steps: [
      {
        shot: THREE_COLUMNS,
        day: DAY.oct17,
        stamp: '17 Oct',
        view: { x: 0, y: 0, w: 0.42, h: 0.42 },
        rings: [{ x: 0.01, y: 0.014, w: 0.076, h: 0.2 }],
        body: (
          <Paragraph>
            My first playtest was me against myself, in two browsers. It immediately became obvious that you really need
            several panels open at once. You want your hand, the battle plan and a chat with your ally all at the same
            time. Tabs only ever show one.
          </Paragraph>
        ),
      },
      {
        shot: COMPASS_OPEN,
        day: DAY.oct25,
        stamp: '25 Oct',
        view: { x: 0.17, y: 0.2, w: 0.66, h: 0.6 },
        stills: [COMPASS_OPEN],
        body: (
          <Paragraph>
            So I looked for ways to combine panels and have them take slots in the screen. I tried a lot of them, and
            landed on something like a compass. Press Space and it opens in the middle of the table. Each direction is a
            panel, and in the centre is a search box that finds any panel or command, like Next phase or a camera view.
          </Paragraph>
        ),
      },
      {
        shot: COMPASS_PANELS,
        day: DAY.oct25,
        stamp: '25 Oct',
        rings: [
          { x: 0.008, y: 0.527, w: 0.272, h: 0.461 },
          { x: 0.297, y: 0.35, w: 0.405, h: 0.572 },
          { x: 0.721, y: 0.527, w: 0.272, h: 0.461 },
        ],
        stills: [COMPASS_PANELS],
        body: (
          <Paragraph>
            Panels open in the middle of the table, or you pin them to the bottom corners, where they stay while you
            play. The tab panels and the three columns were gone, and the board finally had the whole screen.
          </Paragraph>
        ),
      },
    ],
  },
  {
    title: 'Teaching it, and making things easier to find',
    steps: [
      {
        shot: TUTORIAL,
        day: DAY.oct25,
        stamp: 'Tutorial',
        rings: [{ x: 0.004, y: 0.006, w: 0.272, h: 0.988 }],
        stills: [TUTORIAL],
        body: (
          <Paragraph>
            I personally felt the compass was really useful, but it did need teaching. So I wrote tutorials: 21 short
            chapters that run on the real table, which I wrote about in{' '}
            <PostLink to="/blog/$postSlug" params={{ postSlug: 'learn-to-play-dune-online' }}>
              Learn to play Dune online
            </PostLink>
            .
          </Paragraph>
        ),
      },
      {
        shot: BEFORE_DOCK,
        day: DAY.nov8,
        stamp: '8 Nov',
        view: { x: 0.28, y: 0.6, w: 0.44, h: 0.4 },
        rings: [{ x: 0.305, y: 0.926, w: 0.39, h: 0.066 }],
        caption: null,
        body: (
          <>
            <Paragraph>
              The tutorials weren&rsquo;t a massive success. So I&rsquo;ve been making the obvious actions easier to
              find, right where your eyes already are:
            </Paragraph>
            <BulletList>
              <li>Your own faction token in the bottom bar opens your hand and spice.</li>
              <li>Right-click a piece on the table to take it into your hand.</li>
              <li>Right-click another faction&rsquo;s token to offer them an alliance.</li>
              <li>During a battle, your hand leads you to the battle plan.</li>
              <li>Right-click the Spice Bank to take any amount from 1 to 14, or drag spice straight out of it.</li>
            </BulletList>
          </>
        ),
      },
      {
        shot: BEFORE_DOCK,
        day: DAY.nov8,
        stamp: '8 Nov',
        caption: null,
        body: (
          <Paragraph>
            Figuring out where players would look for things is something I can only really see once people start
            playing. Several of the changes above came straight out of the playtest on 10 November.
          </Paragraph>
        ),
      },
    ],
  },
  {
    title: 'A dock for every panel',
    steps: [
      {
        shot: BEFORE_DOCK,
        day: DAY.nov8,
        stamp: '8 Nov',
        view: { x: 0.5, y: 0.25, w: 0.5, h: 0.58 },
        rings: [{ x: 0.953, y: 0.31, w: 0.041, h: 0.47 }],
        body: (
          <Paragraph>
            After the second full six-player playtest, people struggled with knowing which panels existed and how to get
            to them. The compass hides them until you press Space, and if you don&rsquo;t know it&rsquo;s there, you
            don&rsquo;t know what&rsquo;s inside.
          </Paragraph>
        ),
      },
      {
        shot: PANEL_DOCK,
        day: DAY.dec1,
        stamp: '1 Dec',
        view: { x: 0.5, y: 0.25, w: 0.5, h: 0.58 },
        rings: [{ x: 0.953, y: 0.31, w: 0.041, h: 0.47 }],
        stills: [BEFORE_DOCK, PANEL_DOCK],
        body: (
          <Paragraph>
            So on 1 December I added a sidebar on the right with every panel in it. One click opens a panel, and a
            second click closes it. A small badge tells you when something new is waiting: a change to your hand, an
            alliance offer or a request for a seat. The compass is still there for anyone who likes the keyboard.
          </Paragraph>
        ),
      },
      {
        shot: PANEL_DOCK,
        day: DAY.today,
        stamp: 'Today',
        body: <Paragraph>That&rsquo;s the iteration we&rsquo;re at right now.</Paragraph>,
      },
    ],
  },
];

export default function Post() {
  return (
    <>
      <Lead>
        Dune Play is out. You can open the lobby, create a game and sit down at the table with five friends. Getting the
        table&rsquo;s layout right took a lot more rounds than I expected, so this post walks through every one of them.
      </Lead>
      <TableStory chapters={CHAPTERS} marks={Object.values(DAY)} months={MONTHS} />
      <ThinkingSection />
      <FeedbackSection />
    </>
  );
}

function ThinkingSection() {
  return (
    <Section title="Staying out of your way">
      <Paragraph>
        My hope is still that the UI stays out of your way as much as possible. You came to play Dune, not to click
        through menus. Every round above gave the board a bit more of the screen and moved the controls a bit closer to
        the piece or the moment they belong to.
      </Paragraph>
      <Paragraph>Here is how a change to the table gets made:</Paragraph>
      <BulletList>
        <li>
          I see every visible change working in Storybook before it ships, often as several versions side by side. The
          ping had five looks to choose from, the bidder seven shapes.
        </li>
        <li>Each playtest ends in a list of feedback, and every point gets a decision or a fix.</li>
        <li>
          On a very big screen, the panels and cards grow in steps with it, and an Interface size setting in the game
          menu lets you fine-tune it.
        </li>
      </BulletList>
    </Section>
  );
}

function FeedbackSection() {
  return (
    <Section title="Tell me where you looked">
      <Paragraph>
        This is where I need you. If you play a game and go looking for something you can&rsquo;t find, I want to know:
        what you were trying to do, and where you expected it to be. Inside a game, the Report a bug panel sends me your
        message together with the game&rsquo;s state, so I can see exactly what you saw.
      </Paragraph>
      <Paragraph>
        Open the <PostLink to="/play">lobby</PostLink> to start a game, or try the{' '}
        <PostLink to="/tutorial">tutorial</PostLink> first. I&rsquo;ll keep moving things until they&rsquo;re where you
        look for them.
      </Paragraph>
      <Figure
        imageKey={`${IMAGES}/battle-today.jpg`}
        alt="A battle on today's table: the two faction tokens face each other in a callout over the board, the Battle plan panel is open, and the panel dock runs down the right edge"
        aspect={SCREEN}
        caption="A battle on today&rsquo;s table. Where would you look first?"
      />
    </Section>
  );
}
