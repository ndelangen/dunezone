import { describe, expect, test } from 'vite-plus/test';

import { retakeVerdict } from './verdict';

describe('visual review retake verdict', () => {
  test('a difference the retake does not repeat is noise', () => {
    expect(retakeVerdict(false, true)).toBe('unchanged');
    expect(retakeVerdict(false, false)).toBe('unchanged');
  });

  test('a repeated difference is a change unless a side moved between captures', () => {
    expect(retakeVerdict(true, false)).toBe('changed');
    expect(retakeVerdict(true, true)).toBe('unstable');
  });
});
