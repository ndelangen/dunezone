/**
 * The commit this bundle was built from, or empty for a build outside GitHub Actions.
 * It differs in every release, so it is a file of its own that monitoring loads beside the Sentry SDK: a release renames these few bytes, and the SDK's file keeps its name.
 * The stale-bundle reload leaves both files alone (see `OPTIONAL_CHUNK` in src/app/shell/staleBundleReload.ts).
 */
export const BUILD_COMMIT: string | undefined = import.meta.env.VITE_RELEASE;
