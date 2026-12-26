/*
 * The facts of one change, for the story of how a change gets made: pull request #3168, the fix of December 23, 2026.
 * Every time is GitHub's, in UTC: the pull request, the jobs of the "PR CI" run on its last commit, the merge, and the "Deploy production" run started by hand.
 * Job names are the workflows' own. A job that runs as several shards is one entry, from the first shard's start to the last one's end, and a job's times are those of the attempt it passed in.
 *
 * The story has ten steps, and a step plays in beats: beat 0 is what shows when the reader arrives, and each later beat follows after its wait.
 * A place in the story is a step and a beat, and everything the figure shows is read from that place alone, so scrolling back plays a step again and a jump lands on a whole picture.
 * Beat 0 is also where a step's scene stands still before it plays: what moves starts at beat 1, so a step played a second time starts from rest.
 */

/** What a changed file is for. */
export type FileKind = 'fix' | 'test' | 'libraries' | 'news';

/** What the story calls each kind of file, on the tag a file wears. */
export const FILE_KINDS: Readonly<Record<FileKind, string>> = {
  fix: 'fix',
  test: 'test',
  libraries: 'libraries',
  news: 'what\u2019s new',
};

/** The colour each kind wears, by the name the story's stylesheet gives it. */
export const KIND_COLORS: Readonly<Record<FileKind, string>> = {
  fix: 'var(--story-fix)',
  test: 'var(--story-test)',
  libraries: 'var(--story-libraries)',
  news: 'var(--story-news)',
};

type ChangedFile = Readonly<{
  path: string;
  added: number;
  removed: number;
  kind: FileKind;
  /** A file the pull request adds, where the others it only changes. */
  fresh?: boolean;
}>;

/*
 * The nine files, in GitHub's order, each with what it is for.
 * Three are the fix: the table's canvas and its new size limit, and the code that sizes published images.
 * Two test it. Three pin a library and tell the dependency audit what to skip. One is the entry for the What's new page.
 */
const FILES: readonly ChangedFile[] = [
  { path: 'bun.lock', added: 2, removed: 3, kind: 'libraries' },
  { path: 'package.json', added: 1, removed: 0, kind: 'libraries' },
  { path: 'scripts/dependency-audit.ts', added: 10, removed: 1, kind: 'libraries' },
  { path: 'src/app/widgets/tabletop/TabletopCanvas.tsx', added: 3, removed: 1, kind: 'fix' },
  { path: 'src/app/widgets/tabletop/canvasSizeLimit.test.ts', added: 28, removed: 0, kind: 'test', fresh: true },
  { path: 'src/app/widgets/tabletop/canvasSizeLimit.ts', added: 35, removed: 0, kind: 'fix', fresh: true },
  { path: 'src/shared/asset-publishing/publishedThumbnail.test.ts', added: 27, removed: 2, kind: 'test' },
  { path: 'src/shared/asset-publishing/publishedThumbnail.ts', added: 22, removed: 8, kind: 'fix' },
  { path: 'src/shared/changelog/releases.ts', added: 16, removed: 0, kind: 'news' },
];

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
  files: FILES,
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

/**
 * What three of the run's jobs printed, from their logs.
 * `lint` ended its rules with "Found 0 warnings and 0 errors" and "Finished in 28.7s on 3668 files with 221 rules", and its formatter looked at 4126 files.
 * `generate_and_build` printed "6437 modules transformed" and "built in 43.27s" for the browser, "1873 modules transformed" and "built in 9.58s" for the server, "Prerendered 60 pages", and its budget for what a page loads first: "startup JavaScript: 1153438/1250000 bytes in 8 files".
 */
export const LINT = { files: 3668, rules: 221, seconds: '28.7', formatted: 4126 } as const;
export const BUILD = {
  modules: 6437,
  seconds: '43.27',
  serverModules: 1873,
  serverSeconds: '9.58',
  pages: 60,
  startupBytes: 1_153_438,
  startupBudget: 1_250_000,
} as const;

/** A count as the story writes it: 6,743. */
export function count(value: number) {
  return value.toLocaleString('en-US');
}

/** A size in bytes as megabytes: 1.15. */
export function megabytes(bytes: number) {
  return (bytes / 1_000_000).toFixed(2);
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
      [place(1, 3), 'passed', '02:15:15'],
    ],
  },
  {
    name: 'generate_and_build',
    kind: 'check',
    moments: [
      [place(2, 0), 'checking'],
      [place(2, 4), 'passed', '02:16:29'],
    ],
  },
  {
    name: 'test',
    kind: 'check',
    moments: [
      [place(3, 0), 'checking'],
      [place(3, 5), 'passed', '02:25:04'],
    ],
  },
  {
    name: 'storybook (components)',
    kind: 'check',
    moments: [
      [place(4, 0), 'checking'],
      [place(4, 2), 'passed', '02:18:10'],
    ],
  },
  {
    name: 'storybook (pages)',
    kind: 'check',
    moments: [
      [place(5, 0), 'checking'],
      [place(5, 4), 'passed', '02:24:54'],
    ],
  },
  {
    name: 'hosted_play',
    shards: 3,
    kind: 'check',
    moments: [
      [place(6, 0), 'checking'],
      [place(6, 3), 'passed', '02:23:04'],
    ],
  },
  {
    name: 'hosted_play_webgpu',
    kind: 'check',
    moments: [
      [place(6, 4), 'checking'],
      [place(6, 5), 'passed', '02:36:06'],
    ],
  },
  {
    name: 'ci_ok',
    kind: 'check',
    moments: [
      [place(6, 5), 'checking'],
      [place(6, 6), 'passed', '02:36:14'],
    ],
  },
  {
    name: 'visual_review',
    shards: 3,
    kind: 'check',
    moments: [
      [place(7, 0), 'checking'],
      [place(7, 3), 'passed', '02:39:13'],
    ],
  },
  {
    name: 'merge',
    kind: 'then',
    moments: [
      [place(8, 1), 'checking'],
      [place(8, 2), 'passed', '09:47:32'],
    ],
  },
  {
    name: 'deploy',
    kind: 'then',
    moments: [
      [place(9, 1), 'checking'],
      [place(9, 4), 'passed', '09:51:10'],
    ],
  },
  { name: 'dune.zone', kind: 'end', moments: [[place(9, 4), 'passed']] },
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

/** How long the replay of the release's jobs takes, in milliseconds: the "Deploy production" jobs of the last step. */
export const REPLAY = 5200;

/** The ten steps, each with what its check is called, what it asks, and the beats it plays. */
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
        wait: 2400,
        state: 'waiting',
        says: `0 of ${CHECKS.length} passed`,
        caption: 'Nine checks, then the merge, then the release. None has run yet.',
      },
    ],
  },
  {
    /* The file is read during the second beat, a line every 420 milliseconds, so the third follows once the last line has its tick. */
    label: 'lint',
    asks: 'Does every line keep to the rules?',
    beats: [
      {
        wait: 0,
        state: 'checking',
        says: 'checking',
        caption: 'Lint opens one of the fix\u2019s new files.',
      },
      {
        wait: 900,
        state: 'checking',
        says: 'checking',
        caption: 'It reads the file line by line, and holds each line to the rules.',
      },
      {
        wait: 3900,
        state: 'checking',
        says: 'checking',
        caption: `Not one line breaks a rule, in this file or the ${count(LINT.files - 1)} others.`,
      },
      {
        wait: 2000,
        state: 'passed',
        says: 'passed 02:15:15',
        caption: 'The job also checks the formatting, the types and the style sheets.',
      },
    ],
  },
  {
    /* The build's log gives the order: the modules, the budget, the browser's site, the server's site, the pages. The pages take about two and a half seconds to draw. */
    label: 'generate_and_build',
    asks: 'Does the site still build?',
    beats: [
      {
        wait: 0,
        state: 'checking',
        says: 'checking',
        caption: 'The nine files join the rest of the site\u2019s source.',
      },
      {
        wait: 900,
        state: 'checking',
        says: 'building',
        caption: `The build folds ${count(BUILD.modules)} modules into the site a browser loads.`,
      },
      {
        wait: 3400,
        state: 'checking',
        says: 'weighing',
        caption: `The code a visitor loads first weighs ${megabytes(BUILD.startupBytes)} MB. It may weigh ${megabytes(BUILD.startupBudget)}.`,
      },
      {
        wait: 2500,
        state: 'checking',
        says: 'building',
        caption: `The server\u2019s side is built, and ${BUILD.pages} pages are drawn ahead of time.`,
      },
      {
        wait: 3200,
        state: 'passed',
        says: 'built 02:16:29',
        caption: 'The site builds, and stays within its weight.',
      },
    ],
  },
  {
    label: 'test',
    asks: 'Does the fix do what it says?',
    beats: [
      {
        wait: 0,
        state: 'checking',
        says: 'checking',
        caption: 'A unit test tries one small part and knows the answer. Here are four.',
      },
      {
        wait: 1500,
        state: 'checking',
        says: '1 of 4',
        caption: 'An ordinary window keeps its full sharpness.',
      },
      {
        wait: 2300,
        state: 'checking',
        says: '2 of 4',
        caption: 'The window that crashed asked for 8,196 pixels. It now gets 8,192.',
      },
      {
        wait: 2500,
        state: 'checking',
        says: '3 of 4',
        caption: 'A tall window is measured by its longest side, and capped too.',
      },
      {
        wait: 2300,
        state: 'checking',
        says: '4 of 4',
        caption: 'A window wider than the limit itself is cut down to it.',
      },
      {
        wait: 2300,
        state: 'passed',
        says: 'passed 02:25:04',
        caption: `All four pass. So do the other ${count(COUNTS.unitTests - 4)} unit tests.`,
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
