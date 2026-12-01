import { describe, expect, test } from 'vite-plus/test';

import { applyPieceAction, drawTokenInState } from './commands';
import { freshTableState } from './model';
import type { TablePiece, TableState } from './model';
import { clientMessageSchema } from './protocol';
import type { TokenDraw } from './protocol';
import { discDrawGroups, drawableTokens, TECH_TOKEN_DRAW } from './tokenDraw';

const HIEREG = 'https://example.test/hiereg.jpg';
const SMUGGLER = 'https://example.test/smuggler.jpg';
const FROM_HIEREG: TokenDraw = { type: 'token-disc', back: HIEREG };

/* Disc tokens in the game box, as a bundle delivers them: face up there, each with its own face behind a shared back. */
function discs(id: string, names: string[], back: string, extra: Partial<TablePiece> = {}): TablePiece {
  return {
    id,
    label: names[0]!,
    kind: 'force',
    owner: 'shared',
    inventory: 'shared',
    color: '#d5ba8c',
    accent: '#ead9bb',
    stackKey: `token:${id}`,
    items: names.map((name, index) => ({
      id: `${id}-${index}`,
      faceUp: true,
      artwork: { front: `https://example.test/${name}.jpg`, back, name, type: 'token-disc', size: 2 },
    })),
    position: [-25, 0, -25],
    orientation: 0,
    zoneId: null,
    locked: false,
    ...extra,
  };
}

/* The same pieces as tech tokens. */
function asTech(piece: TablePiece): TablePiece {
  return {
    ...piece,
    items: piece.items.map((item) => ({ ...item, artwork: { ...item.artwork!, type: 'token-tech' } })),
  };
}

function tableWith(...pieces: TablePiece[]): TableState {
  return { ...freshTableState(), pieces: [...freshTableState().pieces, ...pieces] };
}

const drawnOnTable = (state: TableState) =>
  state.pieces.filter((piece) => piece.items[0]?.artwork?.type === 'token-disc' && !piece.inventory);

describe('the backs a random disc token draw is offered for', () => {
  test('each back that different tokens share, counting every token behind it', () => {
    const box = [
      discs('cistern', ['Cistern'], HIEREG),
      discs('shrine', ['Shrine', 'Shrine'], HIEREG),
      discs('ornithopter', ['Ornithopter'], SMUGGLER),
      discs('stash', ['Spice Stash'], SMUGGLER),
    ];
    expect(discDrawGroups(box)).toEqual([
      { back: HIEREG, count: 3 },
      { back: SMUGGLER, count: 2 },
    ]);
  });

  test('copies of one token, a token alone on its back, and tokens out of the box or being carried are no draw', () => {
    const copies = discs('atreides', ['Atreides', 'Atreides', 'Atreides'], 'https://example.test/Atreides.jpg');
    const alone = discs('cistern', ['Cistern'], HIEREG);
    const placed = discs('shrine', ['Shrine'], HIEREG, { inventory: undefined });
    const carried = discs('sietch', ['Sietch'], HIEREG, { locked: true });
    expect(discDrawGroups([copies, alone, placed, carried])).toEqual([]);
  });
});

describe('drawing a discovery token', () => {
  test('takes one of the tokens behind the named back and sets it down face down, under a new id', () => {
    const state = tableWith(
      discs('cistern', ['Cistern'], HIEREG),
      discs('shrine', ['Shrine'], HIEREG),
      discs('ornithopter', ['Ornithopter'], SMUGGLER)
    );
    const next = drawTokenInState(state, FROM_HIEREG, 'Atreides', undefined, () => 1);
    const [drawn] = drawnOnTable(next);
    expect(drawn!.items).toEqual([
      expect.objectContaining({ faceUp: false, artwork: expect.objectContaining({ name: 'Shrine' }) }),
    ]);
    expect(drawn!.inventory).toBeUndefined();
    /* Nothing everyone saw in the game box, the piece, its item or its stack key, may name the face-down token on the table. */
    expect(drawn!.id).not.toBe('shrine');
    expect(drawn!.items[0]!.id).not.toBe('shrine-0');
    expect(drawn!.stackKey).toBe(`token:back:${HIEREG}`);
    expect(next.selectedPieceId).toBe(drawn!.id);
    expect(next.pieces.filter((piece) => piece.inventory).map((piece) => piece.id)).toEqual(['cistern', 'ornithopter']);
  });

  test('its log line says a token was drawn, never which', () => {
    const state = tableWith(discs('cistern', ['Cistern'], HIEREG), discs('shrine', ['Shrine'], HIEREG));
    const next = drawTokenInState(state, FROM_HIEREG, 'Atreides', undefined, () => 0);
    expect(next.events[0]).toMatchObject({
      command: 'token.draw',
      status: 'accepted',
      message: 'Atreides drew a discovery token at random from the game box, face down.',
    });
  });

  test('gives every token the same chance, so one drawn off a stack leaves the rest in the game box', () => {
    const state = tableWith(discs('hiereg', ['Cistern', 'Shrine', 'Sietch'], HIEREG));
    expect(drawableTokens(state.pieces, FROM_HIEREG)).toHaveLength(3);
    const next = drawTokenInState(state, FROM_HIEREG, 'Atreides', undefined, () => 1);
    expect(drawnOnTable(next)[0]!.items.map((item) => item.artwork?.name)).toEqual(['Shrine']);
    expect(next.pieces.find((piece) => piece.id === 'hiereg')!.items.map((item) => item.id)).toEqual([
      'hiereg-0',
      'hiereg-2',
    ]);
  });

  test('lands near the spot it is drawn to', () => {
    const state = tableWith(discs('cistern', ['Cistern'], HIEREG));
    const [drawn] = drawnOnTable(drawTokenInState(state, FROM_HIEREG, 'Atreides', [3, 0, 14], () => 0));
    expect(Math.hypot(drawn!.position[0] - 3, drawn!.position[2] - 14)).toBeLessThan(3);
  });

  test('refuses a back nothing in the game box wears, and never takes a tech token or a token on the table', () => {
    const tech = asTech(discs('customs', ['Customs'], HIEREG));
    const placed = discs('shrine', ['Shrine'], HIEREG, { inventory: undefined, position: [0, 0, 0] });
    expect(() => drawTokenInState(tableWith(tech, placed), FROM_HIEREG)).toThrow(
      'There are no tokens with that back left in the game box.'
    );
  });

  test('is a table command any player can send, and the older tech token spelling still draws tech tokens', () => {
    const state = tableWith(discs('cistern', ['Cistern'], HIEREG));
    const next = applyPieceAction(state, { kind: 'token-draw', from: FROM_HIEREG }, 0, 'Atreides');
    expect(drawnOnTable(next)).toHaveLength(1);
    const tech = asTech(discs('customs', ['Customs'], 'https://example.test/Customs.jpg'));
    const old = applyPieceAction(tableWith(tech), { kind: 'tech-token-draw' }, 0, 'Atreides');
    const general = applyPieceAction(tableWith(tech), { kind: 'token-draw', from: TECH_TOKEN_DRAW }, 0, 'Atreides');
    expect(old.pieces).toEqual(general.pieces);
    expect(old.events[0]!.message).toBe('Atreides drew Customs from the tech tokens.');
  });

  test('both spellings of a draw still parse as commands', () => {
    const command = (action: unknown) =>
      clientMessageSchema.safeParse({ type: 'command', commandId: 'c-1', expectedRevision: 0, action }).success;
    expect(command({ kind: 'tech-token-draw' })).toBe(true);
    expect(command({ kind: 'token-draw', from: { type: 'token-tech' } })).toBe(true);
    expect(command({ kind: 'token-draw', from: FROM_HIEREG })).toBe(true);
    expect(command({ kind: 'token-draw', from: { type: 'token-disc' } })).toBe(false);
  });
});
