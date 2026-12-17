import { describe, expect, test } from 'vite-plus/test';

import { parseRedirects } from './capture';

describe('visual review capture server', () => {
  test('reads the build redirects with placeholders, first match first', () => {
    const rules = parseRedirects(
      [
        '/published/boards/:id/board.jpg /play-fixtures/boards/arrakis-official.jpg 200',
        '/published/faction-tokens/0001/token.jpg /play-fixtures/product/fremen-token.jpg 200',
        '/published/faction-tokens/:id/token.jpg /play-fixtures/product/house-atreides-token.jpg 200',
        '/old/* /new/ 301',
      ].join('\n')
    );
    const match = (path: string) => rules.find(({ pattern }) => pattern.test(path));
    expect(match('/published/boards/saved-arrakis/board.jpg')?.target).toBe(
      '/play-fixtures/boards/arrakis-official.jpg'
    );
    expect(match('/published/boards/a/b/board.jpg')).toBeUndefined();
    expect(match('/published/faction-tokens/0001/token.jpg')?.target).toBe('/play-fixtures/product/fremen-token.jpg');
    expect(match('/published/faction-tokens/0002/token.jpg')?.target).toBe(
      '/play-fixtures/product/house-atreides-token.jpg'
    );
    expect(match('/old/a/b')?.status).toBe(301);
  });
});
