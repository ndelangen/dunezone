import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, test } from 'vite-plus/test';

const publicRoot = resolve(import.meta.dirname, '../../../public');

/*
 * A published Rulebook edition is a frozen HTML snapshot, so every static file it linked to when it was published must stay served.
 * The built-in Arrakis map left the code in #2718, but editions published before then still draw it, so it stays in public/ for good.
 * Only delete one of these once no published edition links to it.
 */
const ARTWORK_PUBLISHED_EDITIONS_LINK_TO = [
  '/page/arrakis-f9db44f4c516aa36a9c4950803891adbec8f02d1e06bbfcc895d67647c2f3bda.svg',
];

describe('artwork that published Rulebook editions link to', () => {
  test.each(ARTWORK_PUBLISHED_EDITIONS_LINK_TO)('%s is still served', (href) => {
    expect(existsSync(resolve(publicRoot, `.${href}`))).toBe(true);
  });
});
