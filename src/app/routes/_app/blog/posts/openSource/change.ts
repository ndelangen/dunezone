/*
 * The facts of one change, for the story of how a change gets made: pull request #3168, the fix of December 23, 2026.
 * Every time is GitHub's, in UTC: the pull request, the jobs of the "PR CI" run on its last commit, the merge, and the "Deploy production" run started by hand.
 * Job names are the workflows' own. A job that runs as several shards is one entry, from the first shard's start to the last one's end, and a job's times are those of the attempt it passed in.
 *
 * The story has eight steps, and a step plays in beats: beat 0 is what shows when the reader arrives, and each later beat follows after its wait.
 * A place in the story is a step and a beat, and everything the figure shows is read from that place alone, so scrolling back plays a step again and a jump lands on a whole picture.
 * Beat 0 is also where a step's scene stands still before it plays: what moves starts at beat 1, so a step played a second time starts from rest.
 */

export const PULL_REQUEST = {
  number: 3168,
  title: 'Fix two Play crashes: older Safari, and canvases over the GPU limit',
  opened: '02:05:53',
  commit: '5eabab0',
  commits: 3,
  added: 144,
  removed: 15,
  merged: '09:47:32',
  mergeCommit: '0ebd13b',
  files: [
    { path: 'bun.lock', added: 2, removed: 3 },
    { path: 'package.json', added: 1, removed: 0 },
    { path: 'scripts/dependency-audit.ts', added: 10, removed: 1 },
    { path: 'src/app/widgets/tabletop/TabletopCanvas.tsx', added: 3, removed: 1 },
    { path: 'src/app/widgets/tabletop/canvasSizeLimit.test.ts', added: 28, removed: 0 },
    { path: 'src/app/widgets/tabletop/canvasSizeLimit.ts', added: 35, removed: 0 },
    { path: 'src/shared/asset-publishing/publishedThumbnail.test.ts', added: 27, removed: 2 },
    { path: 'src/shared/asset-publishing/publishedThumbnail.ts', added: 22, removed: 8 },
    { path: 'src/shared/changelog/releases.ts', added: 16, removed: 0 },
  ],
} as const;

/**
 * What the jobs of the run counted, from their own logs: every one of these passed.
 * The `test` job ran two suites, of 62 and 6,681 tests in 12 and 816 files.
 * The seven `storybook` shards drew 889, 528, 456, 106, 45, 33 and 17 stories;
 * the first two are the components and the pages.
 * The three `e2e_docker` shards ran 22, 13 and 4 tests.
 * The three `hosted_play` shards played six games between them, and `hosted_play_webgpu` played one more.
 * The visual review photographed two screens.
 */
export const COUNTS = {
  unitTests: 6743,
  unitTestFiles: 828,
  stories: 2074,
  componentStories: 889,
  componentStoryFiles: 277,
  pageStories: 528,
  pageStoryFiles: 94,
  endToEndTests: 39,
  games: 6,
  reviewedScreens: 2,
} as const;

/** A count as the story writes it: 6,743. */
export function count(value: number) {
  return value.toLocaleString('en-US');
}

/** A place in the story as one number, so two places compare. No step has ten beats. */
export function place(step: number, beat: number) {
  return step * 10 + beat;
}

export type GateState = 'waiting' | 'checking' | 'passed';

/** From a place on, a gate is in a state; once it has passed it says when. */
type Moment = readonly [from: number, state: GateState, says?: string];

export type Gate = Readonly<{
  name: string;
  /** How many shards the job ran as, when more than one. */
  shards?: number;
  /** A check the change has to pass, what follows once every check has, or the site the change ends on. */
  kind: 'check' | 'then' | 'end';
  moments: readonly Moment[];
}>;

/**
 * What the change passes on its way to the site, in the order the story takes it: the checks, then the merge and the release.
 * The jobs of one run start together, and the story follows them one at a time, so the end times do not rise down the list.
 */
export const GATES: readonly Gate[] = [
  {
    name: 'lint',
    kind: 'check',
    moments: [
      [place(1, 0), 'checking'],
      [place(1, 2), 'passed', '02:15:15'],
    ],
  },
  {
    name: 'build + 5 more',
    kind: 'check',
    moments: [
      [place(1, 0), 'checking'],
      [place(1, 3), 'passed', '02:20:06'],
    ],
  },
  {
    name: 'test',
    kind: 'check',
    moments: [
      [place(1, 0), 'checking'],
      [place(1, 4), 'passed', '02:25:04'],
    ],
  },
  {
    name: 'storybook (components)',
    kind: 'check',
    moments: [
      [place(2, 0), 'checking'],
      [place(2, 2), 'passed', '02:18:10'],
    ],
  },
  {
    name: 'storybook (pages)',
    kind: 'check',
    moments: [
      [place(3, 0), 'checking'],
      [place(3, 4), 'passed', '02:24:54'],
    ],
  },
  {
    name: 'hosted_play',
    shards: 3,
    kind: 'check',
    moments: [
      [place(4, 0), 'checking'],
      [place(4, 3), 'passed', '02:23:04'],
    ],
  },
  {
    name: 'hosted_play_webgpu',
    kind: 'check',
    moments: [
      [place(4, 4), 'checking'],
      [place(4, 5), 'passed', '02:36:06'],
    ],
  },
  {
    name: 'ci_ok',
    kind: 'check',
    moments: [
      [place(4, 5), 'checking'],
      [place(4, 6), 'passed', '02:36:14'],
    ],
  },
  {
    name: 'visual_review',
    shards: 3,
    kind: 'check',
    moments: [
      [place(5, 0), 'checking'],
      [place(5, 3), 'passed', '02:39:13'],
    ],
  },
  {
    name: 'merge',
    kind: 'then',
    moments: [
      [place(6, 1), 'checking'],
      [place(6, 2), 'passed', '09:47:32'],
    ],
  },
  {
    name: 'deploy',
    kind: 'then',
    moments: [
      [place(7, 1), 'checking'],
      [place(7, 4), 'passed', '09:51:10'],
    ],
  },
  { name: 'dune.zone', kind: 'end', moments: [[place(7, 4), 'passed']] },
];

/** The checks among the gates: what the tally counts. */
export const CHECKS = GATES.filter((gate) => gate.kind === 'check');

/** What a gate shows at a place: its last moment at or before it, or waiting. */
export function gateAt(gate: Gate, at: number): Readonly<{ state: GateState; says: string }> {
  const moment = gate.moments.findLast(([from]) => from <= at);
  return moment ? { state: moment[1], says: moment[2] ?? '' } : { state: 'waiting', says: '' };
}

/** How many of the checks have passed at a place. */
export function checksPassed(at: number) {
  return CHECKS.filter((gate) => gateAt(gate, at).state === 'passed').length;
}

/** The gate the change stands at: the first it has not passed, or the last one once it has passed them all. */
export function standsAt(at: number) {
  const next = GATES.findIndex((gate) => gateAt(gate, at).state !== 'passed');
  return next === -1 ? GATES.length - 1 : next;
}

export function gateLabel(gate: Gate) {
  return gate.shards ? `${gate.name} ×${gate.shards}` : gate.name;
}

/** One beat of a step: how long after the beat before it this one comes, and what the stage says while it is up. */
type Beat = Readonly<{
  wait: number;
  /** The check the stage names, when it is not the scene's own. */
  label?: string;
  /** What that check asks, when it is not the scene's own question. */
  asks?: string;
  state: GateState;
  /** The verdict the stage stamps: a word, and a time once there is one. */
  says: string;
  /** What is happening on the stage, in one plain sentence. */
  caption: string;
}>;

export type Scene = Readonly<{
  /** What the stage calls the check at work. */
  label: string;
  /** What the check asks of the change, in plain words. The scene is the answer. */
  asks: string;
  beats: readonly Beat[];
}>;

/** How long the replay of a run's jobs takes, in milliseconds: the "PR CI" jobs of step 2 and the "Deploy production" jobs of step 8. */
export const REPLAY = { code: 4200, deploy: 5200 };

/** The eight steps, each with what its check is called, what it asks, and the beats it plays. */
export const SCENES: readonly Scene[] = [
  {
    label: `pull request #${PULL_REQUEST.number}`,
    asks: 'What stands between a fix and the site?',
    beats: [
      {
        wait: 0,
        state: 'waiting',
        says: `opened ${PULL_REQUEST.opened}`,
        caption: 'A fix for two crashes at the game table. It changes nine files.',
      },
      {
        wait: 1800,
        state: 'waiting',
        says: `0 of ${CHECKS.length} passed`,
        caption: 'Nine checks, then the merge, then the release. None has run yet.',
      },
    ],
  },
  {
    /* A job passes when the replay's clock reaches its end time, so the waits add up to each end time's share of the replay. */
    label: 'lint · build · test',
    asks: 'Is the code sound?',
    beats: [
      {
        wait: 0,
        state: 'checking',
        says: 'checking',
        caption: 'Three jobs read the code at once. Their twelve minutes, replayed.',
      },
      {
        wait: 500,
        state: 'checking',
        says: 'checking',
        caption: 'Three jobs read the code at once. Their twelve minutes, replayed.',
      },
      {
        wait: 910,
        label: 'lint',
        state: 'passed',
        says: 'passed 02:15:15',
        caption: 'lint passes. The code keeps to the rules, and its types add up.',
      },
      {
        wait: 1360,
        label: 'build + 5 more',
        state: 'passed',
        says: 'passed 02:20:06',
        caption: 'The site builds, and five more jobs pass beside it.',
      },
      {
        wait: 1390,
        label: 'test',
        state: 'passed',
        says: 'passed 02:25:04',
        caption: `All ${count(COUNTS.unitTests)} unit tests pass. The code is sound.`,
      },
    ],
  },
  {
    label: 'storybook (components)',
    asks: 'Does every piece draw, in every case?',
    beats: [
      {
        wait: 0,
        state: 'checking',
        says: 'checking',
        caption: 'Storybook draws each component the way its stories describe.',
      },
      {
        wait: 700,
        state: 'checking',
        says: 'checking',
        caption: 'This is the battle wheel. It has nine cases, and each one is drawn.',
      },
      {
        wait: 2300,
        state: 'passed',
        says: 'passed 02:18:10',
        caption: `All nine draw. So do the job\u2019s other ${count(COUNTS.componentStories - 9)} stories.`,
      },
    ],
  },
  {
    label: 'storybook (pages)',
    asks: 'Does every page fit its window?',
    beats: [
      {
        wait: 0,
        state: 'checking',
        says: 'checking',
        caption: 'Now whole pages. Each one opens in three windows.',
      },
      {
        wait: 800,
        state: 'checking',
        says: 'checking',
        caption: 'A phone, 390 pixels wide. One tool to a row. It fits.',
      },
      {
        wait: 1100,
        state: 'checking',
        says: 'checking',
        caption: 'A tablet, 768 pixels wide. Two to a row. It fits.',
      },
      {
        wait: 1100,
        state: 'checking',
        says: 'checking',
        caption: 'A laptop, 1100 pixels wide. Five to a row. It fits.',
      },
      {
        wait: 1100,
        state: 'passed',
        says: 'passed 02:24:54',
        caption: `No page runs wider than its window. All ${count(COUNTS.pageStories)} page stories pass.`,
      },
    ],
  },
  {
    label: 'hosted_play ×3',
    asks: 'Does every screen show what it should?',
    beats: [
      {
        wait: 0,
        state: 'checking',
        says: 'checking',
        caption: 'A game server starts. Two players and an observer open their browsers.',
      },
      {
        wait: 1100,
        state: 'checking',
        says: 'checking',
        caption: 'Player A takes 7 spice from the bank. Every screen records it.',
      },
      {
        wait: 1300,
        state: 'checking',
        says: 'checking',
        caption: 'Player A collects it. Only Player A\u2019s screen shows the reserve reach 17.',
      },
      {
        wait: 1400,
        state: 'passed',
        says: 'passed 02:23:04',
        caption: 'The check reads all three screens. Public matches, private stays private.',
      },
      {
        wait: 1700,
        label: 'hosted_play_webgpu',
        asks: 'Does the table draw on a graphics card?',
        state: 'checking',
        says: 'checking',
        caption: 'A seventh game is played, on a machine that has one.',
      },
      {
        wait: 1400,
        label: 'hosted_play_webgpu',
        asks: 'Does the table draw on a graphics card?',
        state: 'passed',
        says: 'passed 02:36:06',
        caption: 'The table, a held token and a spice stack all draw.',
      },
      {
        wait: 1500,
        label: 'ci_ok',
        asks: 'Has every job passed?',
        state: 'passed',
        says: 'passed 02:36:14',
        caption: 'Every one. ci_ok turns green, and a merge waits for it.',
      },
    ],
  },
  {
    label: 'visual_review ×3',
    asks: 'Does it look right?',
    beats: [
      {
        wait: 0,
        state: 'checking',
        says: 'checking',
        caption: 'The review photographs the faction page on main and on the branch.',
      },
      {
        wait: 1700,
        state: 'checking',
        says: 'checking',
        caption: 'It lays one picture over the other, and a slider wipes between them.',
      },
      {
        wait: 3000,
        state: 'checking',
        says: 'checking',
        caption: 'The pixels that differ turn pink: 227 of them, a new count in the header.',
      },
      {
        wait: 1900,
        state: 'passed',
        says: 'passed 02:39:13',
        caption: 'A person looks, and sees the change that was meant.',
      },
    ],
  },
  {
    label: 'merge',
    asks: 'May it join the main line?',
    beats: [
      {
        wait: 0,
        label: `pull request #${PULL_REQUEST.number}`,
        state: 'passed',
        says: `${CHECKS.length} of ${CHECKS.length} passed`,
        caption: 'Every job of the run is green.',
      },
      {
        wait: 1900,
        state: 'checking',
        says: 'merging',
        caption: 'Only now may the branch join the main line.',
      },
      {
        wait: 1600,
        state: 'passed',
        says: `merged ${PULL_REQUEST.merged}`,
        caption: 'It merges at 09:47, seven hours after its last check.',
      },
    ],
  },
  {
    /* From the second beat on the release's jobs are replayed: the gate passes and the site goes live where the replay's clock reaches those times. */
    label: 'deploy',
    asks: 'When does it reach the players?',
    beats: [
      {
        wait: 0,
        state: 'waiting',
        says: 'daily release left 02:52',
        caption: 'Merged changes leave with the daily release. That day\u2019s had left at 02:52.',
      },
      {
        wait: 1900,
        state: 'checking',
        says: 'started by hand 09:47:50',
        caption: 'A fix for a live crash need not wait. The release is started by hand.',
      },
      {
        wait: 1280,
        label: 'release_gate',
        asks: 'Does production still need this commit?',
        state: 'passed',
        says: 'passed 09:48:14',
        caption: 'It does, so the release goes ahead.',
      },
      {
        wait: 1400,
        state: 'checking',
        says: 'deploying',
        caption: 'The site is built, released and smoke tested.',
      },
      {
        wait: 1650,
        state: 'passed',
        says: 'live 09:51:10',
        caption: 'Live on dune.zone at 09:51, four minutes after the merge.',
      },
    ],
  },
];

/** The last beat of a step. */
export function lastBeat(step: number) {
  return (SCENES[step]?.beats.length ?? 1) - 1;
}
