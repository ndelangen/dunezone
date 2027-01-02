/* Ported from test-station-arrival.py: private wheels and public stations arrive after the opening storm. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { answerStorm } from './battle';
import type { Data } from './fakeTable';
import { createSceneryTable, PLANNER_TAGS } from './scenery';
import type { SceneryTable } from './scenery';
import { staticUrl } from './session';

let t: SceneryTable;

beforeEach(() => {
  t = createSceneryTable();
});

afterEach(() => {
  t.s.uninstall();
});

const find = (tag: string) => t.s.find(tag);
const notes = (data: Data) => (data.GMNotes as string | undefined) ?? '';
const turnCoin = () => t.s.turn(find('dz:setup:coin'), 15);

test('the battle planners wait until the storm stops moving', () => {
  t.s.flush();
  t.g.Player.Red.seated = true;
  t.expectPlanners(false);
  t.showMap();
  t.expectPlanners(false);
  turnCoin();
  answerStorm(t.s);
  t.s.flush(150);
  expect(t.s.state().opening.spinning).toBe(true);
  t.expectPlanners(false);
  t.s.flush();
  t.expectPlanners(true);
});

test('the stations wait for the end of the opening storm across a reload', () => {
  t.s.flush();
  t.expectStations(false);
  t.showMap();
  t.expectStations(false);
  turnCoin();
  const saved = t.s.state().opening;
  expect(saved.steps[saved.index - 1].kind).toBe('storm');
  t.expectStations(false);
  t.reload();
  t.expectStations(false);
  /* A mid-spin save already has the destination. FirstStorm finishes on load. */
  const spinning = t.s.state();
  spinning.opening.spinning = true;
  t.reload(JSON.stringify(spinning));
  t.expectStations(true);
  t.reload();
  t.expectStations(true);
});

test('a reload upgrades the old label and crest before and after the storm', () => {
  t.s.flush();
  let saved = t.s.state();
  saved.later = (saved.later as Data[]).filter((d) => !notes(d).startsWith('dz:bribes:'));
  const label = { Name: '3DText', GMNotes: 'dz:receive:1', Text: { Text: 'Bribes' } };
  const crest = { Name: 'Custom_Model', GMNotes: 'dz:bribes:1', CustomMesh: { MeshURL: '/obj/emblem/atreides.obj' } };
  saved.later.push(structuredClone(label), structuredClone(crest));
  t.reload(JSON.stringify(saved));
  t.expectStations(false);
  const queued = t.s.state().later as Data[];
  const spots = queued.filter((d) => notes(d).startsWith('dz:bribes:') || notes(d).startsWith('dz:receive:'));
  expect(spots.map(notes).sort()).toEqual(['dz:bribes:1', 'dz:bribes:2']);
  for (const data of spots) {
    expect(data.ChildObjects[1].CustomMesh.MeshURL).toBe(staticUrl('/obj/icon/spice.obj'));
  }

  t.showMap();
  turnCoin();
  saved = t.s.state();
  saved.opening.spinning = true;
  t.reload(JSON.stringify(saved));
  t.expectStations(true);
  find('dz:bribes:1').destruct();
  for (const data of [crest, label]) {
    t.g.spawnObjectData({ data: structuredClone(data) });
  }
  const other = find('dz:bribes:2').getGUID();
  t.reload();
  t.expectStations(true);
  expect(find('dz:bribes:2').getGUID()).toBe(other);
  const restored = find('dz:bribes:1').getGUID();
  t.reload();
  expect(find('dz:bribes:1').getGUID()).toBe(restored);
  expect(t.s.objects().filter((o) => o.getGMNotes() === 'dz:bribes:1')).toHaveLength(1);
});

test('a reload reserves the card sheets in deferred alliance stands', () => {
  t.s.flush();
  const saved = t.s.state();
  let stand = (saved.later as Data[]).find((p) => p.GMNotes === 'dz:alliance:1')!;
  /* Older tables have to recover the last ID from the attached card. */
  delete saved.sheetId;
  stand.ChildObjects = [{ Name: 'CardCustom', CardID: 84_700, CustomDeck: { '847': {} } }];
  t.reload(JSON.stringify(saved));
  const recovered = t.s.state();
  expect(recovered.sheetId).toBeGreaterThanOrEqual(847);
  stand = (recovered.later as Data[]).find((p) => p.GMNotes === 'dz:alliance:1')!;
  delete stand.ChildObjects;
  t.reload(JSON.stringify(recovered));
  expect(t.s.state().sheetId).toBeGreaterThanOrEqual(847);
});

test('after reloading during station arrival, players can advance both votes in storm order', () => {
  t.s.flush();
  t.showMap();
  turnCoin();
  const saved = t.s.state();
  /* Two votes share a priority. The storm moves past the second crest. */
  const vote = saved.phases[0];
  saved.phases.splice(0, 1, ...[1, 2].map((i) => ({ ...vote, seat: i, order: i })));
  saved.storm = saved.ring[1] + 1;
  saved.opening.spinning = true;
  t.s.discardCallbacks();
  t.s.start();
  t.g.onLoad(JSON.stringify(saved));
  let mid: Data = {};
  for (let i = 0; i < 120; i += 1) {
    t.s.flush(1);
    mid = t.s.state();
    if ('queue' in mid) {
      break;
    }
  }
  expect(mid).toHaveProperty('queue');
  expect(mid.opening.index).toBeGreaterThan(mid.opening.steps.length);
  t.reload(JSON.stringify(mid));
  t.expectStations(true);
  const restored = t.s.state();
  expect(restored.phases.slice(0, 2).map((p: Data) => p.seat)).toEqual([2, 1]);
  expect(restored.phaseStep).toBe(0);
  for (const slot of [1, 2]) {
    t.s.flip(find('dz:order:1'));
    t.s.flip(find('dz:order:2'));
    t.s.turn(find('dz:phase:' + slot), 15);
  }
  const next = t.s.state();
  expect(next.phases[next.phaseStep].id).toBe('spice-blow');
});

test('an old storm save hides exposed stations and restores the original pieces', () => {
  t.s.flush();
  t.g.Player.Red.seated = true;
  t.showMap();
  turnCoin();
  /* Pair the old storm prompt with a table that already has its stations. */
  let saved = t.s.state();
  const tags = new Set((saved.later as Data[]).map(notes));
  delete saved.later;
  answerStorm(t.s);
  t.s.flush();
  t.expectPlanners(true);
  const original = new Map(
    t.s
      .objects()
      .filter((piece) => {
        const tag = piece.getGMNotes() as string;
        return tags.has(tag) || PLANNER_TAGS.some((prefix) => tag.startsWith(prefix));
      })
      .map((piece) => [piece.getGMNotes() as string, [piece.getGUID(), piece.getPosition().y] as const])
  );
  t.reload(JSON.stringify(saved));
  t.expectStations(false, true);
  saved = t.s.state();
  saved.opening.spinning = true;
  t.reload(JSON.stringify(saved));
  t.expectStations(true);
  for (const [tag, [guid, y]] of original) {
    const piece = find(tag);
    expect(piece.getGUID(), tag).toBe(guid);
    expect(piece.getPosition().y, tag).toBeCloseTo(y, 7);
  }
});
