import { expect, test } from 'vite-plus/test';

import { FEEDBACK_MAX_LENGTH } from '../src/shared/play/feedback';
import { api } from './_generated/api';
import { applicationTest } from './application.test.fixture';

const firstPage = { paginationOpts: { numItems: 25, cursor: null } };

async function people() {
  const t = applicationTest();
  const ids = await t.run(async (ctx) => {
    const now = new Date().toISOString();
    const player = await ctx.db.insert('users', { account_state: 'active', name: 'Player', isAdmin: false });
    await ctx.db.insert('profiles', {
      user_id: player,
      account_state: 'active',
      slug: 'player',
      username: 'Player',
      created_at: now,
      updated_at: now,
    });
    return { player, admin: await ctx.db.insert('users', { account_state: 'active', name: 'Admin', isAdmin: true }) };
  });
  return { t, player: t.withIdentity({ subject: ids.player }), admin: t.withIdentity({ subject: ids.admin }) };
}

test('an admin reads what a player sent, with their name, and deletes it once dealt with', async () => {
  const { player, admin } = await people();
  await player.mutation(api.playFeedback.send, { kind: 'idea', text: '  A second board.  ' });
  const { page } = await admin.query(api.playFeedback.list, firstPage);
  expect(page).toMatchObject([
    { kind: 'idea', text: 'A second board.', sentBy: { slug: 'player', username: 'Player' } },
  ]);
  await admin.mutation(api.playFeedback.remove, { feedbackId: page[0]!.id });
  await expect(admin.query(api.playFeedback.list, firstPage)).resolves.toMatchObject({ page: [] });
});

test('only an admin reads or deletes feedback, and only an account sends it', async () => {
  const { t, player, admin } = await people();
  await expect(t.mutation(api.playFeedback.send, { kind: 'idea', text: 'Hello.' })).rejects.toThrow();
  await player.mutation(api.playFeedback.send, { kind: 'praise', text: 'The storm.' });
  await expect(player.query(api.playFeedback.list, firstPage)).rejects.toThrow();
  const { page } = await admin.query(api.playFeedback.list, firstPage);
  await expect(player.mutation(api.playFeedback.remove, { feedbackId: page[0]!.id })).rejects.toThrow();
});

test('empty and overlong feedback is refused, and so is more than twenty a day', async () => {
  const { player } = await people();
  const send = (text: string) => player.mutation(api.playFeedback.send, { kind: 'friction', text });
  await expect(send('   ')).rejects.toThrow('Write your feedback first.');
  await expect(send('a'.repeat(FEEDBACK_MAX_LENGTH + 1))).rejects.toThrow('characters');
  for (let sent = 0; sent < 20; sent++) {
    await send(`Thought ${sent}`);
  }
  await expect(send('One more')).rejects.toThrow('enough feedback for one day');
});
