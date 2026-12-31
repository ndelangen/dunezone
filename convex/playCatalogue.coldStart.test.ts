/* @vitest-environment edge-runtime */
import { expect, test, vi } from 'vite-plus/test';

import { api } from './_generated/api';
import { playPerson, playRuleset, playTest } from './play.test.fixture';

/* Convex loads the entire imported module before the first database read, including unrelated endpoint validators. */
vi.mock('./assets', () => {
  throw new Error('Play loaded the asset editor endpoints');
});

test('supply loads without mutation triggers and neither supply nor creation loads the asset editor', async () => {
  const t = playTest();
  const { subject, rulesetId } = await t.run(async (ctx) => {
    const person = await playPerson(ctx, 'Owner');
    return { subject: person.subject, rulesetId: await playRuleset(ctx, person.userId) };
  });
  const owner = t.withIdentity({ subject });
  /* The public query can also run without mutation triggers. Creation still needs them. */
  vi.resetModules();
  vi.doMock('./lib/applicationTriggers', () => {
    throw new Error('The catalogue loaded the mutation triggers');
  });
  try {
    const supply = await owner.query(api.playCatalogue.rulesetSupply, { rulesetId });
    expect(supply?.board?.asset.slug).toBe('arrakis-official');
  } finally {
    vi.doUnmock('./lib/applicationTriggers');
  }
  expect(await owner.action(api.playGames.createGeneratedGame, { rulesetId, minimumPlayers: 2 })).toMatchObject({
    ok: true,
  });
});
