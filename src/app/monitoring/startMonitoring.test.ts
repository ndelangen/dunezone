import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

/*
 * Monitoring keeps its loaded SDK for the page's lifetime, so each test starts a fresh copy of the module,
 * with the SDK and the release's commit replaced by fakes that record what monitoring hands to Sentry.
 */

type InitOptions = {
  release?: string;
  integrations: (defaults: { name: string }[]) => { name: string }[];
};

const init = vi.fn<(options: InitOptions) => void>();
let commit: string | undefined;
let releaseFileLoads = true;

vi.mock('./sentry', () => ({
  init,
  captureException: vi.fn(),
  setContext: vi.fn(),
  makeFetchTransport: vi.fn(),
  replayIntegration: () => ({ name: 'Replay' }),
}));

const COMMIT = '0ebd13b1c0ffee0ebd13b1c0ffee0ebd13b1c0ff';
const warn = console.warn;
const error = console.error;

/** Starts monitoring as the root route does, on the live site with the page already loaded, and returns what Sentry was started with. */
async function started(): Promise<InitOptions> {
  vi.doMock('./release', () => {
    if (!releaseFileLoads) {
      throw new Error('Failed to fetch dynamically imported module');
    }
    return { BUILD_COMMIT: commit };
  });
  const { startMonitoring } = await import('./monitoring');
  startMonitoring();
  await vi.waitFor(() => expect(init).toHaveBeenCalledTimes(1));
  return init.mock.calls[0]![0];
}

beforeEach(() => {
  vi.resetModules();
  init.mockClear();
  commit = COMMIT;
  releaseFileLoads = true;
  vi.stubGlobal('location', { hostname: 'dune.zone' });
  vi.stubGlobal('document', { readyState: 'complete' });
  vi.stubGlobal('window', { addEventListener: vi.fn() });
});

afterEach(() => {
  vi.unstubAllGlobals();
  console.warn = warn;
  console.error = error;
});

describe('starting monitoring on the live site', () => {
  it('files events under the commit the bundle was built from', async () => {
    expect((await started()).release).toBe(COMMIT);
  });

  it.each([
    ['an empty commit', ''],
    ['no commit', undefined],
    ['a development placeholder', 'development'],
  ])('names no release for a build with %s', async (_build, built) => {
    commit = built;
    expect((await started()).release).toBeUndefined();
  });

  it("still starts, without a release, when the commit's file fails to load", async () => {
    releaseFileLoads = false;
    expect((await started()).release).toBeUndefined();
  });

  it('leaves out session tracking, so a visit without a problem sends nothing', async () => {
    const defaults = [{ name: 'GlobalHandlers' }, { name: 'BrowserSession' }, { name: 'Breadcrumbs' }];
    const names = (await started()).integrations(defaults).map(({ name }) => name);
    expect(names).toEqual(['GlobalHandlers', 'Breadcrumbs', 'Replay']);
  });
});
