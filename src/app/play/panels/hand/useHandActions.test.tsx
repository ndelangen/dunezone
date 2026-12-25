/** @vitest-environment jsdom */

import type { TablePiece } from '@shared/play/model';
import { renderHook } from '@testing-library/react';
import { stubMatchMedia } from '@ui/jsdom.test.fixture';
import { expect, test, vi } from 'vite-plus/test';

import type { TableProjection, TableSession } from '../../../db/tabletop/TableSession';
import { useHandActions } from './useHandActions';

stubMatchMedia();

test('two pieces sent to the side-table before the room answers either land apart', () => {
  const held = (id: string) => ({ id, kind: 'card', items: [{ id, faceUp: true }] }) as unknown as TablePiece;
  const hand = [held('one'), held('two')];
  const command = vi.fn<(action: { at: unknown }) => string>(() => 'sent');
  const client = { command, awaiting: () => true, subscribe: () => () => {} } as unknown as TableSession;
  const table = { canHandleTable: true, snapshot: { table: { pieces: [] } } } as unknown as TableProjection;
  const { result, unmount } = renderHook(() => useHandActions({ client, table, hand }));

  result.current.toSideTable(hand[0]!);
  result.current.toSideTable(hand[1]!);
  /* Leaving the hand sends whatever still animates out. */
  unmount();

  const [first, second] = command.mock.calls.map(([action]) => action.at);
  expect(first).toBeDefined();
  expect(second).toBeDefined();
  expect(second).not.toEqual(first);
});
