import { describe, expect, it } from 'vitest';

import { withoutRecordedQueries } from './monitoring';

describe('the replay recording', () => {
  it('cuts query strings and fragments from the addresses its meta and breadcrumb events keep', () => {
    const meta = { type: 4, data: { href: 'https://dune.zone/auth/login?redirect=%2Fplay#x', width: 1, height: 1 } };
    const crumb = {
      type: 5,
      data: { tag: 'breadcrumb', payload: { data: { from: '/play?invite=abc', to: '/play/1' }, message: 'a ? b' } },
    };
    expect(withoutRecordedQueries(meta).data.href).toBe('https://dune.zone/auth/login');
    expect(withoutRecordedQueries(crumb).data.payload).toEqual({
      data: { from: '/play', to: '/play/1' },
      message: 'a ? b',
    });
  });
  it('leaves the page snapshots alone, as their text and links are masked already', () => {
    const snapshot = { type: 2, data: { href: '/play?x=1' } };
    expect(withoutRecordedQueries(snapshot)).toBe(snapshot);
  });
});
