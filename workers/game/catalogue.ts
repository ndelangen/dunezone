import { api } from '../../convex/_generated/api';
import { BOARD_ARTWORK_MAX_LENGTH } from '../../src/shared/boards/artwork';
import { CatalogueCapture } from '../../src/shared/play/catalogueCapture';
import type { DraftFaction } from '../../src/shared/play/drafting';
import { playDraftableFactionsSchema } from '../../src/shared/play/drafting';
import { gameHttpClient } from './gameHttpClient';
import type { ConvexObserver } from './gameHttpClient';

/* How long creating a game waits for one artwork file before it keeps the board without it. */
const BOARD_ARTWORK_WAIT_MS = 10_000;

/** One bundled vector file from the site that serves the page, as the page itself would fetch it, or null. */
async function readBoardArtwork(applicationOrigin: string, path: string): Promise<string | null> {
  const url = new URL(path, applicationOrigin);
  if (url.origin !== new URL(applicationOrigin).origin || url.pathname !== path) {
    return null;
  }
  /* A cleared timer, not AbortSignal.timeout, so nothing outlives the read and keeps the room from hibernating. */
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), BOARD_ARTWORK_WAIT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal });
    const length = Number(response.headers.get('Content-Length') ?? 0);
    if (!response.ok || length > BOARD_ARTWORK_MAX_LENGTH) {
      await response.body?.cancel();
      return null;
    }
    return await response.text();
  } finally {
    clearTimeout(timer);
  }
}

/** The catalogue as the game Worker reads it: the shared capture over public HTTP queries, plus the draft's faction list. */
export class GameCatalogue extends CatalogueCapture {
  constructor(
    private readonly convexUrl: string,
    applicationOrigin: string,
    private readonly observe?: ConvexObserver
  ) {
    const client = () => gameHttpClient(convexUrl, observe);
    super(
      {
        rulesetSupply: async (rulesetId) => await client().query(api.playCatalogue.rulesetSupply, { rulesetId }),
        factionDefinition: async (factionId) =>
          await client().query(api.playCatalogue.factionDefinition, { factionId }),
        assetSupply: async (selection) => await client().query(api.playCatalogue.assetSupply, selection),
        boardArtwork: async (path) => await readBoardArtwork(applicationOrigin, path),
      },
      applicationOrigin
    );
  }

  /** Every live faction with its link to the game's ruleset, for the draft; the capture at assignment judges readiness. */
  async draftableFactions(rulesetId: string): Promise<DraftFaction[]> {
    const raw: unknown = await gameHttpClient(this.convexUrl, this.observe).query(api.playCatalogue.draftableFactions, {
      rulesetId,
    });
    return playDraftableFactionsSchema.parse(raw).factions;
  }
}
