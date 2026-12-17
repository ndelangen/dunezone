import type { FactionRender } from '@shared/factions/schema';
import type { z } from 'zod';

/**
 * The six base factions' tokens, copied from `content/gf9/base-factions.json` (the GF9 data the published factions were made from) so the homepage reads nothing from the backend.
 * The story fixtures' presets are older, flatter backgrounds and must not stand in for the real tokens (Norbert, 2026-12-07).
 * `baseFactionTokens.test.ts` keeps these in step with the content file;
 * it cannot see later edits to the published factions in the database.
 */
export const BASE_FACTION_TOKENS = [
  {
    name: 'Atreides',
    token: {
      emblem: '/vector/emblem/atreides.svg',
      background: {
        image: '/image/texture/082.jpg',
        colors: ['#393d05', '#5c5d10'],
        invert: true,
        definition: 0.5,
        influence: 1,
      },
    },
  },
  {
    name: 'Harkonnen',
    token: {
      emblem: '/vector/emblem/harkonnen.svg',
      background: {
        image: '/image/texture/026.jpg',
        colors: ['#0a080b', '#363636'],
        invert: false,
        definition: 0.1,
        influence: 1,
      },
    },
  },
  {
    name: 'Emperor',
    token: {
      emblem: '/vector/emblem/emperor.svg',
      background: {
        image: '/image/texture/055.jpg',
        colors: ['#8C0402', '#db1918'],
        invert: false,
        definition: 0.31,
        influence: 1,
      },
    },
  },
  {
    name: 'Spacing Guild',
    token: {
      emblem: '/vector/emblem/guild.svg',
      background: {
        image: '/image/texture/006.jpg',
        colors: ['#bd3108', '#e05719'],
        invert: false,
        definition: 0.2,
        influence: 1,
      },
    },
  },
  {
    name: 'Fremen',
    token: {
      emblem: '/vector/emblem/fremen.svg',
      background: {
        image: '/image/texture/019.jpg',
        colors: ['#fcb843', '#d2781d'],
        invert: false,
        definition: 0.3,
        influence: 0.634,
      },
    },
  },
  {
    name: 'Bene Gesserit',
    token: {
      emblem: '/vector/emblem/bene-gesserit.svg',
      background: {
        image: '/image/texture/019.jpg',
        colors: ['#132b74', '#34478b'],
        invert: false,
        definition: 0.09,
        influence: 0.8878,
      },
    },
  },
] as const satisfies readonly { name: string; token: z.infer<typeof FactionRender.token> }[];
