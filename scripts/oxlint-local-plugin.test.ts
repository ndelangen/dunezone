import { execFile } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

import { describe, expect, test } from 'vite-plus/test';

const run = promisify(execFile);

const REPOSITORY = join(import.meta.dirname, '..');

/*
 * The binary itself rather than `npx oxlint`: npx loads npm's own CLI before it finds the local
 * bin, which is the largest part of a cold spawn, and it is one missing bin away from a registry call.
 */
const OXLINT = join(REPOSITORY, 'node_modules', '.bin', 'oxlint');
/**
 * `vp test` sets VP_VERSION, and oxlint then reads its config from a `vite.config.ts` instead of `.oxlintrc.json`.
 * The probe tree has only the JSON copy, so the spawn runs without it.
 */
const { VP_VERSION: _vitePlus, ...OXLINT_ENV } = process.env;

/*
 * Measured on CI: a warm oxlint run costs 0.3 to 0.85 s, and the first run in a fresh job, which
 * pays the cold binary and the plugin host, costs 2.2 to 4.0 s on a green day. It was killed at the
 * 5 s default five times between 2026-08-31 and 2026-09-04 on branches that did not touch this file.
 * The spawn's budget expires before the test's, so a hung oxlint is reported as oxlint and not as a
 * bare test timeout (#1048).
 */
const SPAWN_BUDGET_MS = 20_000;
const TEST_BUDGET_MS = 30_000;

/** `execFile` marks the error of a child it had to kill; a lint result never carries that mark. */
function wasKilled(error: unknown): error is { killed: true } {
  return typeof error === 'object' && error !== null && (error as { killed?: unknown }).killed === true;
}

/** A failed `execFile` carries what the process printed; anything else thrown here is not a lint result. */
function hasStdout(error: unknown): error is { stdout: string } {
  return typeof error === 'object' && error !== null && typeof (error as { stdout?: unknown }).stdout === 'string';
}

/**
 * The gate is run for real rather than the rule called directly, because half of what these tests defend is the config wiring rather than the rule body: `no-ai-tells-in-story-descriptions` reaches a file only through an override scoped to `**\/*.stories.tsx`.
 * Replacement in an oxlint override is per rule rather than wholesale: an override that restates a rule replaces that rule's configuration, and rules it does not mention survive.
 * The fourth test is what establishes that here, and it is why the claim is worth a probe rather than a sentence: an earlier version of this comment asserted the wholesale model, which that same test disproves.
 * A unit test on the rule would stay green through an override that had switched it off entirely.
 *
 * Fixtures are written at test time rather than committed, so no file carrying a deliberate tell sits where another checker could read it as a real one.
 * Each probe is linted in a temporary tree of its own, never inside the repository, because a probe under the repository's `src` was met mid-removal by a test that copies `src` (#1572).
 * The tree holds a copy of today's `.oxlintrc.json`, a link to `scripts` so the config's local plugin loads, and the fixture at the path it would have in the repository.
 * oxlint runs from the tree's root as the lint script runs from the repository's, so the config's globs scope the fixture exactly as they would scope that path there.
 */
const FIXTURE_ROOT = 'src/__lint-fixtures__';
/* A folder of Play client code, so a probe there is scoped like the files the wall-clock ban guards. */
const PLAY_FIXTURE_ROOT = 'src/app/play/table';

async function lintDiagnostics(fileName: string, source: string, root = FIXTURE_ROOT): Promise<string> {
  const tree = mkdtempSync(join(tmpdir(), 'oxlint-probe-'));
  const file = join(root, fileName);
  try {
    copyFileSync(join(REPOSITORY, '.oxlintrc.json'), join(tree, '.oxlintrc.json'));
    symlinkSync(join(REPOSITORY, 'scripts'), join(tree, 'scripts'), 'dir');
    mkdirSync(join(tree, root), { recursive: true });
    writeFileSync(join(tree, file), source);
    /* Only the spawn's failure is read as a lint result; a failure to build the tree throws instead of reading as an empty one. */
    try {
      const { stdout } = await run(OXLINT, [file], { cwd: tree, env: OXLINT_ENV, timeout: SPAWN_BUDGET_MS });
      return stdout;
    } catch (error) {
      if (wasKilled(error)) {
        throw new Error(`oxlint did not finish within ${SPAWN_BUDGET_MS}ms`, { cause: error });
      }
      /* oxlint exits non-zero when it reports, and its findings are on stdout rather than stderr. */
      return hasStdout(error) ? error.stdout : '';
    }
  } finally {
    /* rmSync removes the `scripts` link itself and never follows it into the repository. */
    rmSync(tree, { recursive: true, force: true });
  }
}

const description = (prose: string) => `
export default {
  parameters: { docs: { description: { component: ${JSON.stringify(prose)} } } },
};
`;

const productCopy = (prose: string) => `
export const options = [{ value: 'faction-1', label: ${JSON.stringify(prose)} }];
`;

/* Storybook's per-story nesting, the sibling of `description.component`. */
const storyDescription = (prose: string) => `
export const One = { parameters: { docs: { description: { story: ${JSON.stringify(prose)} } } } };
`;

/* A component's own `description` prop, under test. The key matches; the branch does not. */
const descriptionArg = (prose: string) => `
export const WithDescription = { args: { description: ${JSON.stringify(prose)} } };
`;

/* The controls table's words for a prop, which are documentation even though they sit outside \`docs\`. */
const argTypeDescription = (prose: string) => `
export default { argTypes: { children: { description: ${JSON.stringify(prose)} } } };
`;

describe('ES modules', { timeout: TEST_BUDGET_MS }, () => {
  test.each(['probe.cjs', 'probe.cts'])(
    'rejects a CommonJS filename even without a require call in %s',
    async (file) => {
      expect(await lintDiagnostics(file, 'const name = "example";')).toContain('esm-only');
    }
  );

  test('rejects CommonJS in an ordinary TypeScript file', async () => {
    const output = await lintDiagnostics(
      'probe.ts',
      `
      import { createRequire as load } from 'node:module';
      import path = require('node:path');
      module.exports = require('node:fs');
      import.meta.require('node:url');
      const { createRequire } = await import('node:module');
      const loaders = await import('node:module');
      loaders.createRequire(import.meta.url);
      import { default as mod } from 'node:module';
      mod.createRequire(import.meta.url);
      const { 'createRequire': makeLoader } = await import('module');
      process.getBuiltinModule('node:module').createRequire(import.meta.url);
      import { Module as factory } from 'module';
      factory.createRequire(import.meta.url);
      import { getBuiltinModule as builtin } from 'node:process';
      builtin('module').createRequire(import.meta.url);
      exports.path = path;
      export = path;
    `
    );
    expect(output).toContain('no-restricted-globals');
    expect(output).toContain('no-require-imports');
    expect(output.match(/CommonJS loader/gu)).toHaveLength(9);
    expect(output).toContain('export =');
  });

  test('allows ESM and locally named exports', async () => {
    const output = await lintDiagnostics(
      'probe.mts',
      `
        import * as mod from 'node:module';
        export const exports = new Map();
        export const url = import.meta.url;
        export function unrelated(process, mod) {
          return [process.getBuiltinModule('module').createRequire(), mod.createRequire()];
        }
      `
    );
    expect(output).not.toContain('esm-only');
    expect(output).not.toContain('no-restricted-globals');
  });
});

describe('no-ai-tells-in-story-descriptions', { timeout: TEST_BUDGET_MS }, () => {
  test('reports a tell in a story description', async () => {
    const output = await lintDiagnostics(
      'probe.stories.tsx',
      description('The band above every page — not a surface.')
    );
    expect(output).toContain('no-ai-tells-in-story-descriptions');
    expect(output).toContain('Em dash in a story description');
  });

  test('leaves the product its own words in the same file', async () => {
    const output = await lintDiagnostics('probe.stories.tsx', productCopy('House Atreides — unassigned'));
    expect(output).not.toContain('no-ai-tells-in-story-descriptions');
  });

  test('reports a tell in the per-story description, not only the component one', async () => {
    const output = await lintDiagnostics(
      'probe.stories.tsx',
      storyDescription('Below the threshold — the rail collapses.')
    );
    expect(output).toContain('Em dash in a story description');
  });

  /* Every tell the shared definition knows, not the em dash alone. */
  test('reports a curly quote in a description', async () => {
    const output = await lintDiagnostics('probe.stories.tsx', description('Uses Storybook’s mobile viewport.'));
    expect(output).toContain('Curly quote in a story description');
  });

  /* `args` hold the component's real props, so a `description` there is the product's copy under test. */
  test('leaves a description that is a component arg alone', async () => {
    const output = await lintDiagnostics(
      'probe.stories.tsx',
      descriptionArg('Every faction published against this ruleset — all of them.')
    );
    expect(output).not.toContain('no-ai-tells-in-story-descriptions');
  });

  test('reports a tell in an argTypes description, which is documentation too', async () => {
    const output = await lintDiagnostics(
      'probe.stories.tsx',
      argTypeDescription('The mounted route — as the props it supplies.')
    );
    expect(output).toContain('Em dash in a story description');
  });

  /* The scoping half: the identical prose in a file that is not a story is product copy, and stays legal. */
  test('leaves a description alone outside a stories file', async () => {
    const output = await lintDiagnostics('probe.tsx', description('The band above every page — not a surface.'));
    expect(output).not.toContain('no-ai-tells-in-story-descriptions');
  });

  /**
   * The override that enables the rule must not replace the rule set a stories file already had.
   * Without this, a future override could switch the inherited rules off for every story in the repo and every one of the tests above would stay green.
   */
  test('keeps the inherited rules biting inside a stories file', async () => {
    const output = await lintDiagnostics(
      'probe.stories.tsx',
      'export function probe(x: number) {\n  if (x) return 1;\n  return 0;\n}\n'
    );
    expect(output).toContain('curly');
  });
});

describe('no-wall-clock', { timeout: TEST_BUDGET_MS }, () => {
  const wallClock = `
import { useState } from 'react';
export function useProbe() {
  const [now] = useState(Date.now);
  return [now, Date.now(), new Date(), Date()];
}
`;
  const reports = (output: string) => output.split('local(no-wall-clock)').length - 1;

  test('reports every wall-clock read in Play client code', async () => {
    expect(reports(await lintDiagnostics('probe.ts', wallClock, PLAY_FIXTURE_ROOT))).toBe(4);
  });

  test('leaves the monotonic clock and a Date built from a value alone', async () => {
    const output = await lintDiagnostics(
      'probe.ts',
      'export const probe = (savedAt: number) => [performance.now(), new Date(savedAt), Date.parse("2026-01-01")];\n',
      PLAY_FIXTURE_ROOT
    );
    expect(reports(output)).toBe(0);
  });

  /* The scoping half: Play tests and stories date their fixtures, and code outside Play is not the player's table. */
  test('leaves Play tests, Play stories and code outside Play alone', async () => {
    expect(reports(await lintDiagnostics('probe.test.ts', wallClock, PLAY_FIXTURE_ROOT))).toBe(0);
    expect(reports(await lintDiagnostics('probe.stories.tsx', wallClock, PLAY_FIXTURE_ROOT))).toBe(0);
    expect(reports(await lintDiagnostics('probe.ts', wallClock))).toBe(0);
  });

  /**
   * The override that enables the ban must not drop the bans every file under src already carries.
   * Each inherited ban is tripped once in the same Play file, because a dropped ban fails silently.
   * The assertions read each ban's message rather than its help text, because the GitHub format oxlint picks on CI prints no help.
   */
  test('keeps the inherited bans biting in Play client code', async () => {
    const output = await lintDiagnostics(
      'probe.ts',
      "import 'convex/server';\nimport Markdown from 'markdown-to-jsx';\nexport function probe(x: number) {\n  if (x) return Markdown;\n  return null;\n}\n",
      PLAY_FIXTURE_ROOT
    );
    expect(output).toContain("'convex/server' import is restricted");
    expect(output).toContain("'markdown-to-jsx' import is restricted");
    expect(output).toContain('curly');
  });
});

/* Above the kit a worded action is LabeledAction; the ban is repeated in the widget override, which replaces the src-wide one. */
describe('raw Mantine Button above the kit', { timeout: TEST_BUDGET_MS }, () => {
  const source = "import { Button } from '@mantine/core';\nexport const probe = Button;\n";

  /* One lint run per test, so each spawn budget sits inside its own test budget. */
  test.each([PLAY_FIXTURE_ROOT, 'src/app/widgets/probe', 'src/app/pickers', 'src/shared/probe'])(
    'bites in %s',
    async (root) => {
      expect(await lintDiagnostics('probe.tsx', source, root)).toContain(
        "'Button' import from '@mantine/core' is restricted"
      );
    }
  );

  test('bans a raw Alert outside the kit too', async () => {
    const alert = "import { Alert } from '@mantine/core';\nexport const probe = Alert;\n";
    expect(await lintDiagnostics('probe.tsx', alert, 'src/app/widgets/probe')).toContain(
      "'Alert' import from '@mantine/core' is restricted"
    );
  });

  test('bans a raw ActionIcon, so a glyph action always carries its name and tooltip', async () => {
    const icon = "import { ActionIcon } from '@mantine/core';\nexport const probe = ActionIcon;\n";
    expect(await lintDiagnostics('probe.tsx', icon, 'src/app/routes/probe')).toContain(
      "'ActionIcon' import from '@mantine/core' is restricted"
    );
  });

  test('leaves the kit alone', async () => {
    expect(await lintDiagnostics('probe.tsx', source, 'src/app/ui/control')).not.toContain('Button');
  });

  test('leaves stories alone', async () => {
    expect(await lintDiagnostics('probe.stories.tsx', source, 'src/app/widgets/probe')).not.toContain('Button');
  });
});

describe('game engine boundary', { timeout: TEST_BUDGET_MS }, () => {
  const ENGINE_ROOT = 'src/shared/play/engine';
  const restricted = (output: string) => output.split('no-restricted-imports').length - 1;

  test.each([
    "import { DurableObject } from 'cloudflare:workers';\nexport const probe = DurableObject;\n",
    "import { randomInt } from 'node:crypto';\nexport const probe = randomInt;\n",
    "import { readFileSync } from 'node:fs';\nexport const probe = readFileSync;\n",
    "import { randomUUID } from 'crypto';\nexport const probe = randomUUID;\n",
    "import { readFile } from 'fs/promises';\nexport const probe = readFile;\n",
    "import { api } from '../../../../convex/_generated/api';\nexport const probe = api;\n",
    "import { GameSessionDurableObject } from '../../../../workers/game/index';\nexport const probe = GameSessionDurableObject;\n",
    "import { router } from '@app/router';\nexport const probe = router;\n",
    "import { Button } from '@mantine/core';\nexport const probe = Button;\n",
  ])('bites on a host import in an engine file: %s', async (source) => {
    expect(restricted(await lintDiagnostics('probe.ts', source, ENGINE_ROOT))).toBe(1);
  });

  test('leaves shared modules and the engine itself alone', async () => {
    const source =
      "import { z } from 'zod';\nimport { rejection } from '../rejection';\nimport { Room } from './room';\nexport const probe = [z, rejection, Room];\n";
    expect(restricted(await lintDiagnostics('probe.ts', source, ENGINE_ROOT))).toBe(0);
  });

  test.each([
    'export const probe = Date.now();\n',
    'export const probe = new Date();\n',
    'export const probe = Math.random();\n',
    'export const probe = crypto.randomUUID();\n',
    'export const probe = performance.now();\n',
    'export const probe = globalThis.crypto.randomUUID();\n',
    'export const probe = window.performance.now();\n',
    'const { now } = Date;\nexport const probe = now();\n',
    'const { random } = Math;\nexport const probe = random();\n',
    "export const probe = Date['now']();\n",
    "export const probe = Math['random']();\n",
    'const { crypto } = globalThis;\nexport const probe = crypto;\n',
    'const { performance: clock } = self;\nexport const probe = clock;\n',
  ])('bites on an ambient clock or random source in an engine file: %s', async (source) => {
    const output = await lintDiagnostics('probe.ts', source, ENGINE_ROOT);
    expect(output.split('local(engine-host-only)').length - 1).toBe(1);
  });

  test('leaves a Date built from a value, and Math without its random source, alone', async () => {
    const output = await lintDiagnostics(
      'probe.ts',
      "const { max } = Math;\nconst { location } = globalThis;\nexport const probe = [new Date(0), max(1, 2), Math['floor'](1.5), location];\n",
      ENGINE_ROOT
    );
    expect(output).not.toContain('engine-host-only');
  });

  test('leaves engine tests free to stand in for a host', async () => {
    const source = "import { DatabaseSync } from 'node:sqlite';\nexport const probe = [DatabaseSync, Date.now()];\n";
    const output = await lintDiagnostics('probe.test.ts', source, ENGINE_ROOT);
    expect(restricted(output)).toBe(0);
    expect(output).not.toContain('engine-host-only');
  });
});

describe('prefer-block-comments', { timeout: TEST_BUDGET_MS }, () => {
  /* The rule once stripped any trailing star as if it were part of a `**\/` closer, so a glob at the end of a comment was reported on every run and its fix ate the glob a star at a time. */
  test('leaves a comment that ends in a glob alone', async () => {
    const source = '/**\n * Files matched by the glob src/**\n */\nexport const probe = 1;\n';
    expect(await lintDiagnostics('probe.ts', source)).not.toContain('prefer-block-comments');
  });
});

describe('no-title-tooltip', { timeout: TEST_BUDGET_MS }, () => {
  const reports = (output: string) => output.split('local(no-title-tooltip)').length - 1;

  test.each(['src/game/rulebook', '.storybook'])('also guards native labels in %s', async (root) => {
    expect(reports(await lintDiagnostics('probe.tsx', 'export const probe = <h2 title="Atreides" />;', root))).toBe(1);
  });

  test('reports a title on an element and on a component that passes it through', async () => {
    const output = await lintDiagnostics(
      'probe.tsx',
      `import { Button, Menu } from '@mantine/core';
import * as Mantine from '@mantine/core';
import { Link } from '@tanstack/react-router';
export const probe = [
  <span title="Ready" />,
  <Button title="Draft" />,
  <Menu.Item title="Leave" />,
  <Mantine.Badge title="New" />,
  <Link to="/" title="Home" />,
];
`
    );
    expect(reports(output)).toBe(5);
  });

  test('reports words kept for a hand-rolled CSS tooltip', async () => {
    const output = await lintDiagnostics(
      'probe.tsx',
      `export const probe = [<button data-tip="Table chat" />, <span data-tooltip="Ready" />, <span data-ally />];
`
    );
    expect(output.split('local(no-title-tooltip)').length - 1).toBe(2);
  });

  /* A Mantine heading, a kit prop, an iframe's name and the SVG title element are not native tooltips. */
  test('leaves headings, kit props, iframes and the SVG title element alone', async () => {
    const output = await lintDiagnostics(
      'probe.tsx',
      `import { Alert, Alert as Warning, Timeline } from '@mantine/core';
import * as Mantine from '@mantine/core';
import { Card } from '@ui/surface/Card';
export const probe = [
  <Alert title="Saved" />,
  <Warning title="Saved" />,
  <Mantine.Modal title="Leave the table?" />,
  <Timeline.Item title="Turn 2" />,
  <Card title="Members" />,
  <iframe title="Video" src="about:blank" />,
  <svg><title>Emblem</title></svg>,
];
`
    );
    expect(reports(output)).toBe(0);
  });
});

describe('shared-overlays', { timeout: TEST_BUDGET_MS }, () => {
  test('rejects competing overlay libraries', async () => {
    const output = await lintDiagnostics(
      'probe.tsx',
      `
import * as Tooltip from '@radix-ui/react-tooltip';
import { Root } from '@radix-ui/react-popover';
import Tippy from '@tippyjs/react';
export const probe = [Tooltip, Root, Tippy];
`
    );
    expect(output.split('local(shared-overlays)').length - 1).toBe(3);
  });

  test('allows shared Mantine overlays and unrelated data attributes', async () => {
    const output = await lintDiagnostics(
      'probe.tsx',
      `
import { Tooltip, Popover } from '@mantine/core';
export const probe = <Tooltip label="Chat"><Popover><button data-player="Paul" /></Popover></Tooltip>;
`
    );
    expect(output).not.toContain('local(shared-overlays)');
  });
});

describe('tooltip-length', { timeout: TEST_BUDGET_MS }, () => {
  const reports = (output: string) => output.split('local(tooltip-length)').length - 1;
  const long = 'word '.repeat(25).trim();

  test('reports a tooltip line past 100 characters, in a label, a (?) and a ControlBlock description', async () => {
    const output = await lintDiagnostics(
      'probe.tsx',
      `import { Tooltip } from '@mantine/core';
const HELP = '${long}';
export const HELP_START = '${long.slice(0, 60)}';
const HELP_END = '${long.slice(60)}';
export const probe = [
  <Tooltip label="${long}"><span /></Tooltip>,
  <HelpMark text={ready ? 'Ready' : \`${long}\`} />,
  <ControlBlock title="Name" description={<>${long}</>} />,
  <HelpMark text={<>${long.slice(0, 60)}
    ${long.slice(60)}</>} />,
  <HelpMark text={'${long.slice(0, 60)}' + '${long.slice(60)}'} />,
  <HelpMark text={<>${long.slice(0, 60)}<b>${long.slice(60)}</b></>} />,
  <Tooltip label={HELP}><span /></Tooltip>,
  <HelpMark text={\`\${HELP_START} \${HELP_END}\`} />,
  <ControlBlock title="Name" description={helpLines('Short.', '${long}')} />,
];
`
    );
    expect(reports(output)).toBe(9);
  });

  test('leaves short lines alone, however many there are, and other props', async () => {
    const output = await lintDiagnostics(
      'probe.tsx',
      `export const probe = [
  <HelpMark text={'First short line.\\nSecond short line.\\nThird short line.'} />,
  <Section description="${long}" />,
  <HelpMark text={ready ? '${long.slice(0, 60)}' : '${long.slice(60)}'} />,
  <HelpMark text={<>${long.slice(0, 60)}<br />${long.slice(60)}</>} />,
  <ControlBlock title="Name" description={helpLines('${long.slice(0, 60)}', '${long.slice(60)}')} />,
  <HelpMark text={<>See <a href="https://example.com/${long.replaceAll(' ', '-')}">the guide</a>.</>} />,
];
`
    );
    expect(reports(output)).toBe(0);
  });
});

describe('story-owns-its-states', { timeout: TEST_BUDGET_MS }, () => {
  const reports = (output: string) => output.split('local(story-owns-its-states)').length - 1;

  const composedStory = `import { expect, userEvent, within } from 'storybook/test';
export const Help = {
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const help = page.getByRole('img', { name: 'Help' });
    await userEvent.hover(help);
    await expect(await page.findByRole('tooltip')).toHaveTextContent('Dealt at random');
    await userEvent.unhover(help);
    await expect(page.queryAllByRole('tooltip')).toEqual([]);
  },
};
`;

  test('reports a hover and a tooltip read in a story above the kit', async () => {
    expect(reports(await lintDiagnostics('probe.stories.tsx', composedStory))).toBe(4);
  });

  test('reports a hover through any user-event instance', async () => {
    const output = await lintDiagnostics(
      'probe.stories.tsx',
      `import { userEvent, within } from 'storybook/test';
export const Help = {
  play: async ({ canvasElement }) => {
    const pointer = userEvent.setup();
    await pointer.hover(within(canvasElement).getByRole('img', { name: 'Help' }));
  },
};
`
    );
    expect(reports(output)).toBe(1);
  });

  test('leaves the kit, which owns the tooltip, and assertions through the accessible description', async () => {
    expect(reports(await lintDiagnostics('probe.stories.tsx', composedStory, 'src/app/ui/control'))).toBe(0);
    const output = await lintDiagnostics(
      'probe.stories.tsx',
      `import { expect, within } from 'storybook/test';
export const Help = {
  play: async ({ canvasElement }) => {
    const help = within(canvasElement).getByRole('img', { name: 'Help' });
    await expect(help).toHaveAccessibleDescription('Dealt at random');
    await expect(within(canvasElement).getByRole('button', { name: 'Ready' })).toBeEnabled();
  },
};
`
    );
    expect(reports(output)).toBe(0);
  });
});

describe('form-error', { timeout: TEST_BUDGET_MS }, () => {
  const reports = (output: string) => output.split('local(form-error)').length - 1;

  test('reports a red Mantine Alert outside the kit, however its colour is spelled', async () => {
    const output = await lintDiagnostics(
      'probe.tsx',
      `import { Alert, Alert as Callout } from '@mantine/core';
export const probe = [
  <Alert color="red" title="Could not save">Try again</Alert>,
  <Callout color={'red.6'}>Try again</Callout>,
];
`,
      'src/app/routes'
    );
    expect(reports(output)).toBe(2);
  });

  test('leaves other colours, other Alerts and the kit alone', async () => {
    const quiet = await lintDiagnostics(
      'probe.tsx',
      `import { Alert } from '@mantine/core';
import { Alert as Banner } from './banner';
export const probe = [<Alert color="yellow">Heads up</Alert>, <Banner color="red" />, <Alert color={tone} />];
`,
      'src/app/routes'
    );
    expect(reports(quiet)).toBe(0);
    const kit = await lintDiagnostics(
      'probe.tsx',
      `import { Alert } from '@mantine/core';
export const probe = <Alert color="red">Failed</Alert>;
`,
      'src/app/ui/block'
    );
    expect(reports(kit)).toBe(0);
  });
});

describe('eyebrow', { timeout: TEST_BUDGET_MS }, () => {
  const reports = (output: string) => output.split('local(eyebrow)').length - 1;

  test('reports an uppercase Mantine Text, however it is spelled', async () => {
    const output = await lintDiagnostics(
      'probe.tsx',
      `import { Text, Text as Caption } from '@mantine/core';
export const probe = [<Text tt="uppercase">Phase</Text>, <Caption tt={'uppercase'}>Seat</Caption>];
`,
      'src/app/routes'
    );
    expect(reports(output)).toBe(2);
  });

  test('leaves other transforms, other Texts, stories and the kit alone', async () => {
    const quiet = await lintDiagnostics(
      'probe.tsx',
      `import { Text } from '@mantine/core';
import { Text as Label } from './label';
export const probe = [<Text tt="capitalize">Phase</Text>, <Label tt="uppercase">Seat</Label>];
`,
      'src/app/routes'
    );
    expect(reports(quiet)).toBe(0);
    const story = await lintDiagnostics(
      'probe.stories.tsx',
      `import { Text } from '@mantine/core';
export const probe = <Text tt="uppercase">Phase</Text>;
`,
      'src/app/routes'
    );
    expect(reports(story)).toBe(0);
    const kit = await lintDiagnostics(
      'probe.tsx',
      `import { Text } from '@mantine/core';
export const probe = <Text tt="uppercase">Phase</Text>;
`,
      'src/app/ui/content'
    );
    expect(reports(kit)).toBe(0);
  });
});

describe('empty-note', { timeout: TEST_BUDGET_MS }, () => {
  const mantine = "import { Text } from '@mantine/core';\n";
  /* Each case: the JSX probed, the folder it sits in, and how many lines the rule should report. */
  test.each([
    ['a dimmed absence line', '<Text size="sm" c="dimmed">No factions yet.</Text>', 'src/app/routes', 1],
    ['an absence wrapped over lines', '<Text c="dimmed">\n  This table has no rows yet.\n</Text>', 'src/app/routes', 1],
    [
      'a line that opens with Nothing',
      '<Text size="xs" c="dimmed">Nothing beyond its own parts.</Text>',
      'src/app/routes',
      1,
    ],
    ['dimmed given as an expression', "<Text c={'dimmed'}>No factions yet</Text>", 'src/app/routes', 1],
    [
      'a dimmed line that is no absence',
      '<Text c="dimmed">A preview. Play is not available yet.</Text>',
      'src/app/routes',
      0,
    ],
    ['computed text', "<Text c=\"dimmed\">{'No messages ' + 'yet.'}</Text>", 'src/app/routes', 0],
    ['an undimmed absence', '<Text>No factions yet.</Text>', 'src/app/routes', 0],
    ['the kit itself', '<Text c="dimmed">No factions yet.</Text>', 'src/app/ui/content', 0],
  ] as const)('%s', async (_name, jsx, folder, expected) => {
    const output = await lintDiagnostics('probe.tsx', `${mantine}export const probe = ${jsx};\n`, folder);
    expect(output.split('local(empty-note)').length - 1).toBe(expected);
  });
});

describe('control-block-label', { timeout: TEST_BUDGET_MS }, () => {
  const reports = (output: string) => output.split('local(control-block-label)').length - 1;

  test('reports a caption on a Mantine field or a visible group label', async () => {
    const output = await lintDiagnostics(
      'probe.tsx',
      `import { Radio, TextInput as Field } from '@mantine/core';
export const probe = [
  <Field label="Name" />,
  <Field description="Shown on the sheet" />,
  <Radio.Group label="Start from" />,
  <Radio.Group label={<VisuallyHidden>Lookalike</VisuallyHidden>} />,
];
function VisuallyHidden({ children }: { children: string }) {
  return <b>{children}</b>;
}
`,
      'src/app/routes'
    );
    expect(reports(output)).toBe(4);
  });

  test('leaves a hidden group name, Slider, option labels and the kit alone', async () => {
    const quiet = await lintDiagnostics(
      'probe.tsx',
      `import { Checkbox, Radio, Slider, Switch, VisuallyHidden as Hidden } from '@mantine/core';
export const probe = [
  <Radio.Group label={<Hidden>Side</Hidden>} />,
  <Slider label={(value) => value} />,
  <Checkbox label="Show grid" />,
  <Switch label="Invert" />,
];
`,
      'src/app/routes'
    );
    expect(reports(quiet)).toBe(0);
    const kit = await lintDiagnostics(
      'probe.tsx',
      `import { TextInput } from '@mantine/core';
export const probe = <TextInput label="Name" />;
`,
      'src/app/ui/control'
    );
    expect(reports(kit)).toBe(0);
  });
});

describe('velocity-through-halt', { timeout: TEST_BUDGET_MS }, () => {
  const RUNTIME = 'tools/tts/runtime';
  const setters = `
export function halt(piece: { setVelocity?: (v: number[]) => void; setAngularVelocity?: (v: number[]) => void }) {
  piece.setVelocity?.([0, 0, 0]);
  piece.setAngularVelocity?.([0, 0, 0]);
}
export function still(piece: { setVelocity?: (v: number[]) => void; setAngularVelocity?: (v: number[]) => void }) {
  piece.setVelocity?.([0, 0, 0]);
  piece['setAngularVelocity']?.([0, 0, 0]);
  piece[\`setVelocity\`]?.([0, 0, 0]);
  const { setVelocity } = piece;
  setVelocity?.([0, 0, 0]);
  function halt() {
    piece.setAngularVelocity?.([0, 0, 0]);
  }
  halt();
}
`;
  const reports = (output: string) => output.split('local(velocity-through-halt)').length - 1;

  /* The probe's own `halt` is not motion.ts's, so its two writes count too, and a nested `halt` counts in either file. */
  test('reports each velocity set outside motion.ts halt in the TTS runtime', async () => {
    expect(reports(await lintDiagnostics('probe.ts', setters, RUNTIME))).toBe(7);
  });

  test('leaves the writes inside motion.ts halt alone', async () => {
    expect(reports(await lintDiagnostics('motion.ts', setters, RUNTIME))).toBe(5);
  });

  test('leaves runtime tests alone', async () => {
    expect(reports(await lintDiagnostics('probe.test.ts', setters, RUNTIME))).toBe(0);
  });
});
