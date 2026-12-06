import { publishingTokenFace } from '@shared/assets/fixtures/publishingTokenFace';
import { describe, expect, test } from 'vite-plus/test';

import { referencedTokenBackFace } from './referencedBackFace';

/*
 * The proof's contract lives only in JSDoc, so the type system cannot catch a proof drawing the
 * front; this pin can. The edit routes shipped exactly that bug once (recorded on the tiles ticket).
 */
describe('the referenced back reader', () => {
  test('a round token contributes its authored back, never its front', () => {
    const backFace = { ...publishingTokenFace, top: 'THE BACK MARK' };
    const face = referencedTokenBackFace({
      name: 'Target',
      about: '',
      front: publishingTokenFace,
      back: { mode: 'custom', face: backFace },
    });
    expect(face?.top).toBe('THE BACK MARK');
  });

  test('a non-authored back reads as nothing', () => {
    const data = { name: 'Target', about: '', front: publishingTokenFace, back: { mode: 'same' } };
    /* A target whose back stopped being authored has nothing to contribute; the routes show the note. */
    expect(referencedTokenBackFace(data)).toBeNull();
    expect(referencedTokenBackFace({ not: 'a token' })).toBeNull();
  });
});
