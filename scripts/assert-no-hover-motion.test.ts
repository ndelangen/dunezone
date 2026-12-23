import { execFile } from 'node:child_process';
import { appendFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

import { describe, expect, test } from 'vite-plus/test';

const run = promisify(execFile);

const BASELINE = 'scripts/hover-motion-baseline.json';
const BAR = 'src/app/play/compass/ChatBar.module.css';

/**
 * The gate runs for real against a copy of today's stylesheets with one change applied, so each case breaks the tree the gate guards rather than a toy tree.
 */
async function gate(change: (root: string) => void): Promise<{ code: number; output: string }> {
  const root = mkdtempSync(join(tmpdir(), 'hover-motion-fixture-'));
  try {
    cpSync('src', join(root, 'src'), {
      recursive: true,
      filter: (source) =>
        source.endsWith('.css') || source.endsWith('compass/ChatBar.tsx') || statSync(source).isDirectory(),
    });
    mkdirSync(join(root, 'scripts'));
    cpSync(BASELINE, join(root, BASELINE));
    change(root);
    try {
      const { stdout } = await run('node', ['scripts/assert-no-hover-motion.ts'], {
        env: { ...process.env, HOVER_MOTION_ROOT: root },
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

const listed = (root: string) => JSON.parse(readFileSync(join(root, BASELINE), 'utf8')) as string[];
const list = (root: string, entries: readonly string[]) =>
  writeFileSync(join(root, BASELINE), JSON.stringify(entries, null, 2));

describe('assert-no-hover-motion', () => {
  test("today's tree passes", async () => {
    expect((await gate(() => {})).code).toBe(0);
  });

  test('a button on the table that lifts under the pointer fails', async () => {
    const { code, output } = await gate((root) =>
      appendFileSync(join(root, BAR), '\n.fixture:hover {\n  transform: translateY(-3px) scale(1.08);\n}\n')
    );
    expect(code).toBe(1);
    expect(output).toContain('.fixture:hover { transform: translateY(-3px) scale(1.08) }');
  });

  test('movement on the table cannot be excused by listing it', async () => {
    const file = 'src/app/play/panels/hand/HandPanel.module.css';
    const { code } = await gate((root) => {
      appendFileSync(join(root, file), '\n.fixture:hover {\n  scale: 1.1;\n}\n');
      list(root, [...listed(root).slice(1), `${file} :: .fixture:hover :: scale: 1.1`]);
    });
    expect(code).toBe(1);
  });

  test('new movement elsewhere on the site fails', async () => {
    const { code, output } = await gate((root) =>
      appendFileSync(join(root, 'src/app/ui/content/Kbd.module.css'), '\n.fixture:hover {\n  scale: 1.1;\n}\n')
    );
    expect(code).toBe(1);
    expect(output).toContain('.fixture:hover { scale: 1.1 }');
  });

  test('the list cannot grow: new movement listed beside the old fails on the ceiling', async () => {
    const file = 'src/app/ui/content/Kbd.module.css';
    const { code, output } = await gate((root) => {
      appendFileSync(join(root, file), '\n.fixture:hover {\n  scale: 1.1;\n}\n');
      list(root, [...listed(root), `${file} :: .fixture:hover :: scale: 1.1`]);
    });
    expect(code).toBe(1);
    expect(output).toContain('may list at most');
  });

  test('a listed rule that moves further is new movement', async () => {
    const file = 'src/app/ui/block/OpenableTile.module.css';
    const { code, output } = await gate((root) => {
      const path = join(root, file);
      writeFileSync(
        path,
        readFileSync(path, 'utf8').replace('transform: translateY(-2px);', 'transform: translateY(-40px);')
      );
    });
    expect(code).toBe(1);
    expect(output).toContain('translateY(-40px)');
  });

  test('a second moving rule under a listed selector is not excused by the first', async () => {
    const file = 'src/app/ui/block/OpenableTile.module.css';
    const { code } = await gate((root) =>
      appendFileSync(
        join(root, file),
        '\n@media (min-width: 1px) {\n  .tile:hover .art {\n    transform: translateY(-2px);\n  }\n}\n'
      )
    );
    expect(code).toBe(1);
  });

  test('a listed rule that stopped moving must leave the list', async () => {
    const file = 'src/app/ui/block/OpenableTile.module.css';
    const { code, output } = await gate((root) => {
      const path = join(root, file);
      writeFileSync(path, readFileSync(path, 'utf8').replace('transform: translateY(-2px);', 'opacity: 0.9;'));
    });
    expect(code).toBe(1);
    expect(output).toContain('Delete them from scripts/hover-motion-baseline.json');
  });

  test("the bar's stylesheet may not give a button a hover of its own, even one that moves nothing", async () => {
    const { code, output } = await gate((root) =>
      appendFileSync(join(root, BAR), '\n.launcher:hover {\n  border-color: red;\n}\n')
    );
    expect(code).toBe(1);
    expect(output).toContain('BarButton alone decides');
  });

  test('the bar may not draw a button of its own', async () => {
    const { code, output } = await gate((root) =>
      appendFileSync(
        join(root, 'src/app/play/compass/ChatBar.tsx'),
        '\nexport const Stray = () => <button type="button" />;\n'
      )
    );
    expect(code).toBe(1);
    expect(output).toContain('Every button on the bar is a BarButton');
  });

  test("the table must keep the kit's lift switched off", async () => {
    const file = 'src/app/play/table/dune-play.css';
    const { code, output } = await gate((root) => {
      const path = join(root, file);
      writeFileSync(path, readFileSync(path, 'utf8').replace('--surface-hover-lift: 0;', ''));
    });
    expect(code).toBe(1);
    expect(output).toContain('--surface-hover-lift');
  });
});
