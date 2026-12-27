/**
 * Which earlier releases' browser files a deploy carries forward (see docs/deployment.md, "Browser files across deployments").
 *
 * A tab opened before a deploy keeps running its release's code and loads that release's hashed chunks as the visitor moves between pages.
 * Each deploy used to upload only its own files, so the first lazy chunk such a tab asked for after a deploy was gone.
 * Every deploy now also carries the files of each release that was live within the last day, read back from the live site, and publishes the list it carried so the next deploy can do the same.
 */

/** One release's own browser files, and the time it stopped being live (null while it is). */
export type ReleaseBundles = Readonly<{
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

function parseReleaseBundles(value: unknown): ReleaseBundles | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const { release, liveFrom, liveUntil, files } = value as Record<string, unknown>;
  if (typeof release !== 'string' || typeof liveFrom !== 'number' || !Array.isArray(files)) {
    return null;
  }
  if (liveUntil !== null && typeof liveUntil !== 'number') {
    return null;
  }
  return {
    release,
    liveFrom,
    liveUntil,
    files: files.filter((file): file is string => typeof file === 'string' && isBundleFile(file)),
  };
}

/**
 * The deploy's plan: the earlier files to fetch, and the history to publish with it.
 * The release that is live now stops being live at `now`;
 * a redeploy of the same release continues it instead.
 */
export function planCarriedBundles(
  published: ReleaseBundleHistory | null,
  current: Readonly<{ release: string; files: readonly string[] }>,
  now: number
): { carry: string[]; history: ReleaseBundleHistory } {
  const own = new Set(current.files.filter(isBundleFile));
  const earlier = (published?.releases ?? [])
    .filter((entry) => entry.release !== current.release)
    .map((entry) => (entry.liveUntil === null ? { ...entry, liveUntil: now } : entry))
    .filter((entry) => entry.liveUntil !== null && now - entry.liveUntil <= CARRY_WINDOW_MS)
    .sort((left, right) => (right.liveUntil ?? 0) - (left.liveUntil ?? 0))
    .slice(0, MAX_CARRIED_RELEASES);
  const carry = new Set<string>();
  for (const entry of earlier) {
    for (const file of entry.files) {
      if (!own.has(file)) {
        carry.add(file);
      }
    }
  }
  const continued = published?.releases.find((entry) => entry.release === current.release && entry.liveUntil === null);
  const live: ReleaseBundles = {
    release: current.release,
    liveFrom: continued?.liveFrom ?? now,
    liveUntil: null,
    files: [...own].sort(),
  };
  return { carry: [...carry].sort(), history: { version: 1, releases: [live, ...earlier] } };
}
