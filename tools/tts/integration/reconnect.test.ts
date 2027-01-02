import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';

import type { TestSession } from './session';
import { createTestSession } from './session';

let table: TestSession;
const account = '76561198000000001';

beforeEach(() => {
  table = createTestSession();
  table.load();
});

afterEach(() => table.uninstall());

function leave(color: PlayerSeatColor = 'Red', id = account) {
  const { game } = table;
  const player = game.Player[color];
  player.steam_id = id;
  player.seated = true;
  game.onPlayerDisconnect(player);
  player.steam_id = undefined;
  player.seated = false;
  game.onPlayerChangeColor('Grey');
}

function spectator(id = account) {
  return {
    ...(table.game.Player.Red as Player),
    color: 'Grey' as const,
    seated: false,
    steam_id: id,
    steam_name: 'Guest',
    broadcast: vi.fn(() => true),
    changeColor: vi.fn((_color: PlayerColor) => true),
  };
}

function join(...guests: Player[]) {
  table.game.Player.getSpectators = () => guests;
  table.game.onPlayerConnect(guests[0]);
}

test('only the returning account gets its chair, even when two spectators have the same name', () => {
  leave();
  expect(table.save()).not.toContain(account);
  const stranger = spectator('76561198000000002');
  const guest = spectator();
  join(stranger, guest);
  table.game.onPlayerConnect(guest);
  table.flush();
  expect(stranger.changeColor).not.toHaveBeenCalled();
  expect(guest.changeColor).toHaveBeenCalledExactlyOnceWith('Red');
  table.game.onPlayerChangeColor('Grey');
  table.flush();
  expect(guest.changeColor).toHaveBeenCalledTimes(1);
});

test('TTS can list a Grey spectator as seated in the player roster', () => {
  const guest = { ...spectator(), seated: true };
  const players = table.game.Player.getPlayers;
  table.game.Player.getPlayers = () => [...players(), guest];
  leave();
  join(guest);
  table.flush();
  expect(guest.changeColor).toHaveBeenCalledExactlyOnceWith('Red');
});

test('a replacement keeps the chair and only the returning player gets a message', () => {
  leave();
  table.game.Player.Red.seated = true;
  table.game.onPlayerChangeColor('Red');
  const guest = spectator();
  const other = spectator('76561198000000002');
  join(guest, other);
  table.flush();
  expect(guest.changeColor).not.toHaveBeenCalled();
  expect(guest.broadcast).toHaveBeenCalledWith(expect.stringContaining('Red'));
  expect(other.broadcast).not.toHaveBeenCalled();
});

test('faction color changes keep the same chair, even if TTS reports the spectator late', () => {
  leave();
  const guest = spectator();
  guest.changeColor.mockReturnValueOnce(false);
  table.game.Player.getSpectators = () => [];
  table.game.onPlayerConnect(guest);
  table.flush(2);
  const seats = table.session().session.seats;
  seats[seats.indexOf('Red')] = 'Teal';
  table.game.Player.getSpectators = () => [guest];
  table.flush();
  expect(guest.changeColor.mock.calls).toEqual([['Teal'], ['Teal']]);
});

test('a manual choice cancels retries even if the player immediately returns to spectating', () => {
  leave();
  const guest = spectator();
  guest.changeColor.mockReturnValue(false);
  join(guest);
  table.flush(2);
  const blue = table.game.Player.Blue;
  blue.steam_id = account;
  table.game.onPlayerChangeColor('Blue');
  blue.steam_id = undefined;
  table.game.onPlayerChangeColor('Grey');
  table.flush();
  expect(guest.changeColor).toHaveBeenCalledTimes(1);
});

test('a second disconnect cancels a stale return and remembers the latest chair', () => {
  leave();
  const guest = spectator();
  join(guest);
  leave('Blue');
  join(guest);
  table.flush();
  expect(guest.changeColor).toHaveBeenCalledExactlyOnceWith('Blue');
});

test('disconnecting again while waiting for the roster cancels retries but keeps the chair', () => {
  leave();
  const first = spectator();
  table.game.Player.getSpectators = () => [];
  table.game.onPlayerConnect(first);
  table.flush(2);
  table.game.onPlayerDisconnect(first);
  table.game.Player.getSpectators = () => [first];
  table.flush();
  expect(first.changeColor).not.toHaveBeenCalled();

  const second = spectator();
  join(second);
  table.flush();
  expect(second.changeColor).toHaveBeenCalledExactlyOnceWith('Red');
});

test('a player who chose to spectate after returning stays a spectator on the next visit', () => {
  leave();
  const first = spectator();
  join(first);
  table.flush();
  expect(first.changeColor).toHaveBeenCalledExactlyOnceWith('Red');
  table.game.Player.Red.steam_id = account;
  table.game.onPlayerChangeColor('Red');
  table.game.Player.Red.steam_id = undefined;
  table.game.onPlayerChangeColor('Grey');
  table.game.onPlayerDisconnect(first);
  const second = spectator();
  join(second);
  table.flush();
  expect(second.changeColor).not.toHaveBeenCalled();
});

test('two returning players each move once even with a repeated connection event', () => {
  const secondId = '76561198000000002';
  leave();
  leave('Blue', secondId);
  const first = spectator();
  const second = spectator(secondId);
  join(second, first);
  table.game.onPlayerConnect(first);
  table.game.onPlayerConnect(second);
  table.flush();
  expect(first.changeColor).toHaveBeenCalledExactlyOnceWith('Red');
  expect(second.changeColor).toHaveBeenCalledExactlyOnceWith('Blue');
});

test('the mod gives up if the returning player never appears in the roster', () => {
  leave();
  const guest = spectator();
  const roster = vi.fn((): Player[] => []);
  table.game.Player.getSpectators = roster;
  table.game.onPlayerConnect(guest);
  table.flush(60 * 11);
  expect(roster).toHaveBeenCalled();
  roster.mockReturnValue([guest]);
  table.flush(60);
  expect(guest.changeColor).not.toHaveBeenCalled();
});

test('an already seated player or a GM keeps the seat they chose', () => {
  for (const color of ['Blue', 'Black'] as const) {
    leave();
    const guest = spectator();
    table.game.Player.getSpectators = () => [guest];
    table.game.onPlayerConnect({ ...guest, color });
    table.flush();
    expect(guest.changeColor).not.toHaveBeenCalled();
  }
});

test('a new table layout cancels a pending return', () => {
  leave();
  const guest = spectator();
  join(guest);
  table.session().session.seats = ['White', 'Green'];
  table.flush();
  expect(guest.changeColor).not.toHaveBeenCalled();
});

test('spectators, the GM and anonymous players have no automatic seat', () => {
  for (const [color, steam_id] of [
    ['Grey', account],
    ['Black', account],
    ['Red', '0'],
    ['Red', ''],
  ] as const) {
    const guest = spectator(steam_id);
    table.game.onPlayerDisconnect({ ...guest, color });
    join(guest);
    table.flush();
    expect(guest.changeColor).not.toHaveBeenCalled();
  }
});

test('hotseat players sharing an account do not get assigned a chair', () => {
  table.game.Player.White.steam_id = account;
  leave();
  table.game.Player.White.steam_id = undefined;
  const guest = spectator();
  join(guest);
  table.flush();
  expect(guest.changeColor).not.toHaveBeenCalled();
});
