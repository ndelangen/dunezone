import { afterEach, expect, test, vi } from 'vite-plus/test';

import { createBidPowers } from './bidPowers';

afterEach(() => vi.unstubAllGlobals());

const seats = () => ['White', 'Red'] as const;

function kit(seat: number, name: string, slug?: string, treacheryTracker?: boolean) {
  return { seat, variant: { name, slug }, definition: { data: { rules: { treacheryTracker } } } };
}

test('faction names can grant a peek but never choose who collects payment', () => {
  const { prepare } = createBidPowers({ seats, notify: vi.fn() });
  const kits = [kit(1, 'House Atreides'), kit(2, 'Corrino', 'emperor-2-dreamrules')];
  expect(prepare(kits, {}).powers).toStrictEqual({ peek: [1], bonus: {} });
});

test('the tracker setting overrides the faction and a peek silences only that lot', () => {
  vi.stubGlobal('Player', { White: { seated: true }, Red: { seated: true } });
  const notify = vi.fn();
  const { prepare, hint } = createBidPowers({ seats, notify });
  const kits = [kit(1, 'Atreides', 'atreides', false), kit(2, 'Other', undefined, true)];
  const auction = prepare(kits, { current: 'first', peeks: { step: 0, events: [], cards: { first: [2] } } });
  const play = { auction, phaseStep: 0 };
  hint(play, { lot: 'first', turn: 1 });
  expect(notify).not.toHaveBeenCalled();

  auction.current = 'second';
  hint(play, { lot: 'second', turn: 1 });
  hint(play, { lot: 'second', turn: 1 });
  expect(notify).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('Peek'), 'Red');
});
