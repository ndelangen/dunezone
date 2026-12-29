import { createFileRoute, notFound } from '@tanstack/react-router';

import { loadPublicFaction, useFaction } from '@db/factions';
import { FactionSheetView } from '@app/print/sheet/FactionSheetView';
import { redirectFromFormerAddressTo } from '@app/routes/formerAddress';
import { AssetRenderModeProvider } from '@game/assets/assetRenderMode';
import { BackgroundLibrary } from '@game/assets/utils/BackgroundLibrary';

import { useFactionSheetPostMessage } from './useFactionSheetPostMessage';
import { useSheetPageDocument } from './useSheetPageDocument';

export const Route = createFileRoute('/preview/sheet/$factionSlug')({
  validateSearch: (params: Record<string, unknown>): { mode: 'db' | 'live' } => {
    return params.mode === 'live' ? { mode: 'live' } : { mode: 'db' };
  },
  loader: async ({ params, location }) => {
    // Loader deps do not include validated `search`; parse query string (matches validateSearch).
    const mode = new URLSearchParams(location.search).get('mode') ?? 'db';
    if (mode === 'live') {
      return undefined;
    }
    const page = await loadPublicFaction(params.factionSlug);
    if (!page) {
      /* A renamed faction's old address moves to its sheet at the new one, as its page does; an unknown one is a 404, not an error. */
      await redirectFromFormerAddressTo({ kind: 'faction', slug: params.factionSlug }, location, sheetAddress);
      throw notFound();
    }
    return page;
  },
  component: FactionSheetPage,
});

const FACTION_PAGE = '/factions/';

/** The sheet preview of the faction whose page is at `pathname`, or null for an address that is not a faction page. */
function sheetAddress(pathname: string): string | null {
  return pathname.startsWith(FACTION_PAGE) ? `/preview/sheet/${pathname.slice(FACTION_PAGE.length)}` : null;
}

function FactionSheetDbMode() {
  const { factionSlug } = Route.useParams();
  const loaderData = Route.useLoaderData();
  const factionQuery = useFaction(factionSlug, { initialData: loaderData });
  const page = factionQuery.data ?? loaderData;
  const faction = page?.faction;

  if (!faction) {
    return null;
  }

  return (
    <BackgroundLibrary presets={page?.backgrounds ?? []} fronts={page?.cardFrontPresets}>
      <FactionSheetView faction={faction.data} />
    </BackgroundLibrary>
  );
}

function FactionSheetLiveMode() {
  const factionFromMessage = useFactionSheetPostMessage(true);

  if (!factionFromMessage) {
    return (
      <p style={{ margin: '1rem', fontFamily: 'system-ui, sans-serif' }}>
        Live preview: waiting for faction data via <code>postMessage</code> (same origin).
      </p>
    );
  }

  return <FactionSheetView faction={factionFromMessage} />;
}

function FactionSheetPage() {
  const { mode } = Route.useSearch();

  useSheetPageDocument();

  // The Cmd+P path renders print-grade variants (#254).
  return (
    <AssetRenderModeProvider mode="print">
      {mode === 'live' ? <FactionSheetLiveMode /> : <FactionSheetDbMode />}
    </AssetRenderModeProvider>
  );
}
