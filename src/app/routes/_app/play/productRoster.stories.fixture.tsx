import type { PublicControls } from '@shared/play/inventory';
import type { GameSnapshot } from '@shared/play/protocol';
import { TUTORIAL_PLAYERS } from '@shared/tutorial/players';

import capturedFactions from './product.stories.fixture/factions.json';

export type StoryPlayer = PublicControls['players'][number];

/** A real profile at a seat. */
export function storyPlayer(seat: string, slug: string): StoryPlayer {
  const profile = TUTORIAL_PLAYERS.find((candidate) => candidate.slug === slug);
  if (!profile) {
    throw new Error(`Unknown profile ${slug}`);
  }
  return { seat, name: profile.name, avatar: profile.avatar, slug: profile.slug };
}

export const SIX = ['central', 'krell', 'jaded-af', 'eichmal', 'ridwan', 'tautrimas'].map((slug, index) =>
  storyPlayer(`seat-${index + 1}`, slug)
);

/** The six captured factions as the public roster names and colours them. */
export function productRoster() {
  return {
    seatCount: 6,
    seats: capturedFactions.map(({ slug, data }, position) => ({
      id: `seat-${position + 1}`,
      position,
      faction: { id: slug, name: data.name, color: data.themeColor },
    })),
  } satisfies NonNullable<GameSnapshot['roster']>;
}

export const productTokenFaces = Object.fromEntries(capturedFactions.map(({ slug, token }) => [slug, token]));
