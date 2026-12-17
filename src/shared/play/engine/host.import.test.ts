import { expect, test, vi } from 'vite-plus/test';

/*
 * A host installs itself with a side-effect import (`workers/game/engineHost.ts`, the tutorial's `engineHost.ts`), and
 * nothing orders that import before the engine's own modules. So no module under `src/shared/play` may read the host
 * while it loads: not directly, not through a helper, not in a static class field. Loading every module with no host
 * installed proves it; one that reads the host at load time throws "No engine host is installed".
 */
const modules = import.meta.glob(['../**/*.ts', '!../**/*.test.ts', '!../**/*.test.fixture.ts', '!../**/*.d.ts']);

test('every Play module loads with no engine host installed', async () => {
  /* The unit-test setup installs the Worker's host; a fresh module registry starts with none. */
  vi.resetModules();
  const { engineHost } = await import('./host');
  expect(() => engineHost()).toThrow('No engine host is installed');

  const failures: string[] = [];
  for (const [path, load] of Object.entries(modules)) {
    try {
      await load();
    } catch (error) {
      failures.push(`${path}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  expect(Object.keys(modules).length).toBeGreaterThan(50);
  expect(failures).toEqual([]);
  /* Loading them installed nothing either. */
  expect(() => engineHost()).toThrow('No engine host is installed');
}, 60_000);
