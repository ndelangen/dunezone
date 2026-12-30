import { z } from 'zod';

import { scenario } from '../../runner/api.ts';
import { draft, selectFactions } from './dune.ts';

export const test_incomplete_draft_keeps_selection = scenario((table) => {
  const players = draft(table, 'KISS');
  table.step('Try to start a six-seat game with five factions');
  selectFactions(table, players, 5);
  table.expect('JSON.decode(onSave()).stage', 'draft');
  table.expect('#JSON.decode(onSave()).picks', 0);
  table.screenshot('incomplete-draft');

  table.step('Save and reload the unfinished draft');
  const choices = table.read(
    'JSON.decode(onSave()).draft',
    z.array(z.object({ id: z.string(), enabled: z.boolean() }))
  );
  table.reload();
  table.settle();
  table.expect('JSON.decode(onSave()).draft', choices);

  table.step('Purple adds the missing faction and starts the game');
  const purple = table.player('Purple');
  purple.flip(table.piece({ notes: 'dz:draft:crest:6' }));
  table.settle();
  purple.click(table.piece({ notes: 'dz:draft:start' }));
  table.settle();
  table.expect('JSON.decode(onSave()).stage', 'swap');
  table.expect('#JSON.decode(onSave()).picks', 6);
  table.screenshot('six-seat-swap');
});
