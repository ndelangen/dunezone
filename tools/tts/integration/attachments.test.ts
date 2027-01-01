/* Ported from test-attachments.py: saves made while attached models are still loading. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { answerStorm } from './battle';
import type { Data, FakeObject } from './fakeTable';
import { createTestSession, responses, staticUrl } from './session';
import type { TestSession } from './session';

const DECAL = 'dz:decal:1:1';
const RIM = DECAL + ':stroke';
const RELIEF = '/obj/icon/storm_disc.obj';

let s: TestSession;
let delay: Set<string>;

beforeEach(() => {
  const fixtures = responses();
  fixtures['boards/plain'].details[0].decals = [
    { model: '/obj/icon/balance.obj', center: [0, 0], rotation: 30, size: 1, outline: true },
  ];
  /* Each response is read once, so a reload that fetched the board again would fail. */
  s = createTestSession(fixtures, {
    fetch: (key: string) => {
      if (!(key in fixtures)) {
        throw new Error(`No fixture answers ${key}`);
      }
      const value = fixtures[key];
      delete fixtures[key];
      return value;
    },
  });
  delay = new Set([DECAL, RELIEF]);
  /* Both downloads stay pending until a reload, which discards their native callbacks. */
  const spawn = s.game.spawnObjectData;
  s.game.spawnObjectData = (params: Data) =>
    delay.has(params.data.GMNotes) && params.callback_function ? spawn({ data: params.data }) : spawn(params);
});

afterEach(() => {
  s.uninstall();
});

const find = (tag: string) => s.find(tag);
const attachments = (piece: FakeObject) =>
  (Object.values(piece.getAttachments()) as Data[]).map((part) => part.gm_notes);
const lines = (piece: FakeObject) => Object.keys(piece.getVectorLines() ?? {});

function load(saved: string) {
  s.discardCallbacks();
  s.load(saved);
}

function finishSetup() {
  const picks = ['a', 'b'].map((prefix, i) => ({ id: prefix.repeat(32), seat: i + 1, ready: true }));
  load(JSON.stringify({ stage: 'swap', count: 2, rule: 'kiss', picks }));
  s.flip(find('dz:swap:start'));
  s.game.Player.Red.seated = true;
  const tile = find('dz:setup:coin');
  const opening = s.state().opening;
  const forces = (opening.steps as Data[]).findIndex((step) => step.kind === 'forces') + 1;
  for (let index = opening.index; index < opening.steps.length; index += 1) {
    if (index < forces) {
      expect(find(DECAL).getPosition().y).toBeLessThan(0);
      expect(find(DECAL).interactable).toBeFalsy();
      expect(Object.values(find('dz:terrain:1').hidden ?? {})).toContain('Grey');
    }
    s.turn(tile, 15);
    expect(s.state().opening.index).toBe(index + 1);
  }
  answerStorm(s);
  s.flush();
}

test('the cleanup matches the pending relief in old and new saves', () => {
  s.start();
  for (const [url, remove] of [
    [staticUrl(RELIEF), true],
    ['https://dune.zone' + RELIEF, true],
    ['https://dune.zone' + RELIEF + '?v=previous', true],
    [staticUrl('/obj/icon/balance.obj'), false],
    ['https://example.org' + RELIEF, false],
  ] as const) {
    const data = {
      Name: 'Custom_Model',
      GMNotes: RELIEF,
      Locked: true,
      CustomMesh: { MeshURL: url },
      Transform: { posY: -2 },
    };
    const model = s.game.spawnObjectData({ data }) as FakeObject;
    s.modules().Pieces.clearUnattached();
    expect(model.isDestroyed(), url).toBe(remove);
  }
});

test('a reload while attaching', () => {
  finishSetup();
  const loose = new Set(s.objects().map((o) => o.getGMNotes()));
  expect(loose.has(DECAL) && loose.has(RELIEF)).toBe(true);
  expect(loose.has(RIM)).toBe(false);
  const hill = find('dz:terrain:1');
  expect(lines(hill)).toHaveLength(1);
  expect(attachments(hill)).toEqual([RIM]);
  expect(attachments(find('dz:phase:2'))).toEqual([]);
  const play = s.state();
  expect(play).toHaveProperty('map');
  /* A player can have the same model on the table. Recovery must leave it alone. */
  const visible = structuredClone(find(RELIEF).getData()) as Data;
  visible.Transform.posY = 2;
  const copyId = (s.game.spawnObjectData({ data: visible }) as FakeObject).getGUID();
  delay = new Set();
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    load(s.save());
    const terrain = find('dz:terrain:1');
    expect(lines(terrain)).toHaveLength(1);
    expect(attachments(terrain)).toEqual(expect.arrayContaining([DECAL, RIM]));
    expect(attachments(terrain)).toHaveLength(2);
    expect(attachments(find('dz:phase:2'))).toEqual([RELIEF]);
    for (let i = 1; i <= play.phases.length; i += 1) {
      const coin = find(`dz:phase:${i}`);
      expect(attachments(coin), String(i)).toHaveLength(1);
      if (i !== 1 + play.phaseStep) {
        expect(coin.getLock(), String(i)).toBe(true);
      }
    }
    const models = s
      .objects()
      .filter((o) => ['dz:decal:', '/obj/'].some((prefix) => (o.getGMNotes() as string).startsWith(prefix)))
      .map((o) => o.getGUID());
    expect(models).toEqual([copyId]);
  }
});
