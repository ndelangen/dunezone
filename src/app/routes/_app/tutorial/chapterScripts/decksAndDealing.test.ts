import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { chapterTable } from './chapterTable.test.fixture';
import { decksAndDealing } from './decksAndDealing';
import { tableDeck } from './guideChecks';

let game: ReturnType<typeof chapterTable>;
const deck = (side: 'left' | 'right') => tableDeck(game.snapshot, side)!;

beforeEach(() => {
  game = chapterTable(decksAndDealing);
});
afterEach(() => game.dispose());

test('requires six cards from Treachery, rather than six Spice cards or three Treachery cards', () => {
  const step = game.step('split');
  game.act({ kind: 'split', pieceId: deck('right').id, count: 6 });
  expect(step.done()).toBe(false);
  game.act({ kind: 'split', pieceId: deck('left').id, count: 3 });
  expect(step.done()).toBe(false);
  game.act({ kind: 'split', pieceId: deck('left').id, count: 6 });
  expect(step.done()).toBe(true);
});

test('requesting six when only five remain does not pass a five-card pile as six', () => {
  const source = deck('left').id;
  for (let deal = 0; deal < 10; deal++) {
    game.act({ kind: 'deck-draw', pieceId: source, count: 4 });
  }
  expect(deck('left').items).toHaveLength(5);
  const step = game.step('split');
  game.act({ kind: 'split', pieceId: source, count: 6 });
  expect(game.table.refusal).toBeUndefined();
  expect(step.done()).toBe(false);
});

test('the six-card pile must lie face down', () => {
  const step = game.step('split');
  const source = deck('left');
  game.act({ kind: 'flip', pieceId: source.id });
  game.act({ kind: 'split', pieceId: source.id, count: 6 });
  expect(step.done()).toBe(false);
  const pile = game
    .snapshot()
    .table.pieces.find((piece) => piece.stackKey === source.stackKey && piece.items.length === 6)!;
  game.act({ kind: 'flip', pieceId: pile.id });
  expect(step.done()).toBe(true);
});
