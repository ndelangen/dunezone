/*
 * December 2026 as GitHub recorded it, for the figures of the open source post.
 * A release is a successful "Deploy production" run that put a new commit on the live site, and its cars are the pull requests merged since the release before it.
 * A run that stopped at the release gate, or that deployed a commit already live (one hand-started run on December 2), is not a release.
 */

export type Release = {
  /** Day of December 2026 the release left, UTC. */
  day: number;
  /** Departure, UTC. */
  time: string;
  /** How it left: on a merge (before the daily release), as the daily release (the release train), or early by hand. */
  kind: 'merge' | 'train' | 'early';
  /** The pull requests it carried. */
  cars: readonly number[];
};

/*
 * Every release of December 1 to 25, 2026, in the order they left.
 * December 25 is complete: the train leaves once a day, between 01:00 and 12:00 UTC, and that day's left at 06:54.
 */
export const RELEASES: readonly Release[] = [
  { day: 1, time: '21:20', kind: 'merge', cars: [3057] },
  { day: 2, time: '01:01', kind: 'merge', cars: [3071, 3073] },
  { day: 2, time: '01:46', kind: 'merge', cars: [3074] },
  { day: 2, time: '08:22', kind: 'merge', cars: [3075] },
  { day: 2, time: '12:58', kind: 'merge', cars: [3076] },
  { day: 2, time: '16:23', kind: 'merge', cars: [3077, 3072] },
  { day: 2, time: '19:22', kind: 'merge', cars: [3078] },
  { day: 2, time: '20:43', kind: 'merge', cars: [3079] },
  { day: 3, time: '06:38', kind: 'merge', cars: [3021] },
  { day: 3, time: '07:49', kind: 'merge', cars: [3081] },
  { day: 3, time: '10:53', kind: 'merge', cars: [3082] },
  { day: 5, time: '16:30', kind: 'merge', cars: [2768] },
  { day: 5, time: '16:59', kind: 'merge', cars: [3084] },
  { day: 5, time: '17:03', kind: 'merge', cars: [3085] },
  { day: 5, time: '17:29', kind: 'merge', cars: [3083] },
  { day: 5, time: '18:18', kind: 'merge', cars: [3086] },
  { day: 5, time: '18:53', kind: 'merge', cars: [3087] },
  { day: 5, time: '23:32', kind: 'merge', cars: [3108] },
  { day: 6, time: '01:31', kind: 'merge', cars: [3109] },
  { day: 6, time: '14:30', kind: 'merge', cars: [3111] },
  { day: 6, time: '18:59', kind: 'merge', cars: [3113] },
  { day: 6, time: '19:40', kind: 'merge', cars: [3114] },
  { day: 6, time: '23:43', kind: 'merge', cars: [3115] },
  { day: 7, time: '00:59', kind: 'merge', cars: [3118, 3112, 3116, 3117] },
  { day: 7, time: '15:17', kind: 'merge', cars: [3120] },
  { day: 7, time: '17:14', kind: 'merge', cars: [3119] },
  { day: 7, time: '18:07', kind: 'merge', cars: [3122] },
  { day: 7, time: '18:44', kind: 'merge', cars: [3125] },
  { day: 7, time: '20:10', kind: 'merge', cars: [3124, 3126, 3127] },
  { day: 7, time: '20:31', kind: 'merge', cars: [3123] },
  { day: 7, time: '21:05', kind: 'merge', cars: [3128] },
  { day: 7, time: '22:47', kind: 'merge', cars: [3129] },
  { day: 9, time: '12:18', kind: 'merge', cars: [3132] },
  { day: 9, time: '15:04', kind: 'merge', cars: [3133] },
  { day: 9, time: '19:26', kind: 'merge', cars: [3137] },
  { day: 12, time: '09:51', kind: 'merge', cars: [3140] },
  { day: 12, time: '14:24', kind: 'merge', cars: [3141] },
  { day: 12, time: '15:14', kind: 'merge', cars: [3142] },
  { day: 12, time: '21:17', kind: 'merge', cars: [3143] },
  { day: 14, time: '15:25', kind: 'merge', cars: [3145] },
  { day: 16, time: '10:59', kind: 'merge', cars: [3149] },
  { day: 16, time: '11:27', kind: 'merge', cars: [3148] },
  { day: 16, time: '13:22', kind: 'merge', cars: [3150] },
  { day: 16, time: '22:51', kind: 'merge', cars: [3151] },
  { day: 16, time: '23:38', kind: 'merge', cars: [3152] },
  { day: 17, time: '09:42', kind: 'merge', cars: [3154] },
  { day: 17, time: '13:03', kind: 'merge', cars: [3155] },
  { day: 17, time: '14:20', kind: 'merge', cars: [3156] },
  { day: 17, time: '18:10', kind: 'merge', cars: [3153] },
  { day: 18, time: '02:41', kind: 'train', cars: [3157] },
  { day: 22, time: '02:22', kind: 'train', cars: [3159, 3160, 3161] },
  { day: 23, time: '02:52', kind: 'train', cars: [3162, 3166, 3165, 3164, 3167] },
  { day: 23, time: '09:47', kind: 'early', cars: [3168] },
  { day: 24, time: '03:40', kind: 'train', cars: [3163] },
  {
    day: 25,
    time: '06:54',
    kind: 'train',
    cars: [3170, 3171, 3172, 3174, 3173, 3175, 3178, 3176, 3177, 3179, 3180, 3181],
  },
];

/** The first day the site shipped once a day, on the release train. */
export const TRAIN_START = 18;

/** The last day the figure covers. */
export const LAST_DAY = 25;

/** The busiest day, whose numbers the post quotes. */
export const BUSIEST_DAY = 7;

/** The day a fix for the live site left ahead of the train. */
export const EARLY_FIX_DAY = 23;

/** How many changes a set of releases carried. */
export const changesIn = (releases: readonly Release[]) =>
  releases.reduce((sum, release) => sum + release.cars.length, 0);
