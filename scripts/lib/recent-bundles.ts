/**
 * Which earlier releases' browser files a deploy carries forward (see docs/deployment.md, "Browser files across deployments").
 *
 * A tab opened before a deploy keeps running its release's code and loads that release's hashed chunks as the visitor moves between pages.
 * Each deploy used to upload only its own files, so the first lazy chunk such a tab asked for after a deploy was gone.
 * Every deploy now also carries the files of each release that was live within the last day, read back from the live site, and publishes the list it carried so the next deploy can do the same.
 */

/** One release's own browser files, and the time it stopped being live (null while it is). */
type ReleaseBundles = Readonly<{
  release: string;
  liveFrom: number;
  liveUntil: number | null;
  files: readonly string[];
}>;

/** The list published at RELEASE_BUNDLES_PATH: the live release first, then the earlier ones still carried. */
export type ReleaseBundleHistory = Readonly<{ version: 1; releases: readonly ReleaseBundles[] }>;

export const RELEASE_BUNDLES_PATH = 'release-bundles.json';
/** How long after a release stops being live its files stay online. */
export const CARRY_WINDOW_MS = 24 * 60 * 60_000;
/** A busy day of deploys still carries a bounded number of releases, about 900 files each. */
export const MAX_CARRIED_RELEASES = 6;
/**
 * The live release is still served for the rest of the deploy job after the carry runs (dry runs, the game Worker, raster publishing), which GitHub caps at two hours.
 * It is recorded as retiring at the end of that cap, so its files stay online for a full window after the switch.
 */
export const RETIREMENT_MARGIN_MS = 2 * 60 * 60_000;

const BUNDLE_FILE = /^[\w-]+\.[a-z0-9]+$/u;

/** A file directly under /public/, where every name carries a content hash: chunks, styles, fonts, WebAssembly and media. */
export function isBundleFile(name: string): boolean {
  return BUNDLE_FILE.test(name);
}

/** Reads a published history, or null when it is missing or not in this shape, so a bad list never stops a deploy. */
export function parseReleaseBundleHistory(value: unknown): ReleaseBundleHistory | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const { version, releases } = value as { version?: unknown; releases?: unknown };
  if (version !== 1 || !Array.isArray(releases)) {
    return null;
  }
  const parsed: ReleaseBundles[] = [];
  for (const entry of releases) {
    const bundles = parseReleaseBundles(entry);
    if (bundles) {
      parsed.push(bundles);
    }
  }
  return { version: 1, releases: parsed };
}

const byName = (left: string, right: string) => left.localeCompare(right);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isLiveUntil(value: unknown): value is number | null {
  return value === null || typeof value === 'number';
}

function bundleFiles(value: unknown): string[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  return value.filter((file): file is string => typeof file === 'string' && isBundleFile(file));
}

function parseReleaseBundles(value: unknown): ReleaseBundles | null {
  if (!isRecord(value)) {
    return null;
  }
  const files = bundleFiles(value.files);
  const { release, liveFrom, liveUntil } = value;
  if (typeof release !== 'string' || typeof liveFrom !== 'number') {
    return null;
  }
  if (!files || !isLiveUntil(liveUntil)) {
    return null;
  }
  return { release, liveFrom, liveUntil, files };
}

/* Each earlier release with the time it stopped being live, newest first, kept while inside the window. */
function earlierReleases(releases: readonly ReleaseBundles[], current: string, now: number) {
  return releases
    .filter((entry) => entry.release !== current)
    .map((entry) => ({ ...entry, liveUntil: entry.liveUntil ?? now + RETIREMENT_MARGIN_MS }))
    .filter((entry) => now - entry.liveUntil <= CARRY_WINDOW_MS)
    .sort((left, right) => right.liveUntil - left.liveUntil)
    .slice(0, MAX_CARRIED_RELEASES);
}

/**
 * The deploy's plan: the earlier files to fetch, and the history to publish with it.
 * The release that is live now stops being live at the latest by the end of this deploy job (`now` plus RETIREMENT_MARGIN_MS);
 * a redeploy of the same release continues it instead.
 */
export function planCarriedBundles(
  published: ReleaseBundleHistory | null,
  current: Readonly<{ release: string; files: readonly string[] }>,
  now: number
): { carry: string[]; history: ReleaseBundleHistory } {
  const releases = published?.releases ?? [];
  const own = new Set(current.files.filter(isBundleFile));
  const earlier = earlierReleases(releases, current.release, now);
  const continued = releases.find((entry) => entry.release === current.release && entry.liveUntil === null);
  /* A rebuild of the same release that names its files differently keeps the earlier build's files too, for tabs that loaded it. */
  const earlierBuild = (continued?.files ?? []).filter((file) => !own.has(file));
  const carry = new Set([...earlier.flatMap((entry) => entry.files), ...earlierBuild].filter((file) => !own.has(file)));
  const live: ReleaseBundles = {
    release: current.release,
    liveFrom: continued?.liveFrom ?? now,
    liveUntil: null,
    files: [...own, ...earlierBuild].sort(byName),
  };
  return { carry: [...carry].sort(byName), history: { version: 1, releases: [live, ...earlier] } };
}
