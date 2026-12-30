/// <reference types="vite/client" />
// @vitest-environment edge-runtime

import { afterEach, assert, beforeEach, describe, expect, test, vi } from 'vite-plus/test';

import { publishedR2Key } from '../src/shared/asset-publishing/publicationTargets';
import { assetPublishingFaction } from '../src/shared/factions/fixtures/assetPublishingFaction';
import { api, internal } from './_generated/api';
import { applicationTest } from './application.test.fixture';
import { projectPublicAssetPublishingStatus } from './assetPublishingStatus';
import { factionAuthor } from './factions.test.fixture';

const assetId = 'k1'.repeat(12);
const legacyToken = `v1.${'a'.repeat(22)}.${'b'.repeat(43)}`;
const executorSecret = 'executor-secret';
const activationSecret = 'activation-secret';

beforeEach(() => {
  vi.stubEnv('ASSET_PUBLISHER_EXECUTOR_SECRET', executorSecret);
  vi.stubEnv('ASSET_PUBLISHER_ACTIVATION_SECRET', activationSecret);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

async function publicationFixture() {
  const t = applicationTest();
  const ids = await t.run(async (ctx) => ({
    publicationId: await ctx.db.insert('publication_assets', {
      asset_type: 'faction_sheet',
      asset_id: assetId,
      cache_token: legacyToken,
      published_at: 1,
    }),
    jobId: await ctx.db.insert('publication_jobs', {
      asset_type: 'faction_sheet',
      asset_id: assetId,
      asset_data: {},
      status: 'in_progress',
      attempt_counter: 0,
      expires_at: Date.now() + 60_000,
      created_at: Date.now(),
      updated_at: Date.now(),
    }),
  }));
  return { t, ...ids };
}

function post(body: unknown, secret?: string): RequestInit {
  return {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(secret === undefined ? {} : { Authorization: `Bearer ${secret}` }),
    },
    body: JSON.stringify(body),
  };
}

describe('Publication pickup during image recovery', () => {
  const path = '/asset-publishing/executor/take-work';

  async function imageLease() {
    const app = applicationTest();
    const expiresAt = Date.now() + 60_000;
    const jobId = await app.run(async (ctx) => {
      await ctx.db.insert('admin_settings', {
        key: 'publication',
        publication_pickup_enabled: true,
        renderer_revisions: { 'token-disc': 1 },
        updated_at: 1,
      });
      return ctx.db.insert('publication_jobs', {
        asset_type: 'token-disc',
        asset_id: assetId,
        asset_data: {},
        status: 'in_progress',
        expires_at: expiresAt,
        attempt_counter: 9,
        created_at: 1,
        updated_at: 1,
      });
    });
    const report = async (pendingImageLease?: number) => {
      const body = { schemaVersion: 1, jobId, error: 'Image pending', pendingImageLease };
      return (await app.fetch('/asset-publishing/executor/fail-job', post(body, executorSecret))).json();
    };
    return { app, jobId, expiresAt, report };
  }

  test('an image collision releases only the matching lease and preserves the last attempt', async () => {
    const { app, jobId, expiresAt, report } = await imageLease();
    expect(await report(expiresAt)).toEqual({ ok: true, status: 'pending', attemptCounter: 9 });
    const released = await app.run((ctx) => ctx.db.get(jobId));
    expect(released).toMatchObject({ status: 'pending', attempt_counter: 9 });
    expect(released).not.toHaveProperty('expires_at');
    expect(released).not.toHaveProperty('error');

    const { items } = await app.mutation(internal.publicationJobs.takeWork, {});
    expect(items).toMatchObject([{ jobId }]);
    expect(await report(expiresAt)).toEqual({ ok: true, status: 'missing' });
    expect(await app.run((ctx) => ctx.db.get(jobId))).toMatchObject({
      status: 'in_progress',
      expires_at: items[0].expiresAt,
      attempt_counter: 9,
    });
    expect(await report()).toEqual({ ok: true, status: 'error', attemptCounter: 10 });
  });

  test('a newer save supersedes a capture blocked by a pending image', async () => {
    const { app, jobId, expiresAt, report } = await imageLease();
    const successor = await app.run((ctx) =>
      ctx.db.insert('publication_jobs', {
        asset_type: 'token-disc',
        asset_id: assetId,
        asset_data: {},
        status: 'pending',
        attempt_counter: 0,
        created_at: 2,
        updated_at: 2,
      })
    );
    expect(await report(expiresAt)).toEqual({ ok: true, status: 'missing' });
    expect(await app.run((ctx) => ctx.db.get(jobId))).toBeNull();
    expect(await app.run((ctx) => ctx.db.get(successor))).toMatchObject({ status: 'pending', attempt_counter: 0 });
  });

  test('charges one expired lease, holds that face and lets the other face through', async () => {
    const app = applicationTest();
    const front = await app.run(async (ctx) => {
      await ctx.db.insert('admin_settings', {
        key: 'publication',
        publication_pickup_enabled: true,
        renderer_revisions: { 'token-disc': 1 },
        updated_at: 1,
      });
      const job = { asset_type: 'token-disc', asset_data: {}, created_at: 1, updated_at: 1, attempt_counter: 0 };
      const frontId = await ctx.db.insert('publication_jobs', {
        ...job,
        asset_id: assetId,
        status: 'in_progress',
        expires_at: Date.now() - 1,
      });
      await ctx.db.insert('publication_jobs', { ...job, asset_id: `${assetId}.back`, status: 'pending' });
      return frontId;
    });
    const pickup = async (pendingImages?: string[]) =>
      (await app.fetch(path, post({ schemaVersion: 1, pendingImages }, executorSecret))).json();
    const held = [publishedR2Key('token-disc', assetId)];
    expect(await pickup(held)).toMatchObject({ recovered: 1, items: [{ assetId: `${assetId}.back` }] });
    expect(await pickup(held)).toMatchObject({ recovered: 0, items: [] });
    expect(await app.run((ctx) => ctx.db.get(front))).toMatchObject({ status: 'pending', attempt_counter: 1 });
    expect(await pickup()).toMatchObject({ recovered: 0, items: [{ jobId: front }] });
    expect(await app.run((ctx) => ctx.db.get(front))).toMatchObject({ status: 'in_progress', attempt_counter: 1 });
  });

  test('bounds the number and length of image keys within the executor request limit', async () => {
    const app = applicationTest();
    const pickup = (pendingImages: string[]) =>
      app.fetch(path, post({ schemaVersion: 1, pendingImages }, executorSecret));
    expect((await pickup(Array(64).fill('a'.repeat(200)))).status).toBe(200);
    expect((await pickup(Array(65).fill('a'))).status).toBe(400);
    expect((await pickup(['a'.repeat(201)])).status).toBe(400);
  });
});

describe('Publication recovery', () => {
  const path = '/asset-publishing/executor/is-current-publication';
  const identity = { schemaVersion: 1, assetType: 'faction_sheet', assetId, cacheToken: legacyToken };

  test('confirms only the accepted token for the exact asset after the job is gone', async () => {
    const { t: app, jobId } = await publicationFixture();
    const cacheToken = 'new-token';
    const completed = await app.fetch(
      '/asset-publishing/executor/complete-job',
      post({ schemaVersion: 1, jobId, cacheToken }, executorSecret)
    );
    expect(await completed.json()).toMatchObject({ status: 'completed' });
    const accepted = { ...identity, cacheToken };
    const response = await app.fetch(path, post(accepted, executorSecret));
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.json()).toEqual({ ok: true, current: true });

    for (const other of [
      identity,
      { ...accepted, assetType: 'faction-token' },
      { ...accepted, assetId: 'z'.repeat(24) },
    ]) {
      const stale = await app.fetch(path, post(other, executorSecret));
      expect(await stale.json()).toEqual({ ok: true, current: false });
    }
  });

  test('confirms the accepted revision of a faction leader after completion deletes its job', async () => {
    const app = applicationTest();
    const owner = await factionAuthor(app, 'Faction author');
    await app.run((ctx) =>
      ctx.db.insert('admin_settings', {
        key: 'publication',
        publication_pickup_enabled: true,
        renderer_revisions: { 'faction-leader': 1 },
        updated_at: 1,
      })
    );
    const faction = await owner.mutation(api.factions.create, { data: assetPublishingFaction, group_id: null });
    const leaderId = `${faction._id}.${faction.data.factionLeader.memberId}`;
    const { items } = await app.mutation(internal.publicationJobs.takeWork, {});
    const leaderJob = items.find((item) => item.assetType === 'faction-leader' && item.assetId === leaderId);
    assert(leaderJob);
    const { jobId } = leaderJob;
    const snapshot = await app.query(internal.publicationJobs.readJobForRender, { jobId });
    assert(snapshot);
    const cacheToken = crypto.randomUUID();
    const completed = await app.fetch(
      '/asset-publishing/executor/complete-job',
      post({ schemaVersion: 1, jobId, cacheToken, payloadHash: snapshot.payloadHash }, executorSecret)
    );
    expect(await completed.json()).toMatchObject({ status: 'completed' });
    expect(await app.run((ctx) => ctx.db.get(jobId))).toBeNull();

    const leader = { schemaVersion: 1, assetType: 'faction-leader', assetId: leaderId };
    const accepted = await app.fetch(path, post({ ...leader, cacheToken }, executorSecret));
    expect(await accepted.json()).toEqual({ ok: true, current: true });
    const other = await app.fetch(path, post({ ...leader, cacheToken: crypto.randomUUID() }, executorSecret));
    expect(await other.json()).toEqual({ ok: true, current: false });
  });

  test('requires executor credentials and a complete identity', async () => {
    const app = applicationTest();
    for (const secret of [undefined, activationSecret, 'wrong-secret']) {
      expect((await app.fetch(path, post(identity, secret))).status).toBe(404);
    }
    for (const invalid of [{ assetType: 'unknown' }, { assetId: '' }, { cacheToken: '' }, { schemaVersion: 2 }]) {
      expect((await app.fetch(path, post({ ...identity, ...invalid }, executorSecret))).status).toBe(400);
    }
  });
});

describe('Publication completion HTTP compatibility', () => {
  test.each(['123'])('stores an opaque cache buster without changing the public path: %s', async (cacheToken) => {
    const { t, jobId, publicationId } = await publicationFixture();
    const previous = await t.run(async (ctx) => await ctx.db.get(publicationId));
    expect(projectPublicAssetPublishingStatus('faction_sheet', previous).publicationHref).toBe(
      `/published/factions/${assetId}/sheet.pdf?v=${legacyToken}`
    );

    const response = await t.fetch(
      '/asset-publishing/executor/complete-job',
      post({ schemaVersion: 1, jobId, cacheToken }, executorSecret)
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.json()).toMatchObject({ ok: true, status: 'completed' });

    const publication = await t.run(async (ctx) => await ctx.db.get(publicationId));
    expect(publication).toMatchObject({ asset_id: assetId, cache_token: cacheToken });
    expect(projectPublicAssetPublishingStatus('faction_sheet', publication).publicationHref).toBe(
      `/published/factions/${assetId}/sheet.pdf?v=${cacheToken}`
    );
    expect(await t.run(async (ctx) => await ctx.db.get(jobId))).toBeNull();
  });

  test.each(['', 'x'.repeat(257)])(
    'rejects unusable completion metadata while retaining the publication: %s',
    async (cacheToken) => {
      const { t, jobId, publicationId } = await publicationFixture();
      const response = await t.fetch(
        '/asset-publishing/executor/complete-job',
        post({ schemaVersion: 1, jobId, cacheToken }, executorSecret)
      );
      expect(response.status).toBe(400);
      expect(await t.run(async (ctx) => await ctx.db.get(publicationId))).toMatchObject({ cache_token: legacyToken });
      expect(await t.run(async (ctx) => await ctx.db.get(jobId))).toMatchObject({ status: 'in_progress' });
    }
  );

  test('completion still requires the executor credential and leaves rejected work untouched', async () => {
    const { t, jobId, publicationId } = await publicationFixture();
    for (const secret of [undefined, activationSecret, 'wrong-secret']) {
      const response = await t.fetch(
        '/asset-publishing/executor/complete-job',
        post({ schemaVersion: 1, jobId, cacheToken: '123' }, secret)
      );
      expect(response.status).toBe(404);
    }
    expect(await t.run(async (ctx) => await ctx.db.get(publicationId))).toMatchObject({ cache_token: legacyToken });
    expect(await t.run(async (ctx) => await ctx.db.get(jobId))).toMatchObject({ status: 'in_progress' });
  });

  test('activation and executor credentials remain separate', async () => {
    const t = applicationTest();
    const revisions = { schemaVersion: 1, operation: 'read' };
    expect((await t.fetch('/asset-publishing/revisions', post(revisions, executorSecret))).status).toBe(404);
    expect((await t.fetch('/asset-publishing/revisions', post(revisions, activationSecret))).status).toBe(200);

    vi.stubEnv('ASSET_PUBLISHER_ACTIVATION_SECRET', executorSecret);
    expect((await t.fetch('/asset-publishing/revisions', post(revisions, executorSecret))).status).toBe(404);
    expect(
      (await t.fetch('/asset-publishing/executor/take-work', post({ schemaVersion: 1 }, executorSecret))).status
    ).toBe(404);
  });
});
