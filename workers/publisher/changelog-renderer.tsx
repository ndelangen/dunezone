import type { Release } from '../../src/shared/changelog/releases';
import { DESERT_BACKDROP } from '../../src/shared/socialPreview/cardKit';
import { ReleaseCard } from '../../src/shared/socialPreview/ReleaseCard';
import { renderCardPng } from './card-renderer';

/** Draws a release's What's new card to a PNG; without the desert's bytes the card keeps its plain ground. */
export function renderReleaseCard(release: Release, desert: ArrayBuffer | null): Promise<Uint8Array> {
  const backdrop = desert ? { ...DESERT_BACKDROP, src: desert } : undefined;
  return renderCardPng(<ReleaseCard release={release} backdrop={backdrop} />);
}
