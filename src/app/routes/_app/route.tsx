import { createFileRoute, Outlet } from '@tanstack/react-router';

import { pageHead } from '@app/routes/pageTitle';
import { ApplicationChrome } from '@app/shell/ApplicationChrome';
import { AppNotFound } from '@app/shell/AppNotFound';
import { MOTION_BEFORE_HYDRATION } from '@app/shell/motionScript';

import bandPoster from '../../../../public/video/band-poster.jpg?url';

export const Route = createFileRoute('/_app')({
  /* Public leaves opt in below this layout; other page loaders remain client-only. */
  ssr: true,
  codeSplitGroupings: [['component', 'notFoundComponent']],
  /* A notFound thrown anywhere below lands on this layout's notFoundComponent, so this layout names the not-found page.
     The server render and client navigation run no heads below the boundary.
     Client hydration still runs them, so a head whose own loader can throw notFound passes its match to `pageHead`. */
  head: ({ match }) => ({
    ...(match.status === 'notFound' ? pageHead('Page not found') : {}),
    /* The header artwork, which only the app's own pages show; a standalone tool has no header.
       The SPA shell renders no header <img>, so this is its only early fetch; server-rendered pages also get React's own preload. */
    links: [{ rel: 'preload', as: 'image', href: bandPoster, fetchPriority: 'high' }],
    scripts: [MOTION_BEFORE_HYDRATION],
  }),
  component: AppLayout,
  notFoundComponent: AppNotFound,
});

function AppLayout() {
  return (
    <ApplicationChrome>
      <Outlet />
    </ApplicationChrome>
  );
}
