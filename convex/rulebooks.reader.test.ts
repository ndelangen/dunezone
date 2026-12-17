// @vitest-environment edge-runtime

import { ConvexError } from 'convex/values';
import { describe, expect, test } from 'vite-plus/test';

import { publishedHref } from '../src/shared/asset-publishing/publicationTargets';
import { RULEBOOK_CATALOGUE_VERSION } from '../src/shared/rulebooks/contents';
import type { RulebookContentsV1 } from '../src/shared/rulebooks/contents';
import { rulebookEditionArtifactPath } from '../src/shared/rulebooks/editionArtifacts';
import { api } from './_generated/api';
import { rulebookFixture, seedRulebookStarterContents } from './rulebooks.test.fixture';
import { rulebookReaderAs } from './viewerAccess.test.fixture';

async function readerFixture() {
  const fixture = await rulebookFixture();
  const created = await fixture.owner.mutation(api.rulebooks.create, {
    catalogue_version: RULEBOOK_CATALOGUE_VERSION,
    ruleset_id: fixture.ids.rulesetId,
    name: 'Reader manual',
    source: { kind: 'starter' },
  });
  return {
    ...fixture,
    created,
    locator: {
      ruleset_slug: 'rulebook-test-rules',
      rulebook_slug: created.rulebook.slug,
    },
  };
}

describe('Rulebook current-Edition reader', () => {
  test('allows public reading without exposing or depending on a draft', async () => {
    const { t, owner, outsider, created, locator } = await readerFixture();
    const contents = structuredClone(created.draft.contents) as RulebookContentsV1;
    contents.pagesById.RULE!.title = 'Unpublished draft title';
    await owner.mutation(api.rulebooks.save, {
      rulebook_id: created.rulebook._id,
      expected_revision: 1,
      contents,
    });

    for (const reader of [t, owner, outsider]) {
      const page = await reader.query(api.rulebooks.readerPage, locator);
      expect(page?.ruleset).toEqual({ name: 'Rulebook test rules', slug: 'rulebook-test-rules' });
      expect(page?.edition.contents).toEqual(created.edition.contents);
      expect(page).not.toHaveProperty('draft');
    }
    await t.run((ctx) => ctx.db.delete('rulebook_drafts', created.draft._id));
    expect((await t.query(api.rulebooks.readerPage, locator))?.edition.contents).toEqual(created.edition.contents);
  });

  test('offers editing to maintainers and deletion only to the Ruleset owner', async () => {
    const { t, owner, member, outsider, locator } = await readerFixture();
    expect(await rulebookReaderAs(owner, locator)).toMatchObject({ canEdit: true, canDelete: true });
    expect(await rulebookReaderAs(member, locator)).toMatchObject({ canEdit: true, canDelete: false });
    for (const reader of [t, outsider]) {
      expect(await rulebookReaderAs(reader, locator)).toMatchObject({ canEdit: false, canDelete: false });
    }
    const pages = await Promise.all(
      [t, owner, member, outsider].map((reader) => reader.query(api.rulebooks.readerDelivery, locator))
    );
    for (const page of pages) {
      expect(page).toEqual(pages[0]);
    }
  });

  test('reads current and selected historical Editions without falling back to another Edition or draft', async () => {
    const { t, created, locator } = await readerFixture();
    const contents = structuredClone(created.edition.contents) as RulebookContentsV1;
    contents.pagesById.RULE!.title = 'Second Edition movement';
    const editionId = await t.run(async (ctx) => {
      const id = await ctx.db.insert('rulebook_editions', {
        rulebook_id: created.rulebook._id,
        edition_number: 2,
        created_at: '2026-08-31T00:00:00.000Z',
        created_by: created.edition.created_by,
      });
      await ctx.db.insert('rulebook_edition_contents', { edition_id: id, contents });
      await ctx.db.patch('rulebooks', created.rulebook._id, {
        current_edition_number: 2,
      });
      return id;
    });
    expect(await t.query(api.rulebooks.readerPage, locator)).toMatchObject({
      edition: { edition_number: 2, contents },
      editions: [{ edition_number: 2, created_at: '2026-08-31T00:00:00.000Z' }, { edition_number: 1 }],
    });
    expect(
      await t.query(api.rulebooks.readerPage, {
        ...locator,
        edition_number: 1,
      })
    ).toMatchObject({
      edition: { edition_number: 1, contents: created.edition.contents },
    });
    const refusal = t.query(api.rulebooks.readerPage, {
      ...locator,
      edition_number: 99,
    });
    await expect(refusal).rejects.toThrow('Rulebook Edition 99 does not exist');
    /* The kind matters as much as the words: a plain Error is redacted to "Server Error" outside dev, and the reader renders `error.message` verbatim. */
    await expect(refusal).rejects.toThrow(ConvexError);
    await t.run((ctx) => ctx.db.delete('rulebook_editions', editionId));
    await expect(t.query(api.rulebooks.readerPage, locator)).rejects.toThrow('Rulebook edition not found');
  });

  test('returns the complete metadata history while reading only the selected Edition Contents', async () => {
    const { t, created, locator } = await readerFixture();
    const total = 30;
    await t.run(async (ctx) => {
      for (let number = 2; number <= total; number += 1) {
        const editionId = await ctx.db.insert('rulebook_editions', {
          rulebook_id: created.rulebook._id,
          edition_number: number,
          created_at: `2026-08-${String(number).padStart(2, '0')}T00:00:00.000Z`,
          created_by: created.edition.created_by,
        });
        /*
         * Intermediate metadata rows deliberately have no Contents row.
         * If history joined their Contents, this query could not return the complete selector.
         */
        if (number === total) {
          await ctx.db.insert('rulebook_edition_contents', {
            edition_id: editionId,
            contents: created.edition.contents,
          });
        }
      }
      await ctx.db.patch('rulebooks', created.rulebook._id, {
        current_edition_number: total,
      });
    });

    const current = await t.query(api.rulebooks.readerPage, locator);
    expect(current?.edition.edition_number).toBe(total);
    expect(current?.editions).toHaveLength(total);
    expect(current?.editions.at(0)?.edition_number).toBe(total);
    expect(current?.editions.at(-1)?.edition_number).toBe(1);

    const oldest = await t.query(api.rulebooks.readerPage, { ...locator, edition_number: 1 });
    expect(oldest?.edition.edition_number).toBe(1);
    expect(oldest?.edition.contents).toEqual(created.edition.contents);
    expect(oldest?.editions.at(-1)?.edition_number).toBe(1);
    expect(oldest?.editions).toHaveLength(total);
  });

  test('exposes a permanent artifact link only after that artifact is ready', async () => {
    const { t, created, locator } = await readerFixture();
    const htmlPath = rulebookEditionArtifactPath(created.rulebook._id, 1, 'html');
    expect(await t.query(api.rulebooks.readerPage, locator)).toMatchObject({
      edition: {
        html: { status: 'preparing', href: null },
        pdf: { status: 'preparing', href: null },
      },
    });
    await t.run(async (ctx) => {
      const html = await ctx.db
        .query('rulebook_edition_artifacts')
        .withIndex('by_edition_and_kind', (query) => query.eq('edition_id', created.edition._id).eq('kind', 'html'))
        .unique();
      if (!html) {
        throw new Error('Reader fixture is missing the HTML artifact');
      }
      await ctx.db.patch('rulebook_edition_artifacts', html._id, { status: 'ready' });
    });
    expect(await t.query(api.rulebooks.readerPage, locator)).toMatchObject({
      edition: {
        html: { status: 'ready', href: htmlPath },
        pdf: { status: 'preparing', href: null },
      },
    });
  });

  test('lists every Edition newest first with its readiness, and none for a deleted Rulebook', async () => {
    const { t, created, locator } = await readerFixture();
    const htmlPath = rulebookEditionArtifactPath(created.rulebook._id, 1, 'html');
    await t.run(async (ctx) => {
      const id = await ctx.db.insert('rulebook_editions', {
        rulebook_id: created.rulebook._id,
        edition_number: 2,
        created_at: '2026-08-31T00:00:00.000Z',
        created_by: created.edition.created_by,
      });
      await ctx.db.insert('rulebook_edition_contents', { edition_id: id, contents: created.edition.contents });
      await ctx.db.patch('rulebooks', created.rulebook._id, { current_edition_number: 2 });
      const html = await ctx.db
        .query('rulebook_edition_artifacts')
        .withIndex('by_edition_and_kind', (query) => query.eq('edition_id', created.edition._id).eq('kind', 'html'))
        .unique();
      if (!html) {
        throw new Error('Reader fixture is missing the HTML artifact');
      }
      await ctx.db.patch('rulebook_edition_artifacts', html._id, { status: 'ready' });
    });
    expect(await t.query(api.rulebooks.editionHistory, locator)).toMatchObject({
      rulebook: { current_edition_number: 2 },
      editions: [
        {
          edition_number: 2,
          created_at: '2026-08-31T00:00:00.000Z',
          html: { status: 'preparing', href: null },
          pdf: { status: 'preparing', href: null },
        },
        { edition_number: 1, html: { status: 'ready', href: htmlPath }, pdf: { status: 'preparing', href: null } },
      ],
    });
    expect(await t.query(api.rulebooks.editionHistory, { ...locator, rulebook_slug: 'missing' })).toBeNull();
    await t.run((ctx) => ctx.db.patch('rulebooks', created.rulebook._id, { is_deleted: true, deleted_at: 'now' }));
    expect(await t.query(api.rulebooks.editionHistory, locator)).toBeNull();
  });

  test.each(['rulebook', 'ruleset'] as const)(
    'hides missing and deleted %s content from every reader',
    async (kind) => {
      const { t, owner, ids, created, locator } = await readerFixture();
      expect(
        await t.query(api.rulebooks.readerPage, {
          ...locator,
          rulebook_slug: 'missing',
        })
      ).toBeNull();
      expect(
        await t.query(api.rulebooks.readerPage, {
          ...locator,
          ruleset_slug: 'other-rulebook-test-rules',
        })
      ).toBeNull();
      await t.run(async (ctx) => {
        if (kind === 'rulebook') {
          await ctx.db.patch('rulebooks', created.rulebook._id, {
            is_deleted: true,
          });
        } else {
          await ctx.db.patch('rulesets', ids.rulesetId, { is_deleted: true });
        }
      });
      expect(await t.query(api.rulebooks.readerPage, locator)).toBeNull();
      expect(await owner.query(api.rulebooks.readerPage, locator)).toBeNull();
    }
  );

  test('resolves published images referenced by the Edition and omits deleted Assets', async () => {
    const { t, ids, created, locator } = await readerFixture();
    const legacy = await seedRulebookStarterContents(t, created);
    const assetId = await t.run(async (ctx) => {
      const id = await ctx.db.insert('assets', {
        type: 'token-disc',
        slug: 'storm',
        owner_id: ids.ownerId,
        group_id: null,
        is_deleted: false,
        data: { name: 'Storm marker' },
        created_at: '2026-08-31',
        updated_at: '2026-08-31',
      });
      await ctx.db.insert('publication_assets', {
        asset_type: 'token-disc',
        asset_id: id,
        cache_token: 'ready',
        published_at: 1,
      });
      const contents = structuredClone(legacy);
      for (const page of Object.values(contents.pagesById)) {
        for (const block of Object.values(page.blocksById)) {
          if (block.kind === 'referenced-illustration') {
            block.source = { kind: 'asset', assetId: id };
          }
        }
      }
      const stored = await ctx.db
        .query('rulebook_edition_contents')
        .withIndex('by_edition_id', (query) => query.eq('edition_id', created.edition._id))
        .unique();
      if (!stored) {
        throw new Error('Reader fixture is missing Edition Contents');
      }
      await ctx.db.patch('rulebook_edition_contents', stored._id, { contents });
      return id;
    });
    expect(await t.query(api.rulebooks.readerPage, locator)).toMatchObject({
      assetsById: {
        [assetId]: {
          name: 'Storm marker',
          imageUrl: publishedHref('token-disc', assetId, 'ready'),
        },
      },
    });
    await t.run((ctx) => ctx.db.patch('assets', assetId, { is_deleted: true }));
    expect((await t.query(api.rulebooks.readerPage, locator))?.assetsById).toEqual({});
  });
});

describe('Rulebook HTML reader delivery', () => {
  async function readyHtml(fixture: Awaited<ReturnType<typeof readerFixture>>) {
    await fixture.t.run(async (ctx) => {
      const artifact = await ctx.db
        .query('rulebook_edition_artifacts')
        .withIndex('by_edition_and_kind', (q) => q.eq('edition_id', fixture.created.edition._id).eq('kind', 'html'))
        .unique();
      await ctx.db.patch('rulebook_edition_artifacts', artifact!._id, { status: 'ready' });
    });
  }

  test('links to other books and recent questions in the same ruleset on both reader paths', async () => {
    const fixture = await readerFixture();
    const { t, ids, locator, created, seedRulebooks } = fixture;
    await seedRulebookStarterContents(t, created);
    const titles = ['Basic', 'Advanced', 'Expansion', 'Glossary'];
    const books = await seedRulebooks(titles.map((name) => ({ name, slug: name.toLowerCase() })));
    await t.run(async (ctx) => {
      for (const [index, rulebookId] of books.entries()) {
        const at = `2026-04-0${index + 1}T00:00:00.000Z`;
        await ctx.db.insert('rulebook_editions', {
          rulebook_id: rulebookId,
          edition_number: 1,
          created_by: ids.ownerId,
          created_at: at,
        });
        await ctx.db.insert('faq_items', {
          ruleset_id: ids.rulesetId,
          slug: String(index + 1),
          question: `How does ${titles[index]} work?`,
          asked_by: ids.ownerId,
          created_at: at,
          updated_at: at,
          accepted_answer_id: null,
        });
      }
    });
    await readyHtml(fixture);
    for (const render_contents of [false, true]) {
      const page = await t.query(api.rulebooks.readerDelivery, { ...locator, render_contents });
      expect(page?.relatedBooks.map((entry) => entry.slug)).toEqual(['basic', 'advanced', 'expansion']);
      expect(page?.discussions.map((entry) => entry.slug)).toEqual(['4', '3', '2']);
    }
  });

  test('starter books ahead of a filled edition do not crowd it out of the reading list', async () => {
    const { owner, ids, t, locator } = await readerFixture();
    for (const name of ['One', 'Two', 'Three', 'Four', 'Battle rules']) {
      const book = await owner.mutation(api.rulebooks.create, {
        catalogue_version: RULEBOOK_CATALOGUE_VERSION,
        ruleset_id: ids.rulesetId,
        name,
        source: { kind: 'starter' },
      });
      if (name === 'Battle rules') {
        await seedRulebookStarterContents(t, book);
      }
    }
    expect((await t.query(api.rulebooks.readerDelivery, locator))?.relatedBooks).toEqual([
      { slug: 'battle-rules', name: 'Battle rules' },
    ]);
  });

  test('ready HTML does not load Edition contents, source records or private drafts', async () => {
    const fixture = await readerFixture();
    await readyHtml(fixture);
    await fixture.t.run(async (ctx) => {
      const contents = await ctx.db
        .query('rulebook_edition_contents')
        .withIndex('by_edition_id', (q) => q.eq('edition_id', fixture.created.edition._id))
        .unique();
      await ctx.db.delete('rulebook_edition_contents', contents!._id);
      await ctx.db.delete('rulebook_drafts', fixture.created.draft._id);
    });
    const page = await rulebookReaderAs(fixture.t, fixture.locator);
    expect(page?.body).toEqual({
      kind: 'html',
      href: rulebookEditionArtifactPath(fixture.created.rulebook._id, 1, 'html'),
    });
    expect(page).not.toHaveProperty('draft');
    expect(page?.edition).not.toHaveProperty('contents');
    expect(page).toMatchObject({ canEdit: false, canDelete: false });
    expect(await rulebookReaderAs(fixture.owner, fixture.locator)).toMatchObject({ canEdit: true, canDelete: true });
    expect(await rulebookReaderAs(fixture.member, fixture.locator)).toMatchObject({ canEdit: true, canDelete: false });
  });

  test('unfinished current HTML renders that Edition, while historical ready HTML stays selectable', async () => {
    const fixture = await readerFixture();
    await readyHtml(fixture);
    await fixture.t.run(async (ctx) => {
      const id = await ctx.db.insert('rulebook_editions', {
        rulebook_id: fixture.created.rulebook._id,
        edition_number: 2,
        created_at: '2026-10-12',
        created_by: fixture.ids.ownerId,
      });
      await ctx.db.insert('rulebook_edition_contents', { edition_id: id, contents: fixture.created.edition.contents });
      await ctx.db.patch('rulebooks', fixture.created.rulebook._id, { current_edition_number: 2 });
    });
    expect(await fixture.t.query(api.rulebooks.readerDelivery, fixture.locator)).toMatchObject({
      edition: { edition_number: 2, html: { status: 'preparing' } },
      body: { kind: 'render', contents: fixture.created.edition.contents },
    });
    expect(
      await fixture.t.query(api.rulebooks.readerDelivery, { ...fixture.locator, edition_number: 1 })
    ).toMatchObject({
      edition: { edition_number: 1 },
      body: { kind: 'html' },
    });
    expect(
      await fixture.t.query(api.rulebooks.readerDelivery, {
        ...fixture.locator,
        edition_number: 1,
        render_contents: true,
      })
    ).toMatchObject({
      edition: { edition_number: 1 },
      body: { kind: 'render', contents: fixture.created.edition.contents },
    });
  });

  test.each(['rulebook', 'ruleset'] as const)('deleted %s stops HTML reader metadata delivery', async (kind) => {
    const fixture = await readerFixture();
    await readyHtml(fixture);
    await fixture.t.run(async (ctx) => {
      if (kind === 'rulebook') {
        await ctx.db.patch('rulebooks', fixture.created.rulebook._id, { is_deleted: true });
      } else {
        await ctx.db.patch('rulesets', fixture.ids.rulesetId, { is_deleted: true });
      }
    });
    expect(await fixture.t.query(api.rulebooks.readerDelivery, fixture.locator)).toBeNull();
  });
});

test('published reader metadata stays below 16 KiB when Edition Contents grow', async () => {
  const { t, created, locator } = await readerFixture();
  await t.run(async (ctx) => {
    const contents = await ctx.db
      .query('rulebook_edition_contents')
      .withIndex('by_edition_id', (q) => q.eq('edition_id', created.edition._id))
      .unique();
    const large = structuredClone(contents!.contents) as RulebookContentsV1;
    large.pagesById.RULE!.title = 'Large published text '.repeat(8000);
    await ctx.db.patch('rulebook_edition_contents', contents!._id, { contents: large });
    const artifact = await ctx.db
      .query('rulebook_edition_artifacts')
      .withIndex('by_edition_and_kind', (q) => q.eq('edition_id', created.edition._id).eq('kind', 'html'))
      .unique();
    await ctx.db.patch('rulebook_edition_artifacts', artifact!._id, { status: 'ready' });
  });
  const page = await t.run(
    async (ctx) =>
      await ctx.runQuery(api.rulebooks.readerDelivery, locator, {
        transactionLimits: { bytesRead: 16 * 1024 },
      })
  );
  expect(page?.edition.html.status).toBe('ready');
  expect(page?.edition).not.toHaveProperty('contents');
  await expect(
    t.run(
      async (ctx) =>
        await ctx.runQuery(api.rulebooks.readerPage, locator, {
          transactionLimits: { bytesRead: 16 * 1024 },
        })
    )
  ).rejects.toThrow(/Read too much data/);
});
