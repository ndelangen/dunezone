/** Scenarios share one clock. Every gesture completes before the next statement runs. */
export type Scenario = (table: Table) => undefined;
export function scenario(play: Scenario): Scenario {
  return play;
}

type Json = string | number | boolean | null | readonly Json[] | { readonly [key: string]: Json };
export type Position = readonly [number, number, number];
type Fields = { name: string; type: string; notes: string; guid: string; tag: string; locked: boolean };
export type Selector = { [K in keyof Fields]: Pick<Fields, K> & Partial<Fields> }[keyof Fields];

export interface Save {
  SaveName?: string;
  Table?: string;
  ObjectStates?: readonly { Name: string; [key: string]: Json }[];
  LuaScript?: string;
  LuaScriptState?: string;
  [key: string]: Json | undefined;
}

interface Options {
  frames?: number;
  tolerance?: number;
  label?: string;
}
type Send = (operation: string, ...args: unknown[]) => unknown;
type Target = Piece | Position;
type Identity = { id: string; name: string };
export interface Participant extends Readonly<Identity> {
  join(game: Table, color?: string): Player;
}
type Seat = Identity & { color: string };

function target(value: Target) {
  return value instanceof Piece ? value.selector : value;
}

export class Player {
  readonly id: string;
  readonly name: string;
  readonly #send: Send;
  #status: 'connected' | 'disconnected' | 'left' = 'connected';
  constructor(send: Send, { id, name }: Identity) {
    this.#send = send;
    this.id = id;
    this.name = name;
  }

  // The mod can change this player's seat from inside a callback.
  get color() {
    this.#requireConnection();
    return this.#send('color', this.id) as string;
  }
  get status() {
    return this.#status;
  }
  get connected() {
    return this.#status === 'connected';
  }
  get seated() {
    return this.connected && this.color !== 'Grey';
  }
  #requireConnection() {
    if (!this.connected) throw new Error(`${this.name} is no longer connected to this game`);
  }
  takeSeat(color: string) {
    this.#requireConnection();
    this.#send('change_color', this.id, color);
  }
  standUp() {
    this.takeSeat('Grey');
  }
  /** Keep these controls for reconnect(). Use leave() to end this session. */
  disconnect() {
    this.#requireConnection();
    this.#send('disconnect', this.id);
    this.#status = 'disconnected';
  }
  reconnect(color = 'Grey') {
    if (this.#status !== 'disconnected') throw new Error('Only a disconnected player can reconnect');
    this.#send('join', this.id, this.name, color);
    this.#status = 'connected';
  }
  leave() {
    this.disconnect();
    this.#status = 'left';
  }

  #act(action: string, ...args: unknown[]) {
    this.#requireConnection();
    return this.#send('player', this.id, action, ...args);
  }

  pickUp(piece: Piece): boolean {
    return this.#act('pick_up', piece.selector) === true;
  }
  drop(to?: Target) {
    this.#act('drop', to && target(to));
  }
  drag(piece: Piece, to: Target) {
    this.#act('drag', piece.selector, target(to));
  }
  flip(piece: Piece) {
    this.#act('flip', piece.selector);
  }
  rotate(piece: Piece, degrees: number) {
    this.#act('rotate', piece.selector, degrees);
  }
  number(piece: Piece, value: number) {
    this.#act('number', piece.selector, value);
  }
  click(piece: Piece, label?: string) {
    this.#act('click', piece.selector, label);
  }
  clickUi(id: string) {
    this.#act('click_ui', id);
  }

  handSize(): number {
    return this.#act('hand_size') as number;
  }
  expectHand(count: number, frames = 0) {
    this.#act('expect_hand', count, frames);
  }
  hand(): Piece[] {
    const ids = this.#act('hand') as string[];
    return ids.map((guid) => new Piece(this.#send, { guid }));
  }
}

/** A locator. The runner resolves it against the current table on each use. */
export class Piece {
  readonly selector: Selector;
  readonly #send: Send;
  constructor(send: Send, selector: Selector) {
    this.#send = send;
    this.selector = selector;
  }

  get guid(): string {
    return this.#send('piece', this.selector, 'guid') as string;
  }
  #expect(action: string, ...args: unknown[]) {
    this.#send('piece', this.selector, action, ...args);
  }
  expectCount(count: number, frames = 0) {
    this.#expect('expect_count', count, frames);
  }
  expectPresent(frames = 0) {
    this.expectCount(1, frames);
  }
  expectAbsent(frames = 0) {
    this.expectCount(0, frames);
  }
  expectName(text: string, frames = 0) {
    this.#expect('expect_name', text, frames);
  }
  expectDescription(text: string, frames = 0) {
    this.#expect('expect_description', text, frames);
  }
  expectQuantity(count: number, frames = 0) {
    this.#expect('expect_quantity', count, frames);
  }
  expectFaceDown(value: boolean, frames = 0) {
    this.#expect('expect_face_down', value, frames);
  }
  expectHeldBy(player: Player | null, frames = 0) {
    this.#expect('expect_held_by', player?.id ?? null, frames);
  }
  expectPosition(position: Position, frames = 0, tolerance = 0.001) {
    this.#expect('expect_position', position, frames, tolerance);
  }
}

export class Table {
  readonly #send: Send;
  readonly engine: 'sim' | 'tts';
  readonly save: string | undefined;
  readonly #sessions = new Map<string, Player>();
  #nextId = 1;

  constructor(send: Send, engine: 'sim' | 'tts', save?: string) {
    this.#send = send;
    this.engine = engine;
    this.save = save;
  }

  #bind(identity: Identity) {
    const player = new Player(this.#send, identity);
    this.#sessions.set(identity.id, player);
    return player;
  }

  readonly createPlayer = (options: { name?: string } = {}): Participant => {
    const number = this.#nextId++;
    const id = `client-${number}`;
    const name = options.name ?? `Player ${number}`;
    return {
      id,
      name,
      join: (game, color = 'Grey') => {
        if (game !== this) throw new Error('Create players in the same scenario as their game');
        const previous = this.#sessions.get(id);
        if (previous?.status === 'disconnected') {
          previous.reconnect(color);
          return previous;
        }
        this.#send('join', id, name, color);
        return this.#bind({ id, name });
      },
    };
  };

  readonly createGame = ({ host, color = 'White' }: { host: Participant; color?: string }) => {
    if (this.#sessions.size) throw new Error('Each scenario runs one game');
    host.join(this, color);
    return this;
  };

  get host(): Player {
    const host = this.#sessions.values().next().value;
    if (!host) throw new Error('Create a game or seat players first');
    return host;
  }

  seat(count: number): readonly Player[];
  seat<const T extends readonly [string, ...string[]]>(...colors: T): { readonly [K in keyof T]: Player };
  seat<const T extends Record<string, string>>(names: T): { readonly [K in keyof T]: Player };
  seat(
    ...args: [number] | [Record<string, string>] | [string, ...string[]]
  ): readonly Player[] | Record<string, Player> {
    const named = typeof args[0] === 'object';
    const rows = this.#send('seat', named ? [] : args, named ? args[0] : {}) as Seat[];
    if (named) return Object.fromEntries(rows.map((row) => [row.color, this.#bind(row)]));
    return rows.map((row) => this.#bind(row));
  }

  #session(row: Seat) {
    const player = this.#sessions.get(row.id);
    if (!player) throw new Error(`Player ${row.id} came from a different game. Join this game before saving.`);
    return player;
  }
  get players(): readonly Player[] {
    return (this.#send('players') as Seat[]).map((row) => this.#session(row));
  }

  player(nameOrColor: string): Player {
    const connected = this.#send('players') as Seat[];
    const matches = connected.filter((p) => p.color === nameOrColor);
    if (matches.length > 1) throw new Error('Select a spectator by name');
    const row = matches[0] ?? connected.find((p) => p.name === nameOrColor);
    if (!row) throw new Error(`No player seated as ${nameOrColor}`);
    return this.#session(row);
  }

  get localPlayer(): Player {
    return this.#sessions.size ? this.host : new Player(this.#send, this.#send('local_player') as Seat);
  }

  piece(selector: Selector) {
    return new Piece(this.#send, selector);
  }
  load(source?: string | Save, options?: { responses?: Record<string, unknown> }) {
    this.#send('load', source, options?.responses);
  }
  reload() {
    this.#send('reload');
  }
  uiIds(): string[] {
    return this.#send('ui_ids') as string[];
  }
  settle() {
    this.#send('settle');
  }
  step(label: string) {
    this.#send('step', label);
  }
  advance(frames: number) {
    this.#send('advance', frames);
  }
  screenshot(label: string) {
    this.#send('screenshot', label);
  }
  run(lua: string): unknown {
    return this.#send('run', lua);
  }
  read<T>(expression: string, schema: { parse(value: unknown): T }): T {
    return schema.parse(this.#send('eval', expression));
  }
  expect(expression: string, expected: Json, options: Options = {}) {
    this.#send('expect', expression, expected, options);
  }
  checkpoint(label: string, expression: string, tolerance = 0): unknown {
    return this.#send('checkpoint', label, expression, tolerance);
  }
}
