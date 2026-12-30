import { join } from 'node:path';

import { scenario } from '../../runner/api.ts';

const save = join(import.meta.dirname, 'block.json');

export const test_block_flips = scenario((game) => {
  game.load(save);
  const block = game.piece({ guid: 'abc001' });
  const player = game.localPlayer;
  block.expectName('Ready');
  block.expectFaceDown(false);
  player.flip(block);
  block.expectName('Flips 1', 120);
  block.expectFaceDown(true, 120);
  player.flip(block);
  block.expectName('Flips 2', 120);
  block.expectFaceDown(false, 120);
});

export const test_block_pick_up_and_drop = scenario((game) => {
  game.load(save);
  const block = game.piece({ guid: 'abc001' });
  const player = game.localPlayer;
  block.expectName('Ready');
  player.pickUp(block);
  block.expectName('Held', 120);
  block.expectHeldBy(player);
  game.screenshot('Held');
  player.drop();
  block.expectHeldBy(null, 120);
  block.expectName('Released', 120);
  game.screenshot('Released');
});
