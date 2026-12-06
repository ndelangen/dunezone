import { describe, expect, test } from 'vite-plus/test';

import { userImagePublicPath } from '../../src/shared/user-images/contract';
import type { SnapshotManifest } from './snapshot-anonymiser';
import {
  anonymiseExport,
  encodeDocumentId,
  SNAPSHOT_MANIFEST,
  scanSnapshot,
  SnapshotRefused,
  tableNumberOfId,
  verifySnapshot,
} from './snapshot-anonymiser';
import { snapshotPolicy } from './snapshot-policy';

type Row = Record<string, unknown>;

/*
 * The component entries a local backend export wrote for this app's components (#1566), with `homepageCommunity`,
 * which production still holds, in the same aggregate layout. The file names are the export's; the contents are made up.
 */
const COMPONENT_TABLES = {
  migrations: ['migrations'],
  rateLimiter: ['rateLimits'],
  statistics: ['btree', 'btreeNode'],
  profileDiscovery: ['btree', 'btreeNode'],
  profileActivity: ['btree', 'btreeNode'],
  homepageCommunity: ['btree', 'btreeNode'],
};

function componentEntries(prefix: string, tables: readonly string[]): [string, string][] {
  return [
    [
      `${prefix}_tables/documents.jsonl`,
      tables.map((name, index) => `{"name":"${name}","id":${10_001 + index}}\n`).join(''),
    ],
    ...tables.flatMap((table): [string, string][] => [
      [`${prefix}${table}/documents.jsonl`, '{"_id":"x","_creationTime":1,"value":1}\n'],
      [`${prefix}${table}/generated_schema.jsonl`, '"uniform"'],
    ]),
  ];
}

/** A synthetic export in `convex export` layout. Every value is made up here. */
function syntheticExport() {
  const tableNumbers = new Map(Object.keys(snapshotPolicy).map((table, index) => [table, 10_001 + index]));
  const rows = new Map<string, Row[]>();
  let next = 0;
  const numberOf = (table: string) => {
    if (!tableNumbers.has(table)) {
      tableNumbers.set(table, 10_001 + tableNumbers.size);
    }
    return tableNumbers.get(table)!;
  };
  return {
    add(table: string, fields: Row): string {
      next += 1;
      const internalId = new Uint8Array(16);
      internalId[15] = next;
      const _id = encodeDocumentId(numberOf(table), internalId);
      rows.set(table, [...(rows.get(table) ?? []), { _id, _creationTime: 1_700_000_000_000 + next, ...fields }]);
      return _id;
    },
    patch(table: string, id: string, fields: Row) {
      rows.set(
        table,
        (rows.get(table) ?? []).map((row) => (row._id === id ? { ...row, ...fields } : row))
      );
    },
    numberOf,
    entries(extra: Record<string, string> = {}): Map<string, string> {
      const entries = new Map<string, string>([
        ['README.md', '# Welcome to your Convex snapshot export!\n'],
        [
          '_tables/documents.jsonl',
          [...tableNumbers].map(([name, id]) => `${JSON.stringify({ name, id })}\n`).join(''),
        ],
      ]);
      for (const table of tableNumbers.keys()) {
        entries.set(
          `${table}/documents.jsonl`,
          (rows.get(table) ?? []).map((row) => `${JSON.stringify(row)}\n`).join('')
        );
        entries.set(`${table}/generated_schema.jsonl`, '"uniform"\n');
      }
      for (const [component, tables] of Object.entries(COMPONENT_TABLES)) {
        for (const [path, text] of componentEntries(`_components/${component}/`, tables)) {
          entries.set(path, text);
        }
      }
      for (const [path, text] of Object.entries(extra)) {
        entries.set(path, text);
      }
      return entries;
    },
  };
}

const timestamps = { created_at: '2026-01-01T00:00:00.000Z', updated_at: '2026-01-02T00:00:00.000Z' };

/** One author with a published faction, ruleset and question, and the private and deleted rows around them. */
function authorWorld() {
  const world = syntheticExport();
  const author = world.add('users', { name: 'Author', email: 'author@example.com' });
  world.add('authAccounts', { userId: author, provider: 'password', providerAccountId: 'author@example.com' });
  const created_at = timestamps.created_at;
  const group = world.add('groups', {
    name: 'Council',
    slug: 'council',
    created_by: author,
    is_deleted: false,
    created_at,
  });
  const deletedGroup = world.add('groups', {
    name: 'Old',
    slug: 'old',
    created_by: author,
    is_deleted: true,
    created_at,
  });
  world.add('group_members', { group_id: group, user_id: author, status: 'active' });
  world.add('profiles', {
    user_id: author,
    username: 'author',
    avatar_url: null,
    default_group_id: group,
    account_state: 'active',
    slug: 'author',
    ...timestamps,
  });
  const leaving = world.add('users', { name: 'Leaving', email: 'leaving@example.com' });
  world.add('profiles', {
    user_id: leaving,
    username: 'leaving',
    avatar_url: null,
    account_state: 'deletion_pending',
    slug: 'leaving',
    ...timestamps,
  });
  const faction = (fields: Row) =>
    world.add('factions', {
      owner_id: author,
      data: { name: 'Fremen' },
      slug: 'fremen',
      is_deleted: false,
      ...timestamps,
      ...fields,
    });
  const published = faction({ group_id: deletedGroup });
  const deleted = faction({ slug: 'gone', is_deleted: true, group_id: null });
  const ruleset = world.add('rulesets', {
    name: 'Classic',
    slug: 'classic',
    about: '',
    owner_id: author,
    group_id: group,
    is_deleted: false,
    ...timestamps,
  });
  world.add('ruleset_factions', { ruleset_id: ruleset, faction_id: published });
  world.add('ruleset_factions', { ruleset_id: ruleset, faction_id: deleted });
  const question = world.add('faq_items', {
    ruleset_id: ruleset,
    slug: '1',
    question: 'Can the Fremen ride worms?',
    asked_by: author,
    accepted_answer_id: null,
    ...timestamps,
  });
  const answer = world.add('faq_answers', {
    faq_item_id: question,
    answer: 'Yes',
    answered_by: author,
    created_at,
  });
  world.patch('faq_items', question, { accepted_answer_id: answer });
  return { world, author, group, published, deleted, ruleset, question, faction };
}

const COVER_URL = `https://dune.zone${userImagePublicPath(`${'a'.repeat(64)}.jpg`)}`;
/* The signed source `convex/rulebooks.coverImages.test.ts` plants: no run of hex, so only the projection keeps it out. */
const SIGNED_SOURCE = 'https://images.example/cover.png?signature=private-cover-secret&expires=9999999999';

/** Edition Contents whose one Cover holds a rehosted image fetched from a signed source. */
function signedCoverContents() {
  return {
    schemaVersion: 1,
    pageOrder: ['CVER'],
    pagesById: {
      CVER: {
        id: 'CVER',
        anchor: 'cover',
        title: 'Cover',
        layoutId: 'cover',
        showHeading: true,
        controlValues: {
          cover: {
            subtitle: '',
            supportingText: '',
            showDuneLogo: true,
            backgroundImageUrl: SIGNED_SOURCE,
            backgroundImage: { url: COVER_URL, sourceUrl: SIGNED_SOURCE, width: 1100, height: 1600 },
          },
        },
        blockOrderByRegion: {},
        blocksById: {},
      },
    },
  };
}

/** The author's ruleset with a Rulebook: a legacy Edition holding its Contents inline, and a current one with a Contents row. */
function rulebookWorld() {
  const authored = authorWorld();
  const { world, author, ruleset } = authored;
  const rulebook = world.add('rulebooks', {
    ruleset_id: ruleset,
    name: 'Manual',
    name_key: 'manual',
    slug: 'manual',
    sort_order: 0,
    current_edition_number: 2,
    created_by: author,
    is_deleted: false,
    ...timestamps,
  });
  const edition = (fields: Row) =>
    world.add('rulebook_editions', {
      rulebook_id: rulebook,
      created_by: author,
      created_at: timestamps.created_at,
      ...fields,
    });
  const first = edition({ edition_number: 1 });
  const current = edition({ edition_number: 2 });
  for (const editionId of [first, current]) {
    world.add('rulebook_edition_contents', { edition_id: editionId, contents: signedCoverContents() });
  }
  return { ...authored, rulebook, first, current };
}

function rowsOf(entries: ReadonlyMap<string, string>, table: string): Row[] {
  return (entries.get(`${table}/documents.jsonl`) ?? '')
    .split('\n')
    .filter((line) => line.length > 0)
    .map((line) => JSON.parse(line) as Row);
}

function manifestOf(entries: ReadonlyMap<string, string>): SnapshotManifest {
  return JSON.parse(entries.get(SNAPSHOT_MANIFEST)!) as SnapshotManifest;
}

/** The snapshot with one table's rows replaced, or its entry removed with null, and the manifest's count kept in step. */
function withRows(entries: ReadonlyMap<string, string>, table: string, rows: readonly Row[] | null) {
  const manifest = manifestOf(entries);
  const changed = new Map(entries);
  if (rows === null) {
    changed.delete(`${table}/documents.jsonl`);
    delete manifest.rows[table];
  } else {
    changed.set(`${table}/documents.jsonl`, rows.map((row) => `${JSON.stringify(row)}\n`).join(''));
    manifest.rows[table] = rows.length;
  }
  return changed.set(SNAPSHOT_MANIFEST, JSON.stringify(manifest));
}

function refusal(run: () => unknown): SnapshotRefused {
  try {
    run();
  } catch (error) {
    if (error instanceof SnapshotRefused) {
      return error;
    }
    throw error;
  }
  throw new Error('The anonymiser accepted an export it should have refused');
}

describe('anonymiseExport', () => {
  test('keeps FAQ references only when their question and faction or asset are published', () => {
    const { world, author, published, deleted, question } = authorWorld();
    const asset = world.add('assets', {
      owner_id: author,
      group_id: null,
      type: 'deck',
      slug: 'treachery',
      data: { name: 'Treachery' },
      is_deleted: false,
      ...timestamps,
    });
    const deletedAsset = world.add('assets', {
      owner_id: author,
      group_id: null,
      type: 'deck',
      slug: 'gone',
      data: { name: 'Gone' },
      is_deleted: true,
      ...timestamps,
    });
    const factionReference = world.add('faq_references', {
      faq_item_id: question,
      kind: 'faction',
      target_id: published,
    });
    const assetReference = world.add('faq_references', { faq_item_id: question, kind: 'asset', target_id: asset });
    world.add('faq_references', { faq_item_id: question, kind: 'faction', target_id: deleted });
    world.add('faq_references', { faq_item_id: question, kind: 'asset', target_id: deletedAsset });
    world.add('faq_references', { kind: 'asset', target_id: asset });

    const { entries } = anonymiseExport(world.entries());
    expect(rowsOf(entries, 'faq_references').map((row) => row._id)).toEqual([factionReference, assetReference]);
    expect(verifySnapshot(entries)).toEqual(manifestOf(entries));
  });

  test('drops unpublished rows, private tables and rows whose parent was dropped', () => {
    const { world, published, question } = authorWorld();
    const { entries } = anonymiseExport(world.entries());

    expect(rowsOf(entries, 'factions').map((row) => row._id)).toEqual([published]);
    expect(rowsOf(entries, 'groups').map((row) => row.slug)).toEqual(['council']);
    expect(rowsOf(entries, 'ruleset_factions').map((row) => row.faction_id)).toEqual([published]);
    expect(rowsOf(entries, 'profiles').map((row) => row.slug)).toEqual(['snapshot-owner']);
    expect(rowsOf(entries, 'faq_items').map((row) => row._id)).toEqual([question]);
    for (const table of ['authAccounts', 'group_members', 'faq_answers']) {
      expect(entries.has(`${table}/documents.jsonl`)).toBe(false);
    }
    expect([...entries.keys()].filter((path) => path.startsWith('_components/') || path === 'README.md')).toEqual([]);
  });

  test('drops the Discord switch and private nudge delivery records', () => {
    const { world, author, ruleset } = authorWorld();
    world.add('play_games', {
      name: 'Private game',
      slug: 'private-game',
      state: 'ready',
      ruleset_id: ruleset,
      creator_id: author,
      secret: 'a'.repeat(64),
      attempt_id: 'b'.repeat(64),
      created_at: 1_700_000_000_000,
      provision_expires_at: 1_700_000_060_000,
    });
    const authAccountId = world.add('authAccounts', {
      userId: author,
      provider: 'discord',
      providerAccountId: '1234567890',
    });
    world.add('play_discord_settings', { enabled: false, updated_at: 1_700_000_000_000 });

    const { entries, report } = anonymiseExport(world.entries());
    for (const table of ['play_discord_settings']) {
      expect(entries.has(`${table}/documents.jsonl`)).toBe(false);
      expect(report.tables.find((entry) => entry.table === table)).toMatchObject({ rowsIn: 1, rowsOut: 0 });
    }
    const output = [...entries.values()].join('\n');
    for (const value of [authAccountId]) {
      expect(output).not.toContain(value);
    }
    expect(verifySnapshot(entries)).toEqual(manifestOf(entries));
  });

  test('points user references at the placeholder owner and nulls references to dropped rows', () => {
    const { world, group } = authorWorld();
    const { entries } = anonymiseExport(world.entries());
    const { userId, profileId } = manifestOf(entries).placeholderOwner;

    expect(tableNumberOfId(userId)).toBe(world.numberOf('users'));
    expect(tableNumberOfId(profileId)).toBe(world.numberOf('profiles'));
    expect(rowsOf(entries, 'users')).toEqual([expect.objectContaining({ _id: userId })]);
    expect(rowsOf(entries, 'profiles')).toEqual([expect.objectContaining({ _id: profileId, user_id: userId })]);
    expect(rowsOf(entries, 'factions')[0]).toMatchObject({ owner_id: userId, group_id: null });
    expect(rowsOf(entries, 'rulesets')[0]).toMatchObject({ owner_id: userId, group_id: group });
    expect(rowsOf(entries, 'groups')[0]).toMatchObject({ created_by: userId });
    expect(rowsOf(entries, 'faq_items')[0]).toMatchObject({ asked_by: userId, accepted_answer_id: null });
  });

  test('drops the tables that left the schema by name, and still fails on a table in neither list', () => {
    const { world } = authorWorld();
    world.add('asset_rollouts', { renderer_version: 'planted-renderer' });
    world.add('asset_targets', { target_key: 'planted-target' });
    world.add('mystery', { value: 1 });
    world.add('another_mystery', { value: 2 });

    const error = refusal(() => anonymiseExport(world.entries({ '_storage/kg2abc': 'bytes' })));

    expect(error.problems).toEqual([
      'unexpected entries:\n  - _storage/kg2abc',
      'tables the snapshot policy does not classify:\n  - another_mystery\n  - mystery',
    ]);

    const { world: retiredOnly } = authorWorld();
    retiredOnly.add('asset_rollouts', { renderer_version: 'planted-renderer' });
    const { entries, report } = anonymiseExport(retiredOnly.entries());
    expect(entries.has('asset_rollouts/documents.jsonl')).toBe(false);
    expect([...entries.values()].join('\n')).not.toContain('planted-renderer');
    expect(report.tables.find(({ table }) => table === 'asset_rollouts')).toMatchObject({
      dropReason: 'retired asset publisher bookkeeping, not content',
      rowsIn: 1,
      rowsOut: 0,
    });
  });

  test('fails on a field the policy does not classify, without repeating its value', () => {
    const { world, faction } = authorWorld();
    faction({ slug: 'notes', notes: 'meet me behind the spice silo' });

    const error = refusal(() => anonymiseExport(world.entries()));

    expect(error.problems).toEqual(['factions: fields the snapshot policy does not classify:\n  - notes']);
    expect(error.message).not.toContain('spice silo');
  });

  test('the leak scan stops a planted email and token in published content, without repeating them', () => {
    const { world, faction } = authorWorld();
    const token = 'eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJzeW50aGV0aWMifQ.c2lnbmF0dXJlLXNpZ25hdHVyZQ';
    faction({ slug: 'leaky', data: { name: 'Leaky', lore: ['write to muad.dib@arrakis.example', { note: token }] } });

    const error = refusal(() => anonymiseExport(world.entries()));

    expect(error.problems).toEqual(['leak scan: email in factions.data', 'leak scan: token in factions.data']);
    expect(error.message).not.toContain('muad.dib');
    expect(error.message).not.toContain(token);
  });
});

describe('anonymiseExport on Rulebook Editions', () => {
  test.each([undefined, { size: 'gf9-expansion', design: 'restrained' }])(
    'projects current published settings instead of the private saved draft (%j)',
    (settings) => {
      const { world, rulebook, current } = rulebookWorld();
      world.patch('rulebooks', rulebook, { settings: { size: 'gf9-core', design: 'illustrated' } });
      if (settings) {
        world.patch('rulebook_editions', current, { settings });
      }
      const { entries } = anonymiseExport(world.entries());
      expect(rowsOf(entries, 'rulebooks')[0].settings).toEqual(settings ?? { size: 'a4', design: 'illustrated' });
    }
  );

  test('refuses a missing current Edition rather than copying private draft settings', () => {
    const { world, rulebook } = rulebookWorld();
    world.patch('rulebooks', rulebook, {
      current_edition_number: 3,
      settings: { size: 'gf9-core', design: 'restrained' },
    });
    expect(refusal(() => anonymiseExport(world.entries())).problems).toEqual([
      'rulebooks: 1 rows whose settings do not match a readable current Edition',
    ]);
  });

  test('the loader refuses private draft settings planted in an otherwise trusted snapshot', () => {
    const { world } = rulebookWorld();
    const { entries } = anonymiseExport(world.entries());
    expect(verifySnapshot(entries)).toEqual(manifestOf(entries));
    const rows = rowsOf(entries, 'rulebooks');
    rows[0].settings = { size: 'gf9-core', design: 'restrained' };
    const tampered = withRows(entries, 'rulebooks', rows);
    expect(refusal(() => verifySnapshot(tampered)).problems).toEqual([
      'rulebooks: 1 rows whose settings do not match a readable current Edition',
    ]);
  });

  test('replaces signed ruleset cover sources with the rehosted image', () => {
    const { world } = rulebookWorld();
    const url = `https://dune.zone${userImagePublicPath(`${'a'.repeat(64)}.jpg`)}`;
    const thumb = `https://dune.zone${userImagePublicPath(`${'b'.repeat(64)}.jpg`)}`;
    const token = 'eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJzeW50aGV0aWMifQ.c2lnbmF0dXJlLXNpZ25hdHVyZQ';
    world.add('rulesets', {
      name: 'Signed cover',
      slug: 'signed-cover',
      about: '',
      owner_id: 'unused',
      group_id: null,
      is_deleted: false,
      ...timestamps,
      cover: {
        url,
        thumb_url: thumb,
        source_url: `https://private-user-images.githubusercontent.com/cover.jpg?jwt=${token}`,
        width: 1280,
        height: 1600,
      },
    });
    const { entries } = anonymiseExport(world.entries());
    expect(rowsOf(entries, 'rulesets').find((row) => row.slug === 'signed-cover')?.cover).toEqual({
      url,
      thumb_url: thumb,
      source_url: url,
      width: 1280,
      height: 1600,
    });
    expect([...entries.values()].join('\n')).not.toContain(token);
    expect(verifySnapshot(entries)).toEqual(manifestOf(entries));
  });

  test('accepts rulesets with or without the retired image_cover and leaves it out of the snapshot', () => {
    const { world } = rulebookWorld();
    const url = `https://dune.zone${userImagePublicPath(`${'a'.repeat(64)}.jpg`)}`;
    const cover = { url, thumb_url: url, source_url: url, width: 800, height: 600 };
    const base = { about: '', owner_id: 'unused', group_id: null, is_deleted: false, ...timestamps, cover };
    world.add('rulesets', { ...base, name: 'Legacy cover', slug: 'legacy-cover', image_cover: url });
    world.add('rulesets', { ...base, name: 'Retired cover', slug: 'retired-cover' });
    const { entries } = anonymiseExport(world.entries());
    const rows = rowsOf(entries, 'rulesets').filter((row) =>
      ['legacy-cover', 'retired-cover'].includes(String(row.slug))
    );
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(row).not.toHaveProperty('image_cover');
      expect(row.cover).toEqual(cover);
    }
    expect(verifySnapshot(entries)).toEqual(manifestOf(entries));
  });

  test('shows Edition Contents the way the public reader does, so a signed cover source stays in production', () => {
    const { world, first, current } = rulebookWorld();
    const { entries } = anonymiseExport(world.entries());
    const publicCover = {
      backgroundImageUrl: COVER_URL,
      backgroundImage: { url: COVER_URL, sourceUrl: COVER_URL, width: 1100, height: 1600 },
    };

    expect([...entries.values()].join('\n')).not.toContain('private-cover-secret');
    const stored = rowsOf(entries, 'rulebook_edition_contents');
    expect(stored.map((row) => row.edition_id)).toEqual([first, current]);
    for (const { contents } of stored) {
      expect(contents).toMatchObject({ pagesById: { CVER: { controlValues: { cover: publicCover } } } });
    }
  });

  test('refuses Contents the public reader cannot read, without repeating them', () => {
    const { world, current } = rulebookWorld();
    world.add('rulebook_edition_contents', { edition_id: current, contents: { secret_draft: 'the spice silo plan' } });

    const error = refusal(() => anonymiseExport(world.entries()));

    expect(error.problems).toEqual(['rulebook_edition_contents: 1 rows whose contents the snapshot cannot project']);
    expect(error.message).not.toContain('spice silo');
  });

  test('drops a row that lacks the reference its parent rule reads', () => {
    const { world, ruleset, published } = rulebookWorld();
    world.add('ruleset_factions', { ruleset_id: ruleset });
    world.add('rulebook_edition_contents', { contents: { secret_draft: 'the spice silo plan' } });

    const { entries } = anonymiseExport(world.entries());

    expect(rowsOf(entries, 'ruleset_factions').map((row) => row.faction_id)).toEqual([published]);
    expect(rowsOf(entries, 'rulebook_edition_contents')).toHaveLength(2);
    expect([...entries.values()].join('\n')).not.toContain('spice silo');
  });

  test('reads the policy and field names as own keys, so Object members classify nothing', () => {
    const { world, faction } = authorWorld();
    faction({ slug: 'members', constructor: 'x', toString: 'y' });
    world.add('constructor', { value: 1 });

    const { problems } = refusal(() => anonymiseExport(world.entries()));

    expect(problems).toEqual([
      'tables the snapshot policy does not classify:\n  - constructor',
      'factions: fields the snapshot policy does not classify:\n  - constructor\n  - toString',
    ]);
  });
});

describe('anonymiseExport on component data', () => {
  test('drops every installed and retired component by name, nested components included', () => {
    const { world } = authorWorld();
    const nested = Object.fromEntries(componentEntries('_components/statistics/_components/shards/', ['btree']));

    const { entries, report } = anonymiseExport(world.entries(nested));

    expect([...entries.keys()].filter((path) => path.startsWith('_components/'))).toEqual([]);
    expect(report.droppedComponents).toEqual(
      ['homepageCommunity', 'migrations', 'profileActivity', 'profileDiscovery', 'rateLimiter', 'statistics'].map(
        (component) => ({ component, dropReason: expect.any(String) })
      )
    );
  });

  test('refuses a component the policy does not name and an entry outside the component layout', () => {
    const { world } = authorWorld();
    const extra = {
      ...Object.fromEntries(componentEntries('_components/newcomer/', ['items'])),
      '_components/constructor/_tables/documents.jsonl': '',
      '_components/Statistics/btree/documents.jsonl': '',
      '_components/statisticsX/btree/documents.jsonl': '',
      '_components/statistics/btree/documents.jsonl.bak': '',
      'x_components/statistics/btree/documents.jsonl': '',
      '_Components/statistics/btree/documents.jsonl': '',
      '_components/statistics/btree/notes.txt': 'planted-note',
      '_components/statistics/documents.jsonl': '',
      '_components/statistics/_components/documents.jsonl': '',
      '_components/statistics/_storage/kg2abc': 'bytes',
      '_components/../users/documents.jsonl': '',
    };

    const error = refusal(() => anonymiseExport(world.entries(extra)));

    expect(error.problems).toEqual([
      [
        'unexpected entries:',
        '  - _Components/statistics/btree/documents.jsonl',
        '  - _components/../users/documents.jsonl',
        '  - _components/statistics/_components/documents.jsonl',
        '  - _components/statistics/_storage/kg2abc',
        '  - _components/statistics/btree/documents.jsonl.bak',
        '  - _components/statistics/btree/notes.txt',
        '  - _components/statistics/documents.jsonl',
        '  - x_components/statistics/btree/documents.jsonl',
      ].join('\n'),
      'components the snapshot policy does not classify:\n  - Statistics\n  - constructor\n  - newcomer\n  - statisticsX',
    ]);
    expect(error.message).not.toContain('planted-note');
  });
});

describe('scanSnapshot', () => {
  test('finds sign-in rows, extra users and profiles, and denied fields, whatever the policy says', () => {
    const entries = new Map([
      [
        SNAPSHOT_MANIFEST,
        JSON.stringify({ placeholderOwner: { userId: 'placeholder', profileId: 'placeholder-profile' } }),
      ],
      ['authSessions/documents.jsonl', '{"_id":"a","userId":"b"}\n'],
      ['users/documents.jsonl', '{"_id":"placeholder"}\n{"_id":"someone"}\n'],
      ['profiles/documents.jsonl', '{"_id":"placeholder-profile"}\n{"_id":"someone-profile"}\n'],
      ['groups/documents.jsonl', '{"_id":"c","extra":{"phone":"0"}}\n'],
    ]);

    expect(scanSnapshot(entries)).toEqual([
      { table: 'authSessions', field: '*', kind: 'sign-in table' },
      { table: 'users', field: '*', kind: 'user row' },
      { table: 'profiles', field: '*', kind: 'profile row' },
      { table: 'groups', field: 'extra', kind: 'denied field' },
    ]);
  });

  test('passes a rehosted user image URL and still stops a bare token', () => {
    const key = '0123456789abcdef'.repeat(4);
    const url = `https://dune.zone${userImagePublicPath(`${key}.jpg`)}`;
    const rulesets = (...rows: Row[]) =>
      new Map([['rulesets/documents.jsonl', rows.map((row) => `${JSON.stringify(row)}\n`).join('')]]);

    expect(scanSnapshot(rulesets({ _id: 'r', about: url, cover: { url, width: 320, height: 320 } }))).toEqual([]);
    expect(
      scanSnapshot(
        rulesets(
          { _id: 'bare', slug: key },
          { _id: 'upper', cover: { url: `https://dune.zone${userImagePublicPath(`${key.toUpperCase()}.jpg`)}` } },
          { _id: 'long', about: `https://dune.zone${userImagePublicPath(`${key}${key}.jpg`)}` }
        )
      )
    ).toEqual([
      { table: 'rulesets', field: 'slug', kind: 'token' },
      { table: 'rulesets', field: 'cover', kind: 'token' },
      { table: 'rulesets', field: 'about', kind: 'token' },
    ]);
  });
});

describe('verifySnapshot', () => {
  test('accepts what the anonymiser wrote and refuses a raw export', () => {
    const { world } = authorWorld();
    const { entries } = anonymiseExport(world.entries());

    expect(verifySnapshot(entries)).toEqual(manifestOf(entries));
    const { problems } = refusal(() => verifySnapshot(world.entries()));
    expect(problems).toContain(
      `the file has no ${SNAPSHOT_MANIFEST} from the anonymiser, so it is not an anonymised snapshot`
    );
    expect(problems).toContainEqual(
      expect.stringMatching(/^tables the snapshot policy drops:\n(?: {2}- .+\n)* {2}- authAccounts(?:\n|$)/)
    );
  });

  test('refuses a table the policy drops or does not name, even under the anonymiser manifest', () => {
    const { world } = authorWorld();
    const { entries } = anonymiseExport(world.entries());
    const tampered = withRows(withRows(entries, 'faq_answers', [{ _id: 'planted', answer: 'Yes' }]), 'mystery', [
      { _id: 'planted' },
    ]);

    expect(refusal(() => verifySnapshot(tampered)).problems).toEqual([
      'tables the snapshot policy drops:\n  - faq_answers',
      'tables the snapshot policy does not classify:\n  - mystery',
    ]);
  });

  test.each(['play_discord_settings'])(
    'refuses a retained %s table even when the snapshot manifest includes it',
    (table) => {
      const { world } = authorWorld();
      const { entries } = anonymiseExport(world.entries());
      const tampered = withRows(entries, table, [{ _id: 'retained-discord-row' }]);

      expect(refusal(() => verifySnapshot(tampered)).problems).toEqual([
        `tables the snapshot policy drops:\n  - ${table}`,
      ]);
    }
  );

  test('refuses a file whose rows differ from the counts in its manifest', () => {
    const { world } = authorWorld();
    const { entries } = anonymiseExport(world.entries());
    const manifest = manifestOf(entries);
    manifest.rows.janeDoe = 1;
    const tampered = new Map(entries)
      .set('groups/documents.jsonl', '')
      .set(SNAPSHOT_MANIFEST, JSON.stringify(manifest));
    tampered.delete('rulesets/documents.jsonl');

    const error = refusal(() => verifySnapshot(tampered));
    expect(error.problems).toEqual([
      'tables whose rows differ from the manifest:\n  - groups: 1 in the manifest, 0 in the file\n  - rulesets: 1 in the manifest, no entry in the file',
      `${SNAPSHOT_MANIFEST} counts rows for 1 name that the file and the policy do not hold`,
    ]);
    expect(error.message).not.toContain('janeDoe');
  });

  test('refuses a file without factions, empty or left out, which the rebuild contract requires', () => {
    const { entries } = anonymiseExport(syntheticExport().entries());
    const { world } = authorWorld();
    const withoutFactions = withRows(anonymiseExport(world.entries()).entries, 'factions', null);

    for (const snapshot of [entries, withoutFactions]) {
      expect(refusal(() => verifySnapshot(snapshot)).problems).toEqual([
        'tables that must hold rows, which the file leaves empty:\n  - factions',
      ]);
    }
  });

  test("refuses users and profiles that are not the placeholder owner's rows alone", () => {
    const { world } = authorWorld();
    const { entries } = anonymiseExport(world.entries());
    const [user] = rowsOf(entries, 'users');
    const [profile] = rowsOf(entries, 'profiles');
    const placeholderRefusal = (tables: string[]) => [
      `tables that must hold the placeholder owner's row alone:\n${tables.map((table) => `  - ${table}`).join('\n')}`,
    ];

    const emptied = withRows(withRows(entries, 'users', []), 'profiles', [{ ...profile, username: 'Someone' }]);
    expect(refusal(() => verifySnapshot(emptied)).problems).toEqual(placeholderRefusal(['users', 'profiles']));
    const named = withRows(entries, 'users', [{ ...user, name: 'Author' }]);
    expect(refusal(() => verifySnapshot(named)).problems).toEqual(placeholderRefusal(['users']));
  });
});

describe('document ids', () => {
  test('decode the way a Convex backend encodes them', () => {
    /* A users id (table 10037) that a local backend issued for a synthetic deployment. */
    expect(tableNumberOfId('pn775r6153df41095dzcbptt418fa7z1')).toBe(10_037);
    expect(tableNumberOfId('pn775r6153df41095dzcbptt418fa7z2')).toBeNull();
  });
});
