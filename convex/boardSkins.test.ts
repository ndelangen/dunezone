/// <reference types="vite/client" />
/* @vitest-environment edge-runtime */
import { expect, test } from 'vite-plus/test';

import { publicationFaceId } from '../src/shared/asset-publishing/publicationTargets';
import { arrakisBoard } from '../src/shared/boards/geometry';
import { SKIN_DRAWING_REVISION, SKINS } from '../src/shared/boards/skins/skinBasics';
import { skinFingerprint, skinOutline } from '../src/shared/boards/skins/skinOutline';
import { api } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { applicationTest } from './application.test.fixture';
import { applicationTriggers } from './lib/applicationTriggers';

/* Arrakis board saves validate the full geometry; CI runs files in parallel, so the 5 s default is too tight. */
const BUDGET_MS = 30_000;

async function setup(active: boolean) {
  const t = applicationTest();
  const ownerId = await t.run(async (ctx) => {
    await ctx.db.insert('admin_settings', {
      key: 'publication',
      publication_pickup_enabled: true,
      renderer_revisions: active ? { 'board-skin': SKIN_DRAWING_REVISION } : {},
      updated_at: 1,
    });
    return await ctx.db.insert('users', { name: 'Creator' });
  });
  const owner = t.withIdentity({ subject: ownerId });
  const data = { name: 'Arrakis', about: '', board: arrakisBoard() };
  return { t, owner, data };
}

type Harness = Awaited<ReturnType<typeof setup>>;

const skinJobs = (t: Harness['t']) =>
  t.run((ctx) =>
    ctx.db
      .query('publication_jobs')
      .withIndex('by_asset_type_status_created_at', (q) => q.eq('asset_type', 'board-skin'))
      .take(20)
  );

const readiness = (t: Harness['t'], id: Id<'assets'>) =>
  t.run((ctx) =>
    ctx.db
      .query('board_readiness')
      .withIndex('by_asset', (q) => q.eq('asset_id', id))
      .unique()
  );

/** Lands the skin images as the publisher's completion does, through the triggers. */
const publish = (t: Harness['t'], publicationIds: string[]) =>
  t.run(async (raw) => {
    const { db } = applicationTriggers.wrapDB(raw);
    for (const id of publicationIds) {
      await db.insert('publication_assets', {
        asset_type: 'board-skin',
        asset_id: id,
        cache_token: 'token',
        published_at: 1,
      });
    }
  });

test(
  'a new board queues its three skin images and waits for them before a game may start',
  async () => {
    const { t, owner, data } = await setup(true);
    const board = await owner.mutation(api.assets.create, { type: 'board', data });
    const fingerprint = skinFingerprint(skinOutline(data.board));
    const ids = SKINS.map((skin) => publicationFaceId(fingerprint, skin));

    const jobs = await skinJobs(t);
    expect(jobs.map((job) => job.asset_id).sort()).toEqual([...ids].sort());
    expect(jobs.find((job) => job.asset_id === ids[1])?.asset_data).toEqual({
      skin: SKINS[1],
      outline: skinOutline(data.board),
    });
    expect(await readiness(t, board.id)).toMatchObject({ skin_fingerprint: fingerprint, skins_pending: true });

    await publish(t, ids.slice(0, 2));
    expect((await readiness(t, board.id))?.skins_pending).toBe(true);
    await publish(t, ids.slice(2));
    expect((await readiness(t, board.id))?.skins_pending).toBeUndefined();
  },
  BUDGET_MS
);

test(
  'renaming a territory keeps the skin images, while changing its terrain makes new ones',
  async () => {
    const { t, owner, data } = await setup(true);
    const board = await owner.mutation(api.assets.create, { type: 'board', data });
    const fingerprint = skinFingerprint(skinOutline(data.board));
    await publish(
      t,
      SKINS.map((skin) => publicationFaceId(fingerprint, skin))
    );
    await t.run(async (ctx) => {
      for (const job of await ctx.db.query('publication_jobs').take(20)) {
        await ctx.db.delete(job._id);
      }
    });

    const renamed = structuredClone(data);
    const key = Object.keys(renamed.board.properties)[0];
    renamed.board.properties[key] = { ...renamed.board.properties[key], name: 'Renamed flats' };
    await owner.mutation(api.assets.update, { id: board.id, data: renamed });
    expect(await skinJobs(t)).toHaveLength(0);
    expect((await readiness(t, board.id))?.skins_pending).toBeUndefined();

    const changed = structuredClone(renamed);
    const type = changed.board.properties[key].type;
    changed.board.properties[key] = { ...changed.board.properties[key], type: type === 'rock' ? 'sand' : 'rock' };
    await owner.mutation(api.assets.update, { id: board.id, data: changed });
    expect(await skinJobs(t)).toHaveLength(SKINS.length);
    expect(await readiness(t, board.id)).toMatchObject({
      skin_fingerprint: skinFingerprint(skinOutline(changed.board)),
      skins_pending: true,
    });
  },
  BUDGET_MS
);

test(
  'before the publisher draws skins, saving a board queues none and nothing waits',
  async () => {
    const { t, owner, data } = await setup(false);
    const board = await owner.mutation(api.assets.create, { type: 'board', data });
    expect(await skinJobs(t)).toHaveLength(0);
    expect((await readiness(t, board.id))?.skins_pending).toBeUndefined();
  },
  BUDGET_MS
);
