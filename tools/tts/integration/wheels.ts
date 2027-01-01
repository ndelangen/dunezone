import { expect } from 'vite-plus/test';

import type { Data, FakeObject } from './fakeTable';
/*
 * Two battle wheels on a four-seat table, ported from the FIXTURE in test-wheel.py. White plans on
 * an advanced wheel and Red on a kiss wheel. Each has a leader and a card, either already on its
 * plan or waiting behind its shield, and starts on the numbers 6 and 4.
 */
import { playState, tableObject } from './fixtures';
import { createTestSession } from './session';

type Spot = { x: number; y: number; z: number };

export type WheelTable = ReturnType<typeof createWheelTable>;

export function createWheelTable(publicPlans = true) {
  const s = createTestSession(undefined, { host: false });
  const g = s.game;
  let play: Data = {};
  const m = () => s.modules();
  const total = 4;

  /* The script with the seats and the battle state, as WheelTest.script set them up. */
  function run(saved?: string) {
    s.start();
    const seats = s.session().session.seats as string[];
    seats.length = 0;
    seats.push('White', 'Red', 'Blue', 'Green');
    play = saved ? (JSON.parse(saved) as Data) : { dials: {}, wheels: {} };
    s.session().session.state.play = playState(play);
  }

  const seatPoint = (seat: number, x: number, z: number) => m().Tabletop.station(total, seat, x, z) as Spot;
  const spawn = (data: Data) => g.spawnObjectData({ data }) as FakeObject;
  const piece = (tag: string, x: number) => spawn({ GMNotes: tag, Transform: { posX: x, posY: 1, posZ: 0 } });
  const shields: Record<string, FakeObject> = {};

  function physical(owner: string, kind: string, tag: string, seat: number) {
    const p = seatPoint(seat, 0, 0);
    const item = spawn({
      Name: kind === 'card' ? 'CardCustom' : 'Custom_Tile',
      GMNotes: tag,
      Transform: { posX: p.x, posY: 0.8, posZ: p.z, rotZ: kind === 'card' ? 180 : 0 },
    });
    item.zones = [shields[owner]];
    return item;
  }

  function addPiece(owner: string, kind: string, tag: string) {
    const item = physical(owner, kind, tag, owner === 'White' ? 1 : 2);
    play.plans[owner].push({ guid: item.getGUID(), kind });
    return item;
  }

  function seat(owner: string, index: number, mode: string, x: number) {
    const wheel = piece(`dz:wheel:${owner}:${mode}`, x);
    const center = seatPoint(index, 0, 0);
    const zone = piece('dz:private', center.x);
    zone.data.FogColor = owner;
    zone.data.Name = 'FogOfWarTrigger';
    zone.setPosition({ x: center.x, y: 5.75, z: center.z });
    zone.setScale({ x: 16, y: 10.48, z: 11.4 });
    zone.setRotation({ x: 0, y: (360 - (index - 1) * 90) % 360, z: 0 });
    shields[owner] = zone;
    play.plans[owner] = [];
    play.dials[owner] = { mode, faces: [{ name: 'Guard', strength: 0.5, supportedStrength: 1 }], spots: {} };
    const troops = piece(`dz:dial:${owner}:1`, x);
    return [wheel, troops] as const;
  }

  function request(wheel: FakeObject, color: PlayerColor) {
    const r = wheel.getRotation();
    return m().Wheel.tryRotate(tableObject(wheel), 180 - r.z, r.z, playState(play), color, r.y, r.y) as boolean;
  }

  function finish(wheel: FakeObject, color: PlayerColor) {
    const r = wheel.getRotation();
    wheel.setRotation({ x: 0, y: r.y, z: 180 - r.z });
    m().Wheel.rotate(tableObject(wheel), 180 - r.z, r.z, playState(play), color);
  }

  function flipWheel(wheel: FakeObject, color: PlayerColor) {
    if (!request(wheel, color)) {
      return false;
    }
    finish(wheel, color);
    return true;
  }

  function number(item: FakeObject, color: PlayerColor, value: number) {
    expect(m().Wheel.number(tableObject(item), color, value, playState(play))).toBeTruthy();
  }

  run();
  play.plans = {};
  const [w, troops] = seat('White', 1, 'advanced', -2.6);
  const [r, guards] = seat('Red', 2, 'kiss', 2.6);
  m().Wheel.start(playState(play));
  const prepare = (owner: string, kind: string, tag: string, at: number) =>
    publicPlans ? addPiece(owner, kind, tag) : physical(owner, kind, tag, at);
  const wl = prepare('White', 'leader', 'dz:leader:1', 1);
  const wc = prepare('White', 'card', 'White card', 1);
  const rl = prepare('Red', 'leader', 'dz:leader:2', 2);
  const rc = prepare('Red', 'card', 'Red card', 2);
  number(w, 'White', 6);
  number(r, 'Red', 4);

  return {
    s,
    g,
    play: () => play,
    Wheel: () => m().Wheel,
    publicRadius: () => m().Tabletop.publicRadius(total) as number,
    seatPoint,
    spawn,
    shields,
    physical,
    addPiece,
    seat,
    request,
    finish,
    flipWheel,
    number,
    w,
    r,
    troops,
    guards,
    wl,
    wc,
    rl,
    rc,
    /* Saves, runs the script again and starts the wheels from the save. */
    reload() {
      const saved = s.save();
      s.discardCallbacks();
      run(saved);
      m().Wheel.start(playState(play));
    },
  };
}

export const editable = (item: FakeObject) => item.interactable !== false && !item.getLock();
export const frozenPiece = (item: FakeObject) => !item.interactable && Boolean(item.getLock());
/* Lua's string.find with plain text: whether the wheel's panel shows this text. */
export const shows = (piece: FakeObject, text: string) => ((piece.xml as string | undefined) ?? '').includes(text);
