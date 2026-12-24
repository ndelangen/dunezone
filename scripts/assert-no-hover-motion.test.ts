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
async function gate(change: (tree: Tree) => void): Promise<{ code: number; output: string }> {
  const root = mkdtempSync(join(tmpdir(), 'hover-motion-fixture-'));
  try {
    cpSync('src', join(root, 'src'), {
      recursive: true,
      filter: (source) => source.endsWith('.css') || source.endsWith('.tsx') || statSync(source).isDirectory(),
    });
    mkdirSync(join(root, 'scripts'));
    cpSync(ASSETS, join(root, ASSETS));
    change(new Tree(root));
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

/* The copy of the tree one case changes before the gate reads it. */
class Tree {
  readonly #root: string;

  constructor(root: string) {
    this.#root = root;
  }

  append(file: string, text: string): void {
    appendFileSync(join(this.#root, file), text);
  }

  edit({ file, from, to }: Readonly<{ file: string; from: string; to: string }>): void {
    const path = join(this.#root, file);
    const before = readFileSync(path, 'utf8');
    if (!before.includes(from)) {
      throw new Error(`${file} no longer holds ${from}`);
    }
    writeFileSync(path, before.replace(from, to));
  }

  /* Names one more rule in the list of game assets that may lift. */
  allow(entry: Entry): void {
    const path = join(this.#root, ASSETS);
    const entries = JSON.parse(readFileSync(path, 'utf8')) as Entry[];
    writeFileSync(path, JSON.stringify([...entries, entry], null, 2));
  }
}

describe('assert-no-hover-motion', () => {
  test("today's tree passes", async () => {
    expect((await gate(() => {})).code).toBe(0);
  });

  test('a button on the table that lifts under the pointer fails', async () => {
    const { code, output } = await gate((tree) =>
      tree.append(BAR, '\n.fixture:hover {\n  transform: translateY(-3px) scale(1.08);\n}\n')
    );
    expect(code).toBe(1);
    expect(output).toContain('.fixture:hover { transform: translateY(-3px) scale(1.08) }');
  });

  test('new movement elsewhere on the site fails', async () => {
    const { code, output } = await gate((tree) =>
      tree.append('src/app/ui/content/Kbd.module.css', '\n.fixture:hover {\n  scale: 1.1;\n}\n')
    );
    expect(code).toBe(1);
    expect(output).toContain('.fixture:hover { scale: 1.1 }');
  });

  test('a rule listed without the game asset it lifts fails', async () => {
    const file = 'src/app/ui/content/Kbd.module.css';
    const { code, output } = await gate((tree) => {
      tree.append(file, '\n.fixture:hover {\n  scale: 1.1;\n}\n');
      tree.allow({ rule: `${file} :: .fixture:hover :: scale: 1.1`, asset: ' ' });
    });
    expect(code).toBe(1);
    expect(output).toContain('names the game asset it lifts');
  });

  test('a game asset named in the list may lift', async () => {
    const file = 'src/app/ui/content/Kbd.module.css';
    const { code } = await gate((tree) => {
      tree.append(file, '\n.fixture:hover {\n  scale: 1.1;\n}\n');
      tree.allow({ rule: `${file} :: .fixture:hover :: scale: 1.1`, asset: 'a fixture token' });
    });
    expect(code).toBe(0);
  });

  test('a listed rule that moves further is new movement', async () => {
    const { code, output } = await gate((tree) =>
      tree.edit({
        file: 'src/app/ui/block/OpenableTile.module.css',
        from: 'transform: translateY(-2px);',
        to: 'transform: translateY(-40px);',
      })
    );
    expect(code).toBe(1);
    expect(output).toContain('translateY(-40px)');
  });

  test('a second moving rule under a listed selector is not excused by the first', async () => {
    const file = 'src/app/ui/block/OpenableTile.module.css';
    const { code } = await gate((tree) =>
      tree.append(file, '\n@media (min-width: 1px) {\n  .tile:hover .art {\n    transform: translateY(-2px);\n  }\n}\n')
    );
    expect(code).toBe(1);
  });

  test('a listed rule that stopped moving must leave the list', async () => {
    const { code, output } = await gate((tree) =>
      tree.edit({
        file: 'src/app/ui/block/OpenableTile.module.css',
        from: 'transform: translateY(-2px);',
        to: 'opacity: 0.9;',
      })
    );
    expect(code).toBe(1);
    expect(output).toContain('Delete them from scripts/hover-game-assets.json');
  });

  test("the bar's stylesheet may not give a button a hover of its own, even one that moves nothing", async () => {
    const { code, output } = await gate((tree) => tree.append(BAR, '\n.launcher:hover {\n  border-color: red;\n}\n'));
    expect(code).toBe(1);
    expect(output).toContain('the shared button alone decides');
    expect(output).toContain('.launcher:hover');
  });

  test.each([
    { file: 'src/app/play/bidding/Bidder.module.css', rule: '.turnButton:hover {\n  background: red;\n}' },
    { file: 'src/app/play/movement/MovementTurns.module.css', rule: '.token[data-open] {\n  box-shadow: none;\n}' },
    { file: 'src/app/play/drafting/Drafting.module.css', rule: '.openSeat:active {\n  opacity: 0.5;\n}' },
    {
      file: 'src/app/widgets/treachery-tracker/DeckFooter.module.css',
      rule: '.discardButton[aria-pressed="true"] {\n  color: red;\n}',
    },
  ])('a place that draws a shared button may not give it a state of its own: $file', async ({ file, rule }) => {
    const { code, output } = await gate((tree) => tree.append(file, `\n${rule}\n`));
    expect(code).toBe(1);
    expect(output).toContain('the shared button alone decides');
  });

  test.each([
    { file: 'src/app/play/compass/ChatBar.tsx', jsx: '<button type="button" />', verdict: 'draws 1, may draw 0' },
    { file: 'src/app/play/compass/ChatBar.tsx', jsx: '<Box component="button" />', verdict: 'draws 1, may draw 0' },
    {
      file: 'src/app/play/compass/ChatBar.tsx',
      jsx: '<span role="button" tabIndex={0} />',
      verdict: 'draws 1, may draw 0',
    },
    /* A file listed for one button of its own may not draw a second, Mantine's unstyled one included. */
    { file: 'src/app/play/panels/hand/HandPanel.tsx', jsx: '<UnstyledButton />', verdict: 'draws 2, may draw 1' },
  ])('Play may not draw a button of its own beyond what is listed: $file $jsx', async ({ file, jsx, verdict }) => {
    const { code, output } = await gate((tree) => tree.append(file, `\nexport const Stray = () => ${jsx};\n`));
    expect(code).toBe(1);
    expect(output).toContain(`${file}: ${verdict}`);
  });

  test('a button that is only written about in a comment is not counted', async () => {
    const { code } = await gate((tree) =>
      tree.append('src/app/play/compass/ChatBar.tsx', '\n/* never a <button here */\n')
    );
    expect(code).toBe(0);
  });

  test('a listed file that no longer draws its button must leave the list', async () => {
    const { code, output } = await gate((tree) =>
      tree.edit({ file: 'src/app/play/panels/shortcuts/KeyMap.tsx', from: '<button', to: '<div' })
    );
    expect(code).toBe(1);
    expect(output).toContain('src/app/play/panels/shortcuts/KeyMap.tsx: listed for 1, draws 0');
  });
});
