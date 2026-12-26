import type { TERRAIN_TYPES } from './skinBasics';

/*
 * Where the custom skin kit is served and what its download is called, for the skin editor, the skins catalogue and the script that makes it.
 * `bun run skin-kit` writes the zip and the small example pictures under `public`, at these addresses.
 */

/** The kit's zip: an example texture per terrain, a guide to Arrakis and a readme. */
export const SKIN_KIT_URL = '/downloads/custom-skin-kit.zip';

/** The words on every action that downloads the kit. */
export const SKIN_KIT_DOWNLOAD_LABEL = 'Download the skin kit';

/** The side in pixels of the small copies of the kit's examples, twice the width a page shows them at. */
export const SKIN_KIT_EXAMPLE_SIZE = 208;

/** The small copy of the kit's example texture for one terrain. */
export function skinKitExampleUrl(terrain: (typeof TERRAIN_TYPES)[number]) {
  return `/downloads/custom-skin-kit/${terrain}.jpg`;
}
