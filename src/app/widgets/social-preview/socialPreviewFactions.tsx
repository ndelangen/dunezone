import { GROUND_DEEP, INK } from '@shared/socialPreview/cardKit';
import type { PreviewFaction } from '@shared/socialPreview/cardKit';

import { Token } from '@game/assets/faction/token/Token';
import { factionTokenFixtures } from '@game/fixtures/factionTokens';

import atreides from '../../../../media/vector/emblem/atreides.svg?raw';
import beneGesserit from '../../../../media/vector/emblem/bene-gesserit.svg?raw';
import emperor from '../../../../media/vector/emblem/emperor.svg?raw';
import fremen from '../../../../media/vector/emblem/fremen.svg?raw';
import guild from '../../../../media/vector/emblem/guild.svg?raw';
import harkonnen from '../../../../media/vector/emblem/harkonnen.svg?raw';

/*
 * The six base factions as the app's cards draw them, with their real tokens. The homepage and lobby cards are
 * rendered from these to fixed pictures; the worker draws invite cards from each game's own factions instead.
 */

/* An image cannot be recoloured where it is placed, so the emblem's ink goes into the SVG before it becomes a source. */
function tinted(svg: string, ink: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.replace('<svg ', `<svg fill="${ink}" `))}`;
}

/** The six base factions in their token colours (src/shared/backgrounds/defaults.ts). */
export const BASE_FACTIONS = {
  atreides: {
    name: 'Atreides',
    colors: ['#4B4C0D', '#262B04'],
    emblem: tinted(atreides, INK),
    face: <Token {...factionTokenFixtures.atreides} />,
  },
  harkonnen: {
    name: 'Harkonnen',
    colors: ['#191311', '#000000'],
    emblem: tinted(harkonnen, INK),
    face: <Token {...factionTokenFixtures.harkonnen} />,
  },
  emperor: {
    name: 'Emperor',
    colors: ['#A40008', '#8D0006'],
    emblem: tinted(emperor, INK),
    face: <Token {...factionTokenFixtures.emperor} />,
  },
  guild: {
    name: 'Spacing Guild',
    colors: ['#D83C13', '#B41C0C'],
    emblem: tinted(guild, INK),
    face: <Token {...factionTokenFixtures.guild} />,
  },
  fremen: {
    name: 'Fremen',
    colors: ['#F6A834', '#CF7317'],
    emblem: tinted(fremen, GROUND_DEEP),
    face: <Token {...factionTokenFixtures.fremen} />,
  },
  beneGesserit: {
    name: 'Bene Gesserit',
    colors: ['#3A4491', '#101D65'],
    emblem: tinted(beneGesserit, INK),
    face: <Token {...factionTokenFixtures.beneGesserit} />,
  },
} as const satisfies Record<string, PreviewFaction>;

export const ALL_FACTIONS: readonly PreviewFaction[] = [
  BASE_FACTIONS.atreides,
  BASE_FACTIONS.harkonnen,
  BASE_FACTIONS.emperor,
  BASE_FACTIONS.guild,
  BASE_FACTIONS.fremen,
  BASE_FACTIONS.beneGesserit,
];

/* The lobby has no one game to show, so its card seats a table that is half full. */
export const LOBBY_SEATS: readonly (PreviewFaction | null)[] = [
  BASE_FACTIONS.atreides,
  null,
  BASE_FACTIONS.fremen,
  null,
  BASE_FACTIONS.emperor,
  null,
];
