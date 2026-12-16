import { describe, expect, it } from 'vite-plus/test';

import { hmacSha256Hex, sha256Hex } from './sha256';

describe('sha256Hex', () => {
  it('hashes text as UTF-8 to lowercase hex', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(sha256Hex('Ünïcødé ✓')).toBe('d032b4aea166696b168750fb5635e100c9d8ca0dbf1e233418b7fd0d8738a496');
  });
});

describe('hmacSha256Hex', () => {
  it('signs the message under the key as RFC 4231 does', () => {
    expect(hmacSha256Hex('Jefe', 'what do ya want for nothing?')).toBe(
      '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843'
    );
  });
});
