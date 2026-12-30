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
type Identity = { color: string; name: string };

function target(value: Target) {
  return value instanceof Piece ? value.selector : value;
}

export class Player {
  readonly color: string;
  readonly name: string;
  readonly #send: Send;
  constructor(send: Send, { color, name }: Identity) {
    this.#send = send;
    this.color = color;
    this.name = name;
  }

  #act(action: string, ...args: unknown[]) {
    return this.#send('player', this.color, action, ...args);
  }

  pickUp(piece: Piece): boolean {
    return this.#act('pick_up', piece.selector) === true;
  }
  drop(to: Target) {
    this.#act('drop', target(to));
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
    this.#expect('expect_held_by', player?.color ?? null, frames);
  }
  expectPosition(position: Position, frames = 0, tolerance = 0.001) {
    this.#expect('expect_position', position, frames, tolerance);
  }
}

export class Table {
  readonly #send: Send;
  readonly engine: 'sim' | 'tts';
  readonly save: string | undefined;
  #players: readonly Player[] = [];

  constructor(send: Send, engine: 'sim' | 'tts', save?: string) {
    this.#send = send;
    this.engine = engine;
    this.save = save;
  }

  seat(count: number): readonly Player[];
  seat<const T extends readonly [string, ...string[]]>(...colors: T): { readonly [K in keyof T]: Player };
  seat<const T extends Record<string, string>>(names: T): { readonly [K in keyof T]: Player };
  seat(...args: [number] | [Record<string, string>] | [string, ...string[]]) {
    const named = typeof args[0] === 'object';
    const rows = this.#send('seat', named ? [] : args, named ? args[0] : {}) as Identity[];
    this.#players = rows.map((row) => new Player(this.#send, row));
    return named ? Object.fromEntries(this.#players.map((p) => [p.color, p])) : this.#players;
  }

  get players() {
    return this.#players;
  }

  player(nameOrColor: string): Player {
    const player = this.#players.find((p) => p.name === nameOrColor || p.color === nameOrColor);
    if (!player) throw new Error(`No player seated as ${nameOrColor}`);
    return player;
  }

  get localPlayer(): Player {
    return this.#players[0] ?? new Player(this.#send, this.#send('local_player') as Identity);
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
