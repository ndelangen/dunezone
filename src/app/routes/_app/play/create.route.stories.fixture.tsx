import { isPublicationAssetType } from '@shared/asset-publishing/publicationTargets';
import { cardbackPresetKeySchema } from '@shared/assets/cardbackPresetKeys';
import type { within } from 'storybook/test';
import { expect, userEvent, waitFor } from 'storybook/test';

import { asset, db, ref, refText, ruleset, SEED_REF_TOKEN, storybookViewer } from '@db/storybook';
import type { StorybookDatabase } from '@db/storybook';

import { factions, productDatabase } from './product.stories.fixture';

/* No account carries the Administrator flag: creation is open to every signed-in player. */
export const signedIn = {
  identity: { ...storybookViewer, sessionKey: 'create-session' },
  database: db((baseline) => {
    productDatabase(baseline);
    for (const user of baseline.users) {
      user.isAdmin = false;
    }
    baseline.authSessions.push({
      $key: 'create-session',
      userId: ref(storybookViewer.subjectKey),
      expirationTime: 4_102_444_800_000,
    });
    baseline.authRefreshTokens.push({
      sessionId: ref('create-session'),
      expirationTime: 4_102_444_800_000,
    });
  }),
};

/*
 * Every asset published, front and back, and every stock card back, as the catalogue of a ruleset that is ready for Play has it.
 * The create page checks the chosen ruleset the way the table captures it, and refuses one whose faces are unpublished.
 */
export function publishEverything(baseline: StorybookDatabase) {
  /* The baseline already publishes some faces, such as the saved Arrakis board; a face has one publication. */
  const published = new Set(
    baseline.publication_assets.map((publication) => JSON.stringify([publication.asset_type, publication.asset_id]))
  );
  const faces = baseline.assets.flatMap((row) =>
    row.$key && isPublicationAssetType(row.type)
      ? [SEED_REF_TOKEN, `${SEED_REF_TOKEN}.back`].map((id) => ({ type: row.type, assetId: refText(row.$key!, id) }))
      : []
  );
  /* A deck can wear a stock back, such as the Storm Deck's; those are published once each, by their key. */
  const presets = cardbackPresetKeySchema.options.map((key) => ({ type: 'cardback-preset', assetId: key }));
  for (const { type, assetId } of [...faces, ...presets]) {
    if (!published.has(JSON.stringify([type, assetId]))) {
      baseline.publication_assets.push({ asset_type: type, asset_id: assetId, cache_token: 'story', published_at: 0 });
    }
  }
}

/** The product catalogue a signed-in player creates from: two rulesets, every face published. */
export function creatableDatabase(baseline: StorybookDatabase) {
  productDatabase(baseline);
  baseline.users[0]!.isAdmin = false;
  baseline.authSessions.push({
    $key: 'create-session',
    userId: ref(storybookViewer.subjectKey),
    expirationTime: 4_102_444_800_000,
  });
  baseline.authRefreshTokens.push({
    sessionId: ref('create-session'),
    expirationTime: 4_102_444_800_000,
  });
  const treachery = baseline.ruleset_asset_slots.find((slot) => slot.slot === 'treachery')!;
  baseline.ruleset_asset_slots.push({ ...treachery, slot: 'spice' });
  baseline.play_game_slug_reservations.push({ slug: 'arrakeen-picnic' });
  publishEverything(baseline);
  /* A manifest worth reading: all six base factions, four of them shared with a second ruleset and two made for this one. */
  const [chosen] = baseline.rulesets;
  const classic = {
    ...ruleset({ name: 'Classic Dune' }),
    group_id: chosen!.group_id,
  };
  baseline.rulesets.push(classic);
  const [atreides] = baseline.factions;
  baseline.ruleset_factions.push({
    ruleset_id: ref(classic.$key!),
    faction_id: ref(atreides!.$key!),
    position: baseline.ruleset_factions.length,
  });
  for (const entry of factions.slice(1)) {
    const key = `faction:${entry.slug}`;
    baseline.factions.push({
      ...atreides!,
      $key: key,
      slug: entry.slug,
      data: entry.data,
    });
    baseline.ruleset_factions.push({
      ruleset_id: ref(chosen!.$key!),
      faction_id: ref(key),
      position: baseline.ruleset_factions.length,
    });
    if (!['spacing-guild', 'bene-gesserit'].includes(entry.slug)) {
      baseline.ruleset_factions.push({
        ruleset_id: ref(classic.$key!),
        faction_id: ref(key),
        position: baseline.ruleset_factions.length,
      });
    }
  }
}

export const creatable = { ...signedIn, database: db(creatableDatabase) };

/** The chosen ruleset offers one extra spice deck the creator may tick, as GF9's expansion spice cards will be (#2986). */
export function withExtraSpiceDeck(baseline: StorybookDatabase) {
  /* A copy of the slotted deck under a new name, so its members and back are already ones the table takes. */
  const slotted = baseline.ruleset_asset_slots.find((slot) => slot.slot === 'spice')!;
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const source = baseline.assets.find((row) => same(ref(row.$key!), slotted.asset_id))!;
  const extra = asset({
    type: 'deck',
    data: { ...(source.data as object), name: 'Expansion spice cards', about: 'Spice cards from the expansions.' },
  });
  baseline.assets.push(extra);
  baseline.asset_relations.push(
    ...baseline.asset_relations
      .filter((relation) => same(relation.from_asset_id, slotted.asset_id))
      .map((relation) => ({ ...relation, from_asset_id: ref(extra.$key!) }))
  );
  baseline.ruleset_asset_slots.push({
    ruleset_id: ref(baseline.rulesets[0]!.$key!),
    asset_id: ref(extra.$key!),
    slot: 'spiceExtras',
  });
  publishEverything(baseline);
}

export async function chooseRuleset(page: ReturnType<typeof within>) {
  await userEvent.click(await page.findByRole('combobox', { name: 'Ruleset' }, { timeout: 30_000 }));
  await userEvent.click(await page.findByRole('option', { name: /^Dreamrules/ }));
  /* The pass checks the chosen ruleset the way the table captures it before Create game is offered. */
  await waitFor(() => expect(page.queryByText(/^Checking every deck and bundle/)).toBeNull(), { timeout: 30_000 });
}

export async function typeCustomName(page: ReturnType<typeof within>, name: string) {
  await userEvent.click(page.getByRole('switch', { name: 'Set a custom name' }));
  await userEvent.type(page.getByLabelText('Custom name'), name);
}
