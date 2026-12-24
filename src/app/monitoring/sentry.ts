/* Limit the lazy browser import to the SDK functions the application calls. */
export { captureException, init, makeFetchTransport, replayIntegration, setContext } from '@sentry/react';

/**
 * The commit this bundle was built from, or empty for a build outside GitHub Actions.
 * It lives in this lazily loaded file because it differs in every release: only this file is renamed and downloaded again for it.
 */
export const BUILD_COMMIT: string | undefined = import.meta.env.VITE_RELEASE;
