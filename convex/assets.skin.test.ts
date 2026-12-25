/// <reference types="vite/client" />
// @vitest-environment edge-runtime

import { afterEach, describe, expect, test, vi } from 'vite-plus/test';

import { api } from './_generated/api';
import { applicationTest } from './application.test.fixture';

const texture = (url: string) => ({ url, source_url: 'https://images.example/texture.png', width: 1024, height: 1024 });
const delivered = (hex: string, origin = 'https://dune.zone') => texture(`${origin}/user-images/${hex.repeat(64)}.jpg`);

const SKIN = {
  name: 'Dusk dunes',
  textures: { sand: delivered('a'), rock: delivered('b'), stronghold: delivered('c') },
};

async function creator() {
  const t = applicationTest();
  const userId = await t.run(async (ctx) => await ctx.db.insert('users', { name: 'Skin creator' }));
  return { t, owner: t.withIdentity({ subject: userId }) };
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('skin assets', () => {
  test('saves a skin with its stored textures and queues no publication for it', async () => {
    const { t, owner } = await creator();
    const created = await owner.mutation(api.assets.create, { type: 'skin', data: SKIN });
    expect(created.slug).toBe('dusk-dunes');
    await owner.mutation(api.assets.update, {
      id: created.id,
      data: { ...SKIN, textures: { ...SKIN.textures, polar: delivered('d') } },
    });
    const { row, jobs } = await t.run(async (ctx) => ({
      row: await ctx.db.get('assets', created.id),
      jobs: await ctx.db.query('publication_jobs').collect(),
    }));
    expect(row?.data).toMatchObject({ textures: { polar: delivered('d') } });
    expect(jobs.filter((job) => job.asset_id === created.id)).toEqual([]);
  });

  test('refuses a texture that is not one of our stored images', async () => {
    const { owner } = await creator();
    const pasted = texture('https://images.example/sand.png');
    await expect(
      owner.mutation(api.assets.create, {
        type: 'skin',
        data: { ...SKIN, textures: { ...SKIN.textures, sand: pasted } },
      })
    ).rejects.toThrow();
    const foreignStore = delivered('a', 'https://images.example');
    await expect(
      owner.mutation(api.assets.create, {
        type: 'skin',
        data: { ...SKIN, textures: { ...SKIN.textures, rock: foreignStore } },
      })
    ).rejects.toThrow();
  });

  test('takes a local delivery origin only where this deployment delivers from it', async () => {
    const { owner } = await creator();
    const local = { ...SKIN, textures: { ...SKIN.textures, stronghold: delivered('c', 'http://localhost:8787') } };
    await expect(owner.mutation(api.assets.create, { type: 'skin', data: local })).rejects.toThrow(
      'Store the texture image before saving the skin'
    );
    vi.stubEnv('USER_IMAGE_INGEST_BASE_URL', 'http://localhost:8787');
    await expect(owner.mutation(api.assets.create, { type: 'skin', data: local })).resolves.toMatchObject({
      slug: 'dusk-dunes',
    });
  });
});
