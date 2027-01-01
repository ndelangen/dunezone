import { STANDARD_STORM_CARDS } from '@shared/assets/standardStormDeck';
import { TUTORIAL_PLAYERS } from '@shared/tutorial/players';
import type { WithoutSystemFields } from 'convex/server';

import type { Doc, TableNames } from '../../../../convex/_generated/dataModel';
import { STARTER_CHANNELS } from '../../../../convex/lib/starterChannels';
import schema from '../../../../convex/schema';
import { componentGeometrySchema } from '../../../shared/asset-publishing/componentGeometry';
import { publishingCustomCard } from '../../../shared/assets/fixtures/publishingCustomCard';
import { publishingCustomDeckCardback } from '../../../shared/assets/fixtures/publishingDeckCardback';
import { publishingSpiceCard } from '../../../shared/assets/fixtures/publishingSpiceCard';
import { publishingTokenFace } from '../../../shared/assets/fixtures/publishingTokenFace';
import { publishingTreacheryCard } from '../../../shared/assets/fixtures/publishingTreacheryCard';
import { GF9_STRONGHOLD_CARDS, GF9_STRONGHOLD_DECK } from '../../../shared/assets/gf9StrongholdDeck';
import { parseAssetDataForWrite } from '../../../shared/assets/validation';
import { assetPublishingFaction } from '../../../shared/factions/fixtures/assetPublishingFaction';
import { FactionInputSchema, FactionRowSlugSchema } from '../../../shared/factions/schema';
import type { FactionInput } from '../../../shared/factions/schema';
import { arrakisBoardCapture } from '../../../shared/play/fixtures/board';
import arrakisOfficialGeometry from '../../../shared/rulebooks/fixtures/arrakis-official-geometry.json';
import { rulesetInputSchema } from '../../../shared/rulesets/validation';
import { resolveSeedValue } from '../../../shared/seedReferences';
import { slugify } from '../../../shared/slugify';
import { channelKey, parseChannelLink } from '../../../shared/videos/channels';
import { SEED_REF_TOKEN } from './protocol';
import type {
  SeedDocument,
  SeedInsertDocument,
  SeedPatch,
  SeedRow,
  SeedReference,
  WithSeedReferences,
  WorkerIdentity,
} from './protocol';
import { VIDEO_SEED } from './videoSeed';

const STORY_TIME = '2026-01-01T12:00:00.000Z';
const VIEWER_KEY = 'storybook-viewer';
const GROUP_KEY = 'group:arrakeen-rules-council';
const RULESET_KEY = 'ruleset:classicrules';
const FACTION_KEY = 'faction:house-atreides';

export type StorybookRow<TableName extends TableNames> = SeedRow<TableName> &
  (
    | { $key?: string; $patch?: undefined }
    | {
        $key: string;
        /** Applied after all rows exist, for optional relationships that point back to their source. */
        $patch: Partial<WithSeedReferences<WithoutSystemFields<Doc<TableName>>>>;
      }
  );

export type StorybookDatabase = {
  [TableName in TableNames]: StorybookRow<TableName>[];
};

export type DatabaseDefinition = {
  create: () => SeedDocument[];
  /** How long after the seeding the story opens, for a story about data that has aged, such as a session that signed in too long ago; the seeds are created at the story clock and every request runs this much later. */
  elapsedMs?: number;
  /** Enables the voice feature with inert credentials in this story's network-disabled worker. */
  discordVoice?: boolean;
};

type DatabaseChange = (baseline: StorybookDatabase) => StorybookDatabase | void;

function emptyTables(): StorybookDatabase {
  const tables: Record<string, unknown> = Object.fromEntries(Object.keys(schema.tables).map((table) => [table, []]));
  return tables as StorybookDatabase;
}

export function ref(key: string): SeedReference {
  return { $seedRef: key };
}

/**
 * A string field built around a generated id, such as an artifact path that must embed its Rulebook's id.
 * The row type sees a string because the worker replaces this reference object before the insert, so the cast lives here and nowhere else.
 */
export function refText(key: string, text: string): string {
  if (!text.includes(SEED_REF_TOKEN)) {
    throw new Error(`Seed text for ${key} has no ${SEED_REF_TOKEN} to resolve`);
  }
  const reference: SeedReference = { $seedRef: key, $seedText: text };
  return reference as unknown as string;
}

export function emptyDatabase(): StorybookDatabase {
  return emptyTables();
}

function viewerRow(): StorybookRow<'users'> {
  return { $key: VIEWER_KEY, name: TUTORIAL_PLAYERS[0]!.name, isAdmin: true };
}

function viewerProfileRow(): StorybookRow<'profiles'> {
  return {
    $key: 'storybook-viewer-profile',
    user_id: ref(VIEWER_KEY),
    username: TUTORIAL_PLAYERS[0]!.name,
    avatar: profileAvatar(TUTORIAL_PLAYERS[0]!.avatar),
    account_state: 'active',
    slug: TUTORIAL_PLAYERS[0]!.slug,
    created_at: STORY_TIME,
    updated_at: STORY_TIME,
  };
}

/* The suggested details waiting on one seeded video, as kind and value pairs. */
function suggestedDetails(video: (typeof VIDEO_SEED)[number]) {
  return [
    ...(video.suggested?.rulesets ?? []).map((value) => ({ kind: 'ruleset' as const, value })),
    ...(video.suggested?.factions ?? []).map((value) => ({ kind: 'faction' as const, value })),
  ];
}

/* The videos pages' sample videos, with the one flag and the suggestions the stories show. */
function seedVideos(baseline: StorybookDatabase) {
  for (const video of VIDEO_SEED) {
    const key = `video:${video.source_id}`;
    const added = Date.parse(`${video.added}T12:00:00.000Z`);
    const mine = { video_id: ref(key), created_at: added };
    baseline.videos.push({
      $key: key,
      source: 'youtube',
      source_id: video.source_id,
      title: video.title,
      channel: video.channel,
      category: video.category,
      language: video.language,
      recorded_on: video.recorded_on,
      minutes: video.minutes,
      summary: video.summary,
      /* Storybook has no image storage, so its seeded videos point at YouTube's own picture, in a size every video has. */
      thumbnail_url: `https://i.ytimg.com/vi/${video.source_id}/hqdefault.jpg`,
      rulesets: [...video.rulesets],
      factions: [...video.factions],
      posted_by: ref(VIEWER_KEY),
      created_at: added,
      ...(video.review === 'new' ? {} : { reviewed_at: added }),
      open_flags: video.review === 'flagged' ? 1 : 0,
    });
    const flags = video.review === 'flagged' ? ['Wrong category or details'] : [];
    baseline.video_flags.push(...flags.map((reason) => ({ ...mine, flagged_by: ref(VIEWER_KEY), reason, round: 0 })));
    baseline.video_suggestions.push(
      ...suggestedDetails(video).map((detail) => ({ ...mine, ...detail, suggested_by: ref(VIEWER_KEY) }))
    );
  }
}

/* The channels an admin lists in one go, as the page shows them from then on. */
function seedChannels(baseline: StorybookDatabase) {
  for (const [nth, channel] of STARTER_CHANNELS.entries()) {
    const link = parseChannelLink(channel.link)!;
    const at = Date.parse(STORY_TIME) + nth;
    baseline.video_channels.push({
      $key: `channel:${link.path}`,
      key: channelKey(link),
      ...link,
      name: channel.name,
      ...(channel.about === '' ? {} : { about: channel.about }),
      languages: [...channel.languages],
      makes: [...channel.makes],
      dedicated: channel.dedicated,
      /* Storybook has no image storage, so these are the pictures at their source. */
      avatar_url: channel.avatar,
      ...(channel.banner ? { banner_url: channel.banner } : {}),
      added_by: ref(VIEWER_KEY),
      created_at: at,
      reviewed_at: at,
    });
  }
}

function baselineDatabase(): StorybookDatabase {
  const baseline = emptyTables();
  baseline.users.push(viewerRow());
  baseline.profiles.push(viewerProfileRow());
  baseline.groups.push({
    $key: GROUP_KEY,
    name: 'Arrakeen Rules Council',
    slug: 'arrakeen-rules-council',
    created_at: STORY_TIME,
    created_by: ref(VIEWER_KEY),
    is_deleted: false,
  });
  baseline.group_members.push({
    group_id: ref(GROUP_KEY),
    user_id: ref(VIEWER_KEY),
    status: 'active',
    requested_at: STORY_TIME,
    approved_at: STORY_TIME,
    approved_by: ref(VIEWER_KEY),
  });
  baseline.rulesets.push({ ...ruleset({ name: 'ClassicRules' }), $key: RULESET_KEY, group_id: ref(GROUP_KEY) });
  baseline.factions.push({ ...faction({ name: 'House Atreides' }), $key: FACTION_KEY, group_id: ref(GROUP_KEY) });
  baseline.ruleset_factions.push({ ruleset_id: ref(RULESET_KEY), faction_id: ref(FACTION_KEY), position: 0 });

  const treachery = asset({ type: 'card-treachery', data: publishingTreacheryCard });
  const custom = asset({ type: 'card-custom', data: publishingCustomCard });
  const strongholds = GF9_STRONGHOLD_CARDS.map((data) => asset({ type: 'card-stronghold', data }));
  const strongholdDeck = asset({ type: 'deck', data: GF9_STRONGHOLD_DECK });
  const spice = asset({ type: 'card-spice', data: publishingSpiceCard });
  const deck = asset({
    type: 'deck',
    data: {
      name: 'House Treachery',
      about: 'The standard treachery deck for the page-story baseline.',
      cardback: publishingCustomDeckCardback,
    },
  });
  const disc = asset({
    type: 'token-disc',
    data: { name: 'Karama', about: 'A representative disc token.', front: publishingTokenFace, back: { mode: 'same' } },
  });
  const bundle = asset({
    type: 'bundle',
    data: {
      name: 'Atreides Tokens',
      about: 'A representative bundle of house tokens.',
      band: { background: publishingTokenFace.background, label: 'ATREIDES' },
    },
  });
  const stormCards = STANDARD_STORM_CARDS.map((data) => asset({ type: 'card-storm', data }));
  const stormDeck = asset({
    type: 'deck',
    data: {
      name: 'Standard Storm Deck',
      about: 'One copy of each movement value from 1 to 6.',
      cardback: { mode: 'preset', key: 'storm' },
    },
  });
  baseline.assets.push(
    ...stormCards,
    stormDeck,
    ...strongholds,
    strongholdDeck,
    treachery,
    spice,
    custom,
    deck,
    disc,
    bundle
  );
  baseline.asset_relations.push(
    ...stormCards.map((card) => ({
      from_asset_id: ref(stormDeck.$key!),
      to_asset_id: ref(card.$key!),
      kind: 'deck-card',
      count: 1,
    }))
  );
  baseline.asset_relations.push(
    ...strongholds.map((row) => ({
      from_asset_id: ref(strongholdDeck.$key!),
      to_asset_id: ref(row.$key!),
      kind: 'deck-card',
      count: 1,
    })),
    { from_asset_id: ref(deck.$key!), to_asset_id: ref(treachery.$key!), kind: 'deck-card', count: 3 },
    { from_asset_id: ref(bundle.$key!), to_asset_id: ref(disc.$key!), kind: 'bundle-token', count: 1 }
  );
  baseline.assets.push(
    asset({ type: 'board', data: { name: 'Arrakis Official', about: '', board: arrakisBoardCapture.definition } })
  );
  /* Published like production's, so the pages that show the saved Arrakis board without a game get its face and territories. */
  baseline.publication_assets.push({
    asset_type: 'board',
    asset_id: refText('asset:board:arrakis-official', SEED_REF_TOKEN),
    cache_token: 'storybook-arrakis-official',
    published_at: 1,
    component_geometry: componentGeometrySchema.parse(arrakisOfficialGeometry),
  });
  baseline.ruleset_asset_slots.push(
    { ruleset_id: ref(RULESET_KEY), asset_id: ref('asset:board:arrakis-official'), slot: 'board' },
    { ruleset_id: ref(RULESET_KEY), asset_id: ref(deck.$key!), slot: 'treachery' },
    /* Every production ruleset's table has a storm deck (#3048). */
    { ruleset_id: ref(RULESET_KEY), asset_id: ref(stormDeck.$key!), slot: 'storm' },
    { ruleset_id: ref(RULESET_KEY), asset_id: ref(bundle.$key!), slot: 'customTokens' }
  );

  const questionKey = 'faq:when-does-the-storm-move';
  const answerKey = 'faq-answer:storm-movement';
  baseline.faq_items.push({
    $key: questionKey,
    ruleset_id: ref(RULESET_KEY),
    slug: 'when-does-the-storm-move',
    question: 'When does the storm move?',
    tags: ['rules'],
    asked_by: ref(VIEWER_KEY),
    created_at: STORY_TIME,
    updated_at: STORY_TIME,
    accepted_answer_id: null,
  });
  baseline.faq_answers.push({
    $key: answerKey,
    faq_item_id: ref(questionKey),
    answer: 'Move the storm marker at the start of the storm phase.',
    answered_by: ref(VIEWER_KEY),
    created_at: STORY_TIME,
  });
  seedVideos(baseline);
  seedChannels(baseline);
  baseline.admin_settings.push({
    key: 'publication',
    publication_pickup_enabled: true,
    renderer_revisions: {},
    updated_at: Date.parse(STORY_TIME),
  });
  baseline.publication_jobs.push({
    asset_type: 'faction-sheet',
    asset_id: 'house-atreides',
    asset_data: assetPublishingFaction,
    status: 'pending',
    attempt_counter: 0,
    created_at: Date.parse(STORY_TIME),
    updated_at: Date.parse(STORY_TIME),
  });
  return baseline;
}

export function asset({ data, type }: Readonly<{ data: unknown; type: string }>): StorybookRow<'assets'> {
  const parsed = parseAssetDataForWrite(type, data);
  return {
    $key: `asset:${type}:${slugify(parsed.name)}`,
    owner_id: ref(VIEWER_KEY),
    type,
    data: parsed.data,
    slug: slugify(parsed.name),
    created_at: STORY_TIME,
    updated_at: STORY_TIME,
    is_deleted: false,
    group_id: ref(GROUP_KEY),
  };
}

/**
 * A stored profile avatar drawn from one image, in the shape the schema's avatar validator accepts.
 * Stories set it on a profile row to give it a picture;
 * a row without one, or given no image (`null`), renders the initials.
 */
export function profileAvatar(url: string | null): NonNullable<StorybookRow<'profiles'>['avatar']> | null {
  return url === null ? null : { url, source_url: url, width: 256, height: 256 };
}

/**
 * A stored ruleset cover drawn from one image, in the shape the schema's cover validator accepts.
 * Stories set it on a ruleset row to give it a cover;
 * a row without one renders the fallback glyph.
 */
export function rulesetCover(url: string): NonNullable<StorybookRow<'rulesets'>['cover']> {
  return { url, thumb_url: url, source_url: url, width: 800, height: 600 };
}

export function ruleset({ about, name }: Readonly<{ about?: string; name: string }>): StorybookRow<'rulesets'> {
  const parsed = rulesetInputSchema.parse({
    name,
    about: about ?? `${name} is deterministic Storybook content for a complete page-level database scenario.`,
  });
  return {
    $key: `ruleset:${slugify(parsed.name)}`,
    name: parsed.name,
    slug: slugify(parsed.name),
    about: parsed.about,
    owner_id: ref(VIEWER_KEY),
    group_id: null,
    is_deleted: false,
    created_at: STORY_TIME,
    updated_at: STORY_TIME,
  };
}

export function faction({
  data,
  name,
}: Readonly<{ data?: Partial<FactionInput>; name: string }>): StorybookRow<'factions'> {
  const parsed = FactionInputSchema.parse({
    ...structuredClone(assetPublishingFaction),
    ...data,
    name,
  });
  return {
    $key: `faction:${slugify(parsed.name)}`,
    owner_id: ref(VIEWER_KEY),
    data: parsed,
    slug: slugify(parsed.name),
    created_at: STORY_TIME,
    updated_at: STORY_TIME,
    is_deleted: false,
    group_id: null,
  };
}

function visitReferences(value: unknown, visit: (key: string) => void) {
  if (!value || typeof value !== 'object') {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      visitReferences(item, visit);
    }
    return;
  }
  const object = value as Record<string, unknown>;
  if (typeof object.$seedRef === 'string') {
    visit(object.$seedRef);
    return;
  }
  for (const item of Object.values(object)) {
    visitReferences(item, visit);
  }
}

function collectKeys(database: StorybookDatabase) {
  const keys = new Set<string>();
  for (const rows of Object.values(database)) {
    for (const row of rows as Array<{ $key?: string }>) {
      if (!row.$key) {
        continue;
      }
      if (keys.has(row.$key)) {
        throw new Error(`Storybook database key ${row.$key} is duplicated.`);
      }
      keys.add(row.$key);
    }
  }
  return keys;
}

function validateReferences(database: StorybookDatabase, keys: Set<string>) {
  for (const rows of Object.values(database)) {
    for (const row of rows) {
      visitReferences(row, (key) => {
        if (!keys.has(key)) {
          throw new Error(`Storybook database reference ${key} has no matching row.`);
        }
      });
    }
  }
}

function validateDomainRows(
  database: Pick<StorybookDatabase, 'factions' | 'rulesets' | 'assets'>,
  keys: ReadonlySet<string>
) {
  /* An id inside an asset's data, such as a Nexus card's linked faction, exists only once the rows are seeded, so its key stands in for it here. */
  const placeholders = new Map([...keys].map((key) => [key, key]));
  for (const row of database.factions) {
    FactionInputSchema.parse(row.data);
    FactionRowSlugSchema.parse(row.slug);
  }
  for (const row of database.rulesets) {
    /* Stored production rulesets can predate the minimum About length required for new edits. */
    if (row.about === '') {
      rulesetInputSchema.pick({ name: true }).parse({ name: row.name });
    } else {
      rulesetInputSchema.parse({ name: row.name, about: row.about });
    }
  }
  for (const row of database.assets) {
    parseAssetDataForWrite(row.type, resolveSeedValue(row.data, placeholders));
  }
}

function patchedRows<Row extends { $patch?: object }>(rows: Row[]): Row[] {
  return rows.filter((row) => row.$patch).map((row) => ({ ...row, ...row.$patch }));
}

function validateDatabase(database: StorybookDatabase) {
  const keys = collectKeys(database);
  validateReferences(database, keys);
  validateDomainRows(database, keys);
  validateDomainRows(
    {
      factions: patchedRows(database.factions),
      rulesets: patchedRows(database.rulesets),
      assets: patchedRows(database.assets),
    },
    keys
  );
}

function orderSeedDocuments(documents: SeedInsertDocument[]) {
  const pending = [...documents];
  const ordered: SeedInsertDocument[] = [];
  const resolved = new Set<string>();
  while (pending.length > 0) {
    const readyIndex = pending.findIndex((document) => {
      let ready = true;
      visitReferences(document.value, (key) => {
        ready &&= resolved.has(key);
      });
      return ready;
    });
    if (readyIndex < 0) {
      throw new Error('Storybook database references contain a cycle.');
    }
    const [document] = pending.splice(readyIndex, 1);
    ordered.push(document);
    if (document.key) {
      resolved.add(document.key);
    }
  }
  return ordered;
}

function toSeedDocuments(database: StorybookDatabase): SeedDocument[] {
  validateDatabase(database);
  const documents: SeedInsertDocument[] = [];
  const patches: SeedPatch[] = [];
  for (const [table, rows] of Object.entries(database) as Array<[TableNames, Array<StorybookRow<TableNames>>]>) {
    for (const row of rows) {
      const { $key: key, $patch: patch, ...value } = row;
      documents.push({ key, table, value } as SeedInsertDocument);
      if (!patch) {
        continue;
      }
      if (!key) {
        throw new Error('A Storybook database $patch requires a row $key.');
      }
      patches.push({ operation: 'patch', key, table, value: patch } as SeedPatch);
    }
  }
  return [...orderSeedDocuments(documents), ...patches];
}

/*
 * Declares a fresh page-story database. The callback may mutate the canonical baseline or return
 * a replacement, including `emptyDatabase()`.
 */
export function db(
  change: DatabaseChange,
  options: Pick<DatabaseDefinition, 'elapsedMs' | 'discordVoice'> = {}
): DatabaseDefinition {
  return {
    create: () => {
      const baseline = baselineDatabase();
      return toSeedDocuments(change(baseline) ?? baseline);
    },
    ...options,
  };
}

export const storybookViewer = {
  name: TUTORIAL_PLAYERS[0]!.name,
  subjectKey: VIEWER_KEY,
} satisfies WorkerIdentity;
