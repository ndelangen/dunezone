import { ConvexAuthProvider } from '@convex-dev/auth/react';
import { createRootRoute, HeadContent, Outlet, Scripts, useMatches } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';

import { useAccountBanState } from '@db/accountBan';
import { convex, useReleaseHoldWhenSignedOut } from '@db/core';
import { startMonitoring } from '@app/monitoring/monitoring';
import { pageTitle } from '@app/routes/pageTitle';
import { SignInCallback } from '@app/shell/SignInCallback';
import {
  RELOAD_GUARD_MS,
  installStaleBundleReload,
  isReloadingForStaleBundle,
  staleBundleReloadOutcome,
} from '@app/shell/staleBundleReload';

import '@fontsource/caladea/latin-400.css';
import '@fontsource/caladea/latin-400-italic.css';
import '@fontsource/caladea/latin-700.css';
import '@fontsource/caladea/latin-700-italic.css';
import '@fontsource/lato/latin.css';
import '@fontsource/lato/latin-italic.css';
import '../styles/fonts.css';
import '../styles/page.css';
import '../styles/tokens.css';

/* Installed as the entry runs, before hydration starts loading the matched routes' chunks; Storybook serves its own bundle, which no deploy replaces. */
if (typeof window !== 'undefined' && !import.meta.env.STORYBOOK) {
  installStaleBundleReload();
  startMonitoring({
    isReloading: isReloadingForStaleBundle,
    windowMs: RELOAD_GUARD_MS,
    outcome: staleBundleReloadOutcome,
  });
}

export const Route = createRootRoute({
  ssr: true,
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      /* The home page's title and every route's fallback; routes name themselves through `pageHead`. */
      {
        title: pageTitle(),
      },
      {
        name: 'google-site-verification',
        content: 'RPI_TL3TCH_KTbnzwKeXOJ8LY8EklOlsRStyfysz-24',
      },
    ],
    links: [
      { rel: 'icon', type: 'image/svg+xml', href: '/dune-zone-favicon.svg' },
      /* The primary text faces; the header artwork is preloaded by the app layout, the only one that shows it. */
      {
        rel: 'preload',
        as: 'font',
        type: 'font/woff2',
        href: '/font/desdemona-black-regular.woff2',
        crossOrigin: 'anonymous',
      },
      {
        rel: 'preload',
        as: 'font',
        type: 'font/woff2',
        href: '/font/candara.woff2',
        crossOrigin: 'anonymous',
      },
      {
        rel: 'preload',
        as: 'font',
        type: 'font/woff2',
        href: '/font/copperplategothic-bold.woff2',
        crossOrigin: 'anonymous',
      },
    ],
  }),
  shellComponent: RootDocument,
  component: AccountAccess,
});

function RootDocument({ children }: { children: React.ReactNode }) {
  /* The app and the standalone tools both wear the dark theme. */
  const appDocument = useMatches({
    select: (matches) => matches.some((match) => match.routeId === '/_app' || match.routeId === '/_tool'),
  });
  /* Storybook already owns the document and supplies the isolated database and auth providers.
     The generated route tree still passes through this production root in every page story. */
  if (import.meta.env.STORYBOOK) {
    return children;
  }

  return (
    <html lang="en" data-mantine-color-scheme={appDocument ? 'dark' : undefined} suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <ConvexAuthProvider client={convex} shouldHandleCode={false}>
          <SignInCallback />
          {children}
          <Scripts />
        </ConvexAuthProvider>
      </body>
    </html>
  );
}

const BannedAccount = lazy(() => import('./bannedAccount'));

/**
 * The root owns access for app pages, tools and bare renderers alike.
 * A signed-in load keeps the page on screen while access settles, so nothing flashes;
 * only a ban replaces it.
 * Convex refuses a banned account's reads and writes, and Play holds a reloaded table back on its own wait until access is known.
 */
function AccountAccess() {
  useReleaseHoldWhenSignedOut();
  const access = useAccountBanState();
  return access.banned ? (
    <Suspense fallback={null}>
      <BannedAccount />
    </Suspense>
  ) : (
    <Outlet />
  );
}
