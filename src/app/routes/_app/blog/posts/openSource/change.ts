/*
 * The facts of one change, for the story of how a change gets made: pull request #3168, the fix of December 23, 2026.
 * Every time is GitHub's, in UTC: the pull request, the jobs of the "PR CI" run on its last commit (both attempts), the merge, and the "Deploy production" run started by hand.
 * Job names are the workflows' own. A job that runs as several shards is one entry, from the first shard's start to the last one's end.
 *
 * The story has eight steps, and a step plays in beats: beat 0 is what shows when the reader arrives, and each later beat follows after its wait.
 * A place in the story is a step and a beat, and everything the figure shows is read from that place alone, so scrolling back plays a step again and a jump lands on a whole picture.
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

/** A place in the story as one number, so two places compare. No step has ten beats. */
export function place(step: number, beat: number) {
  return step * 10 + beat;
}

export type GateState = 'waiting' | 'checking' | 'passed' | 'stopped';

/** From a place on, a gate is in a state and says a few words: how long the job ran while it checks, when it ended once it has. */
type Moment = readonly [from: number, state: GateState, says: string];

export type Gate = Readonly<{
  name: string;
  /** How many shards the job ran as, when more than one. */
  shards?: number;
  moments: readonly Moment[];
}>;

/**
 * The checks the change has to pass, in the order the story takes them.
 * The jobs of one run start together, and the story follows them one at a time, so the end times do not rise down the list.
 */
export const GATES: readonly Gate[] = [
  {
    name: 'lint',
    moments: [
      [place(1, 0), 'checking', '1 min 55 s'],
      [place(1, 1), 'passed', '02:15:15'],
    ],
  },
  {
    name: 'build + 5 more',
    moments: [
      [place(1, 0), 'checking', '7 min 10 s'],
      [place(1, 2), 'passed', '02:20:06'],
    ],
  },
  {
    name: 'test',
    moments: [
      [place(1, 0), 'checking', '11 min 42 s'],
      [place(1, 3), 'passed', '02:25:04'],
    ],
  },
  {
    name: 'storybook',
    shards: 7,
    moments: [
      [place(2, 0), 'checking', '11 min 34 s'],
      [place(3, 4), 'passed', '02:24:54'],
    ],
  },
  {
    name: 'hosted_play',
    shards: 3,
    moments: [
      [place(4, 0), 'checking', '9 min 44 s'],
      [place(4, 3), 'passed', '02:23:04'],
    ],
  },
  {
    name: 'hosted_play_webgpu',
    moments: [
      [place(4, 4), 'checking', 'no runner'],
      [place(4, 5), 'stopped', 'cancelled'],
      [place(4, 6), 'checking', 'run again'],
      [place(4, 7), 'passed', '02:36:06'],
    ],
  },
  {
    name: 'ci_ok',
    moments: [
      [place(4, 5), 'stopped', 'failed'],
      [place(4, 6), 'waiting', ''],
      [place(4, 8), 'passed', '02:36:14'],
    ],
  },
  {
    name: 'visual_review',
    shards: 3,
    moments: [
      [place(5, 0), 'checking', '2 min 59 s'],
      [place(5, 2), 'passed', '02:39:13'],
    ],
  },
  {
    name: 'merge',
    moments: [
      [place(6, 0), 'checking', 'open 7 h 41 min'],
      [place(6, 1), 'passed', '09:47:32'],
    ],
  },
  {
    name: 'deploy',
    moments: [
      [place(7, 1), 'checking', 'by hand 09:47:50'],
      [place(7, 3), 'passed', 'live 09:51:10'],
    ],
  },
];

/** What a gate shows at a place: its last moment at or before it, or waiting. */
export function gateAt(gate: Gate, at: number): Readonly<{ state: GateState; says: string }> {
  const moment = gate.moments.findLast(([from]) => from <= at);
  return moment ? { state: moment[1], says: moment[2] } : { state: 'waiting', says: '' };
}

export function gateLabel(gate: Gate) {
  return gate.shards ? `${gate.name} ×${gate.shards}` : gate.name;
}

/** One beat of a step: how long after the beat before it this one comes, and what the stage's bar says while it is up. */
type Beat = Readonly<{ wait: number; state: GateState; says: string }>;

export type Scene = Readonly<{
  /** What the stage's bar calls the check at work. */
  label: string;
  beats: readonly Beat[];
}>;

/** The eight steps, each with what its check is called and the beats it plays. */
export const SCENES: readonly Scene[] = [
  {
    label: 'pull request #3168',
    beats: [{ wait: 0, state: 'waiting', says: 'opened 02:05:53' }],
  },
  {
    label: 'lint · build · test',
    beats: [
      { wait: 0, state: 'checking', says: 'running' },
      { wait: 1100, state: 'checking', says: 'lint passed' },
      { wait: 900, state: 'checking', says: 'build passed' },
      { wait: 1100, state: 'passed', says: 'test passed 02:25:04' },
    ],
  },
  {
    label: 'storybook · BattleWheel',
    beats: [
      { wait: 0, state: 'checking', says: 'drawing 9 stories' },
      { wait: 500, state: 'checking', says: 'drawing 9 stories' },
      { wait: 2100, state: 'passed', says: '9 of 9 drawn' },
    ],
  },
  {
    label: 'storybook · Tools page',
    beats: [
      { wait: 0, state: 'checking', says: 'opening 3 windows' },
      { wait: 800, state: 'checking', says: 'phone fits' },
      { wait: 900, state: 'checking', says: 'tablet fits' },
      { wait: 900, state: 'checking', says: 'laptop fits' },
      { wait: 900, state: 'passed', says: 'storybook passed 02:24:54' },
    ],
  },
  {
    label: 'hosted_play · private-spice-reserves',
    beats: [
      { wait: 0, state: 'checking', says: 'three browsers, one game' },
      { wait: 1000, state: 'checking', says: 'Player A takes 7 spice' },
      { wait: 1300, state: 'checking', says: 'Player A collects it' },
      { wait: 1400, state: 'passed', says: 'screens agree 02:23:04' },
      { wait: 1500, state: 'checking', says: 'hosted_play_webgpu waits' },
      { wait: 1400, state: 'stopped', says: 'cancelled 02:30:07, ci_ok fails' },
      { wait: 1700, state: 'checking', says: 'run again 02:30:44' },
      { wait: 1400, state: 'checking', says: 'passed 02:36:06' },
      { wait: 900, state: 'passed', says: 'ci_ok passed 02:36:14' },
    ],
  },
  {
    label: 'visual_review',
    beats: [
      { wait: 0, state: 'checking', says: 'main beside the branch' },
      { wait: 1300, state: 'checking', says: 'changed pixels painted' },
      { wait: 1400, state: 'passed', says: 'pictures ready 02:39:13' },
    ],
  },
  {
    label: 'merge',
    beats: [
      { wait: 0, state: 'checking', says: 'every check green' },
      { wait: 1500, state: 'passed', says: 'merged 09:47:32' },
    ],
  },
  {
    label: 'deploy production',
    beats: [
      { wait: 0, state: 'waiting', says: 'the daily release left at 02:52' },
      { wait: 1500, state: 'checking', says: 'started by hand 09:47:50' },
      { wait: 1300, state: 'checking', says: 'release_gate passed' },
      { wait: 1500, state: 'passed', says: 'live 09:51:10' },
    ],
  },
];

/** The last beat of a step. */
export function lastBeat(step: number) {
  return (SCENES[step]?.beats.length ?? 1) - 1;
}
