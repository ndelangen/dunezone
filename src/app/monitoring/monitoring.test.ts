import { describe, expect, it, vi } from 'vite-plus/test';

import {
  PROBLEMS_PER_PAGE,
  consoleReporter,
  withoutBreadcrumbLabels,
  withoutEnvelopeQueries,
  withoutRecordedQueries,
} from './monitoring';

describe('the replay recording', () => {
  it('cuts query strings and fragments from the addresses its breadcrumb events keep', () => {
    const crumb = {
      type: 5,
      data: { tag: 'breadcrumb', payload: { data: { from: '/play?invite=abc', to: '/play/1' }, message: 'a ? b' } },
    };
    expect(withoutRecordedQueries(crumb).data.payload).toEqual({
      data: { from: '/play', to: '/play/1' },
      message: 'a ? b',
    });
  });
  it('leaves the other recording events alone, as their text and links are masked already', () => {
    const snapshot = { type: 2, data: { href: '/play?x=1' } };
    expect(withoutRecordedQueries(snapshot)).toBe(snapshot);
  });
});

describe('the envelopes sent to Sentry', () => {
  it('pass a binary item, such as a compressed replay segment, through with its bytes', () => {
    const bytes = new Uint8Array([31, 139, 8, 0]);
    const [, items] = withoutEnvelopeQueries([{}, [[{ type: 'replay_recording' }, bytes]]] as never) as unknown as [
      unknown,
      [unknown, unknown][],
    ];
    expect(items[0]![1]).toBe(bytes);
  });

  it("cut the query string from a replay recording's page address and from replay events", () => {
    const recording =
      '{"segment_id":0}\n[{"type":4,"data":{"href":"https://dune.zone/auth/login?redirect=%2Fplay","width":1}}]';
    const envelope = [
      { event_id: 'e' },
      [
        [{ type: 'replay_event' }, { urls: ['https://dune.zone/play?invite=abc'] }],
        [{ type: 'replay_recording', length: recording.length }, recording],
      ],
    ] as never;
    const [, items] = withoutEnvelopeQueries(envelope) as unknown as [unknown, [unknown, unknown][]];
    expect(items[0]?.[1]).toEqual({ urls: ['https://dune.zone/play'] });
    expect(items[1]?.[1]).toBe(
      '{"segment_id":0}\n[{"type":4,"data":{"href":"https://dune.zone/auth/login","width":1}}]'
    );
  });
  it('cut mail link queries but leave colours alone, and declare the shortened length', () => {
    const recording = '[{"attributes":{"href":"mailto:a@dune.zone?body=secret","style":"color:#fff"},"text":"é"}]';
    const [, items] = withoutEnvelopeQueries([
      {},
      [[{ type: 'replay_recording', length: 99 }, recording]],
    ] as never) as unknown as [unknown, [{ length: number }, string][]];
    const [header, text] = items[0]!;
    expect(text).toBe('[{"attributes":{"href":"mailto:a@dune.zone","style":"color:#fff"},"text":"é"}]');
    expect(header.length).toBe(new TextEncoder().encode(text).byteLength);
  });
  it.each([
    [
      'keep a recorded style with a quoted image address valid JSON once its query is cut',
      {
        type: 2,
        data: {
          node: { attributes: { style: 'background-image: url("https://dune.zone/i.png?secret=abc"); color: red' } },
        },
      },
      {
        type: 2,
        data: { node: { attributes: { style: 'background-image: url("https://dune.zone/i.png"); color: red' } } },
      },
    ],
    [
      'cut the query from a double-quoted style address with an apostrophe in it',
      { attributes: { style: 'background-image: url("https://dune.zone/image\'1.png?token=secret"); color: red' } },
      { attributes: { style: 'background-image: url("https://dune.zone/image\'1.png"); color: red' } },
    ],
    [
      'cut the query after an address with parentheses in it',
      { attributes: { src: 'https://dune.zone/image(1).png?token=secret' } },
      { attributes: { src: 'https://dune.zone/image(1).png' } },
    ],
    [
      'cut the whole query from an address attribute, whatever its path holds',
      { type: 4, data: { href: "https://dune.zone/image'1.png?token=secret" } },
      { type: 4, data: { href: "https://dune.zone/image'1.png" } },
    ],
  ])('%s', (_name, event, expected) => {
    const recording = `{"segment_id":0}\n${JSON.stringify([event])}`;
    const [, items] = withoutEnvelopeQueries([{}, [[{ type: 'replay_recording' }, recording]]] as never) as unknown as [
      unknown,
      [unknown, string][],
    ];
    const [head, events] = items[0]![1].split('\n');
    expect(head).toBe('{"segment_id":0}');
    expect(JSON.parse(events!)).toEqual([expected]);
  });
});

describe('click and input breadcrumbs', () => {
  it('lose the labels that can name a card, in their element path and their recorded node', () => {
    const crumb = withoutBreadcrumbLabels({
      category: 'ui.click',
      message: 'div.hand > button.card[aria-label="Lasgun"][title="Lasgun"]',
      data: {
        nodeId: 4,
        node: { tagName: 'button', textContent: 'Lasgun', attributes: { 'aria-label': 'Lasgun', class: 'card' } },
      },
    });
    expect(crumb.message).toBe('div.hand > button.card');
    expect(JSON.stringify(crumb)).not.toContain('Lasgun');
    expect(crumb.data).toEqual({ nodeId: 4, node: { tagName: 'button', attributes: { class: 'card' } } });
  });

  it('leave other breadcrumbs alone', () => {
    const crumb = { category: 'navigation', message: 'to [title="x"]' };
    expect(withoutBreadcrumbLabels(crumb)).toBe(crumb);
  });

  it('are cleaned inside a replay recording too', () => {
    const event = withoutRecordedQueries({
      type: 5,
      data: { tag: 'breadcrumb', payload: { category: 'ui.click', message: 'button[aria-label="Lasgun"]' } },
    });
    expect(JSON.stringify(event)).not.toContain('Lasgun');
  });
});

describe('console warnings and errors', () => {
  it('reach Sentry once each, however often they repeat', () => {
    const sent: string[] = [];
    const report = consoleReporter(({ title, level }) => sent.push(`${level} ${title}`));
    for (let frame = 0; frame < 100; frame++) {
      report('error', [
        `THREE.WebGPURenderer: Uncaptured WebGPU GPUValidationError: [CommandEncoder "renderContext_${frame}"]`,
      ]);
    }
    report('warning', ['The board look took too long to prepare']);
    report('error', ['The board look took too long to prepare']);
    expect(sent).toEqual([
      'error THREE.WebGPURenderer: Uncaptured WebGPU GPUValidationError: [CommandEncoder "renderContext_0"]',
      'warning The board look took too long to prepare',
      'error The board look took too long to prepare',
    ]);
  });
  it('title a problem by its first line and keep the rest as detail', () => {
    const sent: unknown[] = [];
    const report = consoleReporter(({ title, detail }) => sent.push({ title, detail }));
    report('error', ['THREE.WebGPURenderer: WebGPU Device Lost:\n\nMessage: gone']);
    expect(sent).toEqual([{ title: 'THREE.WebGPURenderer: WebGPU Device Lost:', detail: 'Message: gone' }]);
  });
  it('send text and error messages only, never logged objects', () => {
    const sent: string[] = [];
    const report = consoleReporter(({ title }) => sent.push(title));
    report('error', ['The board skin could not be prepared', new TypeError('bad shader'), { chat: 'secret plan' }]);
    report('warning', [{ chat: 'secret plan' }]);
    expect(sent).toEqual(['The board skin could not be prepared TypeError: bad shader']);
  });
  it('leave a wallet extension’s reconnect warning at home, but not the same words as an error or with more attached', () => {
    const sent: string[] = [];
    const report = consoleReporter(({ title, level }) => sent.push(`${level} ${title}`));
    const timedOut = Object.assign(new Error('Transport request timed out'), { name: 'o' });
    report('warning', ['Error restoring session', timedOut]);
    report('error', ['Error restoring session', timedOut]);
    report('warning', ['Error restoring session', timedOut, 'while loading the table']);
    expect(sent).toEqual([
      'error Error restoring session o: Transport request timed out',
      'warning Error restoring session o: Transport request timed out while loading the table',
    ]);
  });
  it('lose the queries of addresses inside the text', () => {
    const sent: string[] = [];
    const report = consoleReporter(({ title }) => sent.push(title));
    report('error', ['Failed to load https://host/skin.webp?sig=secret now']);
    expect(sent).toEqual(['Failed to load https://host/skin.webp now']);
  });
  it('leave known harmless warnings at home, but not the same text as an error or other WebGPU problems', () => {
    const sent: string[] = [];
    const report = consoleReporter(({ title, level }) => sent.push(`${level} ${title}`));
    report('warning', [
      'sql.js: the asm.js build is deprecated. Use sql-wasm-inline.js (worker.sql-wasm-inline.js for workers) for a single JavaScript file with embedded WebAssembly. WebAssembly support is required. If you cannot migrate, please tell us at https://github.com/sql-js/sql.js/issues/635.',
    ]);
    report('warning', [
      '%cPlease use state.renderer instead. state.gl is deprecated and will be removed in future versions.\n\nFor backwards compatibility, state.gl currently maps to state.renderer, but this may cause issues with libraries expecting WebGLRenderer.\n\nAccessed from:\n    at AuthoredBoard',
      'font-weight: bold;',
    ]);
    report('warning', ['THREE.WebGPURenderer: WebGPU is not available, running under WebGL2 backend.']);
    report('warning', [
      "Cannot get CSS styles from text's parentNode. Error: SecurityError: CSSStyleSheet.cssRules getter: Not allowed to access cross-origin stylesheet",
      { nodeName: 'STYLE' },
    ]);
    report('error', ['THREE.WebGPURenderer: WebGPU is not available, running under WebGL2 backend.']);
    report('warning', ['THREE.WebGPURenderer: WebGPU Device Lost:']);
    expect(sent).toEqual([
      'error THREE.WebGPURenderer: WebGPU is not available, running under WebGL2 backend.',
      'warning THREE.WebGPURenderer: WebGPU Device Lost:',
    ]);
  });
  it('report a known warning that carries something unexpected', () => {
    const sent: string[] = [];
    const report = consoleReporter(({ title }) => sent.push(title));
    report('warning', ["Cannot get CSS styles from text's parentNode.", new TypeError('unexpected failure')]);
    report('warning', ['sql.js: the asm.js build is deprecated. And something else broke']);
    report('warning', [
      "Cannot get CSS styles from text's parentNode. Error: SecurityError: blocked",
      new TypeError('second failure'),
    ]);
    report('warning', ['THREE.WebGPURenderer: WebGPU is not available, running under WebGL2 backend.', 'and more']);
    const sqlWarning =
      'sql.js: the asm.js build is deprecated. Use sql-wasm-inline.js (worker.sql-wasm-inline.js for workers) for a single JavaScript file with embedded WebAssembly. WebAssembly support is required. If you cannot migrate, please tell us at https://github.com/sql-js/sql.js/issues/635.';
    report('warning', [sqlWarning, new TypeError('sql failure')]);
    report('warning', [
      '%cPlease use state.renderer instead. state.gl is deprecated and will be removed in future versions.\n\nFor backwards compatibility, state.gl currently maps to state.renderer, but this may cause issues with libraries expecting WebGLRenderer.\n\nAccessed from:\n    at AuthoredBoard',
      'font-weight: bold;',
      new TypeError('renderer failure'),
    ]);
    report('warning', [
      'THREE.WebGPURenderer: WebGPU is not available, running under WebGL2 backend.',
      new TypeError('backend failure'),
    ]);
    expect(sent).toEqual([
      "Cannot get CSS styles from text's parentNode. TypeError: unexpected failure",
      'sql.js: the asm.js build is deprecated. And something else broke',
      "Cannot get CSS styles from text's parentNode. Error: SecurityError: blocked TypeError: second failure",
      'THREE.WebGPURenderer: WebGPU is not available, running under WebGL2 backend. and more',
      `${sqlWarning} TypeError: sql failure`.slice(0, 200),
      '%cPlease use state.renderer instead. state.gl is deprecated and will be removed in future versions.',
      'THREE.WebGPURenderer: WebGPU is not available, running under WebGL2 backend. TypeError: backend failure',
    ]);
  });
  it('hold a chunk failure the tab is reloading for, and report it only if the page is still here after the reload window', () => {
    vi.useFakeTimers();
    try {
      let reloading = true;
      const missing = new TypeError(
        'Failed to fetch dynamically imported module: https://dune.zone/public/route-AbC123.js'
      );
      const sent: string[] = [];
      const report = consoleReporter(({ title }) => sent.push(title), {
        isReloading: () => reloading,
        windowMs: 30_000,
      });
      report('error', [missing]);
      expect(sent).toEqual([]);
      reloading = false;
      vi.advanceTimersByTime(29_999);
      expect(sent).toEqual([]);
      vi.advanceTimersByTime(1);
      expect(sent).toEqual([`TypeError: ${missing.message}`]);
    } finally {
      vi.useRealTimers();
    }
  });
  it('file every page file that failed to load under one problem, whichever file it was', () => {
    const keys: string[] = [];
    const report = consoleReporter(({ key }) => keys.push(key));
    for (const file of ['_rulebookSlug-B8rvx0Eg.js', 'route-CGQ5YYLp.js']) {
      report('error', [new TypeError(`Failed to fetch dynamically imported module: https://dune.zone/public/${file}`)]);
    }
    expect(keys).toEqual(['error\nTypeError: Failed to fetch dynamically imported module: https://dune.zone/public/*']);
  });
  it('add why the reload did not help to a chunk failure, and nothing to other errors', () => {
    const facts: unknown[] = [];
    const report = consoleReporter(({ facts: added }) => facts.push(added), {
      isReloading: () => false,
      windowMs: 30_000,
      outcome: () => 'repeated',
    });
    report('error', [
      new TypeError('Failed to fetch dynamically imported module: https://dune.zone/public/route-AbC123.js'),
    ]);
    report('error', [new TypeError('Failed to fetch')]);
    expect(facts[0]).toMatchObject({ reload: 'repeated', online: expect.any(Boolean), browser: expect.any(String) });
    expect(facts[1]).toBeUndefined();
  });
  it('name the browser by family and major version only', () => {
    const agents: [string, string][] = [
      [
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
        'Chrome 143',
      ],
      [
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0',
        'Edge 143',
      ],
      ['Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0', 'Firefox 146'],
      [
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1',
        'Safari 18',
      ],
      ['curl/8.0', 'other'],
    ];
    try {
      for (const [userAgent, browser] of agents) {
        vi.stubGlobal('navigator', { onLine: true, userAgent });
        const facts: unknown[] = [];
        consoleReporter(({ facts: added }) => facts.push(added))('error', [
          new TypeError('Failed to fetch dynamically imported module: https://dune.zone/public/route-AbC123.js'),
        ]);
        expect(facts[0]).toMatchObject({ browser });
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });
  const repeatFailure = new TypeError(
    'Failed to fetch dynamically imported module: https://dune.zone/public/_slug-AbC123.js'
  );
  const guardedReload = { isReloading: () => false, windowMs: 30_000, outcome: () => 'guarded' };
  it.each([
    ['the server lacks the file', () => Promise.resolve(new Response(null, { status: 404 })), 1],
    ['the file loads', () => Promise.resolve(new Response(null, { status: 200 })), 0],
    ['the server cannot be reached', () => Promise.reject(new TypeError('Failed to fetch')), 0],
  ])('report a chunk failure that returns right after the reload when %s: %i reports', async (_, answer, reports) => {
    const asked: string[] = [];
    const sent: string[] = [];
    try {
      vi.stubGlobal('fetch', (address: string, init: RequestInit) => {
        asked.push(`${init.method} ${init.cache} ${address}`);
        return answer();
      });
      const report = consoleReporter(({ title }) => sent.push(title), guardedReload);
      report('error', [repeatFailure]);
      report('error', [repeatFailure]);
      await vi.waitFor(() => expect(asked).toEqual(['HEAD no-store https://dune.zone/public/_slug-AbC123.js']));
      await new Promise((settle) => setTimeout(settle, 0));
      expect(sent).toEqual(Array(reports).fill(`TypeError: ${repeatFailure.message}`));
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it('check each file of a repeat failure, so a file that loads does not hide one that is missing', async () => {
    const loads = new TypeError(
      'Failed to fetch dynamically imported module: https://dune.zone/public/route-AbC123.js'
    );
    const missing = new TypeError(
      'Failed to fetch dynamically imported module: https://dune.zone/public/route-XyZ789.js'
    );
    const sent: string[] = [];
    try {
      vi.stubGlobal('fetch', (address: string) =>
        Promise.resolve(new Response(null, { status: address.includes('XyZ789') ? 404 : 200 }))
      );
      const report = consoleReporter(({ title }) => sent.push(title), guardedReload);
      report('error', [loads]);
      report('error', [missing]);
      await vi.waitFor(() => expect(sent).toEqual([`TypeError: ${missing.message}`]));
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it('report a stylesheet failure right after the reload when it names no file to check', async () => {
    const reload = { isReloading: () => false, windowMs: 30_000, outcome: () => 'guarded' };
    const sent: string[] = [];
    consoleReporter(({ title }) => sent.push(title), reload)('error', [new Error('Unable to preload CSS')]);
    await vi.waitFor(() => expect(sent).toEqual(['Error: Unable to preload CSS']));
  });
  it('report a chunk failure at once when the tab is not reloading for it', () => {
    const missing = new TypeError(
      'Failed to fetch dynamically imported module: https://dune.zone/public/route-AbC123.js'
    );
    const sent: string[] = [];
    consoleReporter(({ title }) => sent.push(title), { isReloading: () => false, windowMs: 30_000 })('error', [
      missing,
    ]);
    expect(sent).toEqual([`TypeError: ${missing.message}`]);
  });
  it('still report other errors while the tab reloads, and the same words logged as plain text', () => {
    const sent: string[] = [];
    const report = consoleReporter(({ title }) => sent.push(title), { isReloading: () => true, windowMs: 30_000 });
    report('error', [new TypeError('Failed to fetch')]);
    report('error', ['Failed to fetch dynamically imported module: https://dune.zone/public/route-AbC123.js']);
    expect(sent).toEqual([
      'TypeError: Failed to fetch',
      'Failed to fetch dynamically imported module: https://dune.zone/public/route-AbC123.js',
    ]);
  });
  it(`stop after ${PROBLEMS_PER_PAGE} kinds on one page`, () => {
    const sent: string[] = [];
    const report = consoleReporter(({ title }) => sent.push(title));
    for (let kind = 0; kind < PROBLEMS_PER_PAGE * 2; kind++) {
      report('warning', [`problem ${String.fromCharCode(97 + kind)}`]);
    }
    expect(sent).toHaveLength(PROBLEMS_PER_PAGE);
  });
});
