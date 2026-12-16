import { createFileRoute } from '@tanstack/react-router';

import { loadFaction, useFaction } from '@db/factions';
import { FactionSheetView } from '@app/print/sheet/FactionSheetView';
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
    return await loadFaction(params.factionSlug);
  },
  component: FactionSheetPage,
});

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
