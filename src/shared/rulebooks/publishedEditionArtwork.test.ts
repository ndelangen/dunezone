import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, test } from 'vite-plus/test';

const publicRoot = resolve(import.meta.dirname, '../../../public');

/*
 * A published Rulebook edition is frozen HTML that can never be rewritten, so every file under public/ it linked to must stay there.
 * Unknown paths fall through to the app's HTML, so a missing file shows as a broken image, not a 404.
 * The built-in Arrakis map left the code in #2718, but editions published before then still draw it: its bytes are pinned, since its name is a revision, not a content hash.
 * The paths are literal on purpose: renaming a constant in the renderer must not move what old editions point at.
 */
const RETIRED_ARTWORK_SHA256: Record<string, string> = {
  '/page/arrakis-f9db44f4c516aa36a9c4950803891adbec8f02d1e06bbfcc895d67647c2f3bda.svg':
    'dfc31d79e670a1aaf1433bdbdaa965a3c1dff4865cfb4189d7d2ccf60a3f6c2b',
};
/* Every edition links these, by these paths (RULEBOOK_ARTWORK_HREF, RULEBOOK_COVER_LOGO_HREF). */
const LINKED_BY_EVERY_EDITION = ['/page/bottom.svg', '/page/dune_logo.svg'];

describe('files that published Rulebook editions link to', () => {
  test.each(Object.entries(RETIRED_ARTWORK_SHA256))('%s keeps its published bytes', (href, sha256) => {
    const file = resolve(publicRoot, `.${href}`);
    expect(existsSync(file), `${href} is linked by published editions and must stay in public/`).toBe(true);
    expect(createHash('sha256').update(readFileSync(file)).digest('hex'), `${href} must keep its published bytes`).toBe(
      sha256
    );
  });

  test.each(LINKED_BY_EVERY_EDITION)('%s is in public/', (href) => {
    expect(existsSync(resolve(publicRoot, `.${href}`)), `${href} is linked by every published edition`).toBe(true);
  });
});
