import { execFile } from 'node:child_process';
import { appendFileSync, cpSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

import { describe, expect, test } from 'vite-plus/test';

const run = promisify(execFile);

/**
 * The gate runs for real against a copy of today's stylesheets with one change applied, so each case breaks the tree the gate guards rather than a toy tree the lists never name.
 */
async function gate(change: (root: string) => void): Promise<{ code: number; output: string }> {
  const root = mkdtempSync(join(tmpdir(), 'breakpoints-fixture-'));
  try {
    cpSync('src', root, {
      recursive: true,
      filter: (source) => source.endsWith('.css') || statSync(source).isDirectory(),
    });
    change(root);
    try {
      const { stdout } = await run('node', ['scripts/assert-breakpoints.ts'], {
        env: { ...process.env, BREAKPOINTS_ROOT: root },
      });
      return { code: 0, output: stdout };
    } catch (error) {
      /* execFile's code can be a string like ENOENT; anything non-numeric is a failure, not an exit. */
      const failure = error as { code?: number | string; stdout?: string; stderr?: string };
      const code = typeof failure.code === 'number' ? failure.code : 1;
      return { code, output: `${failure.stdout ?? ''}${failure.stderr ?? ''}` };
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const block = (prelude: string) => `\n@media ${prelude} {\n  .fixture {\n    color: red;\n  }\n}\n`;

describe('assert-breakpoints', () => {
  test('a width query in a Layout stylesheet fails, even on the ladder', async () => {
    const result = await gate((root) => {
      writeFileSync(join(root, 'app/ui/layout/Fixture.module.css'), block('(max-width: 48rem)'));
    });
    expect(result.code).toBe(1);
    expect(result.output).toContain('app/ui/layout/Fixture.module.css:2');
    expect(result.output).toContain('outside the window chrome');
  });

  test.each([
    ['(max-width: 900px)', '900px'],
    ['(min-width: 48em)', '48em'],
    ['(width < 860px)', '860px'],
    ['(30rem <= width < 61.25rem)', '61.25rem'],
    ['(max-width: calc(48rem - 1px))', 'calc(48rem - 1px)'],
    ['((min-width: 30rem) and (max-width: 900px))', '900px'],
    ['screen and (max-device-width: 700px)', '700px'],
    ['(width)', 'width'],
  ])('the window chrome fails off the ladder: %s', async (prelude, value) => {
    const result = await gate((root) => {
      appendFileSync(join(root, 'app/shell/AppHeader.module.css'), block(prelude));
    });
    expect(result.code).toBe(1);
    expect(result.output).toContain(`app/shell/AppHeader.module.css`);
    expect(result.output).toContain(`${value} is not on the ladder`);
  });

  test('a boolean width query outside the window chrome fails', async () => {
    const result = await gate((root) => {
      writeFileSync(join(root, 'app/ui/layout/Fixture.module.css'), block('not (width)'));
    });
    expect(result.code).toBe(1);
    expect(result.output).toContain('app/ui/layout/Fixture.module.css:2 @media not (width): a width query outside');
  });

  test('the window chrome passes on the ladder with each step on its wider side, whichever side of the comparison names the width', async () => {
    const result = await gate((root) => {
      appendFileSync(
        join(root, 'app/play/table/dune-play.css'),
        block('(30rem <= width < 62rem)') + block('(width >= 48rem)') + block('(48rem > width)')
      );
    });
    expect(result.code).toBe(0);
  });

  test.each([
    ['(max-width: 48rem)', 'max-width: 48rem'],
    ['(min-width: 48rem)', 'min-width: 48rem'],
    ['(width <= 62rem)', 'width <= 62rem'],
    ['(62rem >= width)', 'width <= 62rem'],
    ['(30rem < width < 62rem)', 'width > 30rem'],
  ])('the window chrome fails a step written any other way: %s', async (prelude, form) => {
    const result = await gate((root) => {
      appendFileSync(join(root, 'app/styles/tokens.css'), block(prelude));
    });
    expect(result.code).toBe(1);
    expect(result.output).toContain(`app/styles/tokens.css`);
    expect(result.output).toContain(`${form} is not written as width <`);
  });

  test('the large-screen ladder passes in its own stylesheet and fails in any other window chrome', async () => {
    const own = await gate((root) => {
      appendFileSync(
        join(root, 'app/play/table/play-ui-scale.css'),
        block('(width >= 150rem) and (height >= 78.125rem)')
      );
    });
    expect(own.code).toBe(0);
    const elsewhere = await gate((root) => {
      appendFileSync(join(root, 'app/play/table/dune-play.css'), block('(width >= 150rem)'));
    });
    expect(elsewhere.code).toBe(1);
    expect(elsewhere.output).toContain('150rem is not on the ladder');
  });

  test('the large-screen stylesheet fails a step of the app ladder', async () => {
    const result = await gate((root) => {
      appendFileSync(join(root, 'app/play/table/play-ui-scale.css'), block('(width >= 62rem)'));
    });
    expect(result.code).toBe(1);
    expect(result.output).toContain('app/play/table/play-ui-scale.css');
    expect(result.output).toContain('62rem is not on the ladder');
  });

  test('a query that is not about width passes anywhere, and a commented-out one is not read', async () => {
    const result = await gate((root) => {
      writeFileSync(
        join(root, 'app/ui/layout/Fixture.module.css'),
        `${block('(prefers-reduced-motion: reduce)')}/* @media (max-width: 900px) { } */\n`
      );
    });
    expect(result.code).toBe(0);
  });

  test('a window chrome entry whose file is gone fails', async () => {
    const result = await gate((root) => {
      rmSync(join(root, 'app/shell/SiteNavigation.module.css'));
    });
    expect(result.code).toBe(1);
    expect(result.output).toContain('app/shell/SiteNavigation.module.css: listed as window chrome');
  });
});
