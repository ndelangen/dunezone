import { execFile } from 'node:child_process';
import { appendFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

import { describe, expect, test } from 'vite-plus/test';

const run = promisify(execFile);

const ASSETS = 'scripts/hover-game-assets.json';
const BAR = 'src/app/play/compass/ChatBar.module.css';

/**
 * The gate runs for real against a copy of today's stylesheets with one change applied, so each case breaks the tree the gate guards rather than a toy tree.
 */
async function gate(change: (root: string) => void): Promise<{ code: number; output: string }> {
  const root = mkdtempSync(join(tmpdir(), 'hover-motion-fixture-'));
  try {
    cpSync('src', join(root, 'src'), {
      recursive: true,
      filter: (source) => source.endsWith('.css') || source.endsWith('.tsx') || statSync(source).isDirectory(),
    });
    mkdirSync(join(root, 'scripts'));
    cpSync(ASSETS, join(root, ASSETS));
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

type Entry = { rule: string; asset: string };
const listed = (root: string) => JSON.parse(readFileSync(join(root, ASSETS), 'utf8')) as Entry[];
const list = (root: string, entries: readonly Entry[]) =>
  writeFileSync(join(root, ASSETS), JSON.stringify(entries, null, 2));
const edit = (root: string, file: string, from: string, to: string) => {
  const path = join(root, file);
  const before = readFileSync(path, 'utf8');
  expect(before).toContain(from);
  writeFileSync(path, before.replace(from, to));
};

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

  test('new movement elsewhere on the site fails', async () => {
    const { code, output } = await gate((root) =>
      appendFileSync(join(root, 'src/app/ui/content/Kbd.module.css'), '\n.fixture:hover {\n  scale: 1.1;\n}\n')
    );
    expect(code).toBe(1);
    expect(output).toContain('.fixture:hover { scale: 1.1 }');
  });

  test('a rule listed without the game asset it lifts fails', async () => {
    const file = 'src/app/ui/content/Kbd.module.css';
    const { code, output } = await gate((root) => {
      appendFileSync(join(root, file), '\n.fixture:hover {\n  scale: 1.1;\n}\n');
      list(root, [...listed(root), { rule: `${file} :: .fixture:hover :: scale: 1.1`, asset: ' ' }]);
    });
    expect(code).toBe(1);
    expect(output).toContain('names the game asset it lifts');
  });

  test('a game asset named in the list may lift', async () => {
    const file = 'src/app/ui/content/Kbd.module.css';
    const { code } = await gate((root) => {
      appendFileSync(join(root, file), '\n.fixture:hover {\n  scale: 1.1;\n}\n');
      list(root, [...listed(root), { rule: `${file} :: .fixture:hover :: scale: 1.1`, asset: 'a fixture token' }]);
    });
    expect(code).toBe(0);
  });

  test('a listed rule that moves further is new movement', async () => {
    const { code, output } = await gate((root) =>
      edit(
        root,
        'src/app/ui/block/OpenableTile.module.css',
        'transform: translateY(-2px);',
        'transform: translateY(-40px);'
      )
    );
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
    const { code, output } = await gate((root) =>
      edit(root, 'src/app/ui/block/OpenableTile.module.css', 'transform: translateY(-2px);', 'opacity: 0.9;')
    );
    expect(code).toBe(1);
    expect(output).toContain('Delete them from scripts/hover-game-assets.json');
  });

  test("the bar's stylesheet may not give a button a hover of its own, even one that moves nothing", async () => {
    const { code, output } = await gate((root) =>
      appendFileSync(join(root, BAR), '\n.launcher:hover {\n  border-color: red;\n}\n')
    );
    expect(code).toBe(1);
    expect(output).toContain('the shared button alone decides');
    expect(output).toContain('.launcher:hover');
  });

  test.each([
    ['src/app/play/bidding/Bidder.module.css', '.turnButton:hover {\n  background: red;\n}'],
    ['src/app/play/movement/MovementTurns.module.css', '.token[data-open] {\n  box-shadow: none;\n}'],
    ['src/app/play/drafting/Drafting.module.css', '.openSeat:active {\n  opacity: 0.5;\n}'],
    [
      'src/app/widgets/treachery-tracker/DeckFooter.module.css',
      '.discardButton[aria-pressed="true"] {\n  color: red;\n}',
    ],
  ])('a place that draws a shared button may not give it a state of its own: %s', async (file, rule) => {
    const { code, output } = await gate((root) => appendFileSync(join(root, file), `\n${rule}\n`));
    expect(code).toBe(1);
    expect(output).toContain('the shared button alone decides');
  });

  test.each([['<Box component="button" />'], ['<span role="button" tabIndex={0} />']])(
    'a button spelled another way is still a button of its own: %s',
    async (jsx) => {
      const { code, output } = await gate((root) =>
        appendFileSync(join(root, 'src/app/play/compass/ChatBar.tsx'), `\nexport const Stray = () => ${jsx};\n`)
      );
      expect(code).toBe(1);
      expect(output).toContain('src/app/play/compass/ChatBar.tsx: draws 1, may draw 0');
    }
  );

  test('a button that is only written about in a comment is not counted', async () => {
    const { code } = await gate((root) =>
      appendFileSync(join(root, 'src/app/play/compass/ChatBar.tsx'), '\n/* never a <button here */\n')
    );
    expect(code).toBe(0);
  });

  test('Play may not draw a button of its own in a file that has none listed', async () => {
    const { code, output } = await gate((root) =>
      appendFileSync(
        join(root, 'src/app/play/compass/ChatBar.tsx'),
        '\nexport const Stray = () => <button type="button" />;\n'
      )
    );
    expect(code).toBe(1);
    expect(output).toContain('src/app/play/compass/ChatBar.tsx: draws 1, may draw 0');
  });

  test("a file listed for one button of its own may not draw a second, Mantine's unstyled one included", async () => {
    const { code, output } = await gate((root) =>
      appendFileSync(
        join(root, 'src/app/play/panels/hand/HandPanel.tsx'),
        '\nexport const Stray = () => <UnstyledButton />;\n'
      )
    );
    expect(code).toBe(1);
    expect(output).toContain('src/app/play/panels/hand/HandPanel.tsx: draws 2, may draw 1');
  });

  test('a listed file that no longer draws its button must leave the list', async () => {
    const { code, output } = await gate((root) =>
      edit(root, 'src/app/play/panels/shortcuts/KeyMap.tsx', '<button', '<div')
    );
    expect(code).toBe(1);
    expect(output).toContain('src/app/play/panels/shortcuts/KeyMap.tsx: listed for 1, draws 0');
  });
});
