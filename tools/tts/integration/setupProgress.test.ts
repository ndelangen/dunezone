/* Ported from test-setup-progress.py: the starter with a slow host, delayed UI and repeated guest inputs. */
import { afterEach, beforeEach, describe, expect, test } from 'vite-plus/test';

import { parseXml } from './auction';
import type { Data } from './fakeTable';
import { createTestSession, responses } from './session';
import type { TestSession } from './session';
import { chooseSetupOption, openSetupOptions } from './setupOptions';

let s: TestSession;
let data: Data;
let changes: Record<string, string>;
let mounts: number;
let progress: Data;
let prompt: Data;

const xml = () => s.ui.xml ?? '';

/* A starter whose UI counts mounts, records changes and refuses them while it is still loading. */
function starter() {
  data = responses();
  s = createTestSession(data);
  const g = s.game;
  g.Time = { delta_time: 1 / 60 };
  changes = {};
  mounts = 0;
  const ui = g.UI as Data;
  const mount = ui.setXml;
  ui.setXml = (markup: string, assets?: unknown) => {
    mounts += 1;
    mount(markup, assets);
  };
  ui.setValue = (id: string, text: string) => {
    if (ui.loading) {
      throw new Error('The UI is still loading.');
    }
    changes[id] = text;
  };
  ui.setAttribute = (id: string, key: string, value: string) => {
    if (ui.loading) {
      throw new Error('The UI is still loading.');
    }
    changes[`${id}.${key}`] = value;
  };
  g.Player.Red.seated = true;
  s.start();
  ({ SetupProgress: progress, Prompt: prompt } = s.modules());
  return g;
}

function tick(frames: number) {
  for (let i = 0; i < frames; i += 1) {
    s.game.onUpdate();
  }
}

afterEach(() => {
  s.uninstall();
});

describe('catalogue startup', () => {
  const CATALOGUE = 'https://dune.zone/api/tts/v1/catalogue.json';
  const RETRY = 'dz:welcome:coin:0';
  const OPTIONS = 'dz:welcome:options';
  let requests: [string, Data, (request: Data) => void][];

  beforeEach(() => {
    const g = starter();
    requests = [];
    g.WebRequest.get = (url: string, callback: (request: Data) => void) => {
      const request: Data = { download_progress: 0 };
      requests.push([url, request, callback]);
      return request;
    };
  });

  const tableText = () =>
    s
      .objects()
      .filter((piece) => piece.getGMNotes() === 'dz:welcome:desk' && piece.data.Text)
      .map((piece) => piece.data.Text.Text as string)
      .join(' ')
      .toLowerCase();

  function field(key: string) {
    const node = [...parseXml(xml()).querySelectorAll('*')].find((element) => element.getAttribute('id') === key);
    return changes[key] || node?.textContent || '';
  }

  function expectWaiting() {
    const text = tableText();
    for (const word of ['host', 'allow', 'dune.zone', 'rulesets']) {
      expect(text).toContain(word);
    }
    expect(s.objects().map((obj) => obj.getGMNotes())).not.toContain(RETRY);
  }

  function complete(code = 200) {
    const [, request, callback] = requests.at(-1)!;
    request.response_code = code;
    request.is_error = code === 0;
    if (code === 200) {
      request.text = JSON.stringify(data.catalogue);
    }
    callback(request);
  }

  function expectBook(index: number) {
    const book = s.find(`dz:welcome:book:${index}`);
    expect(book.interactable).not.toBe(false);
    expect(book.getLock()).toBeFalsy();
  }

  const urls = () => requests.map(([url]) => url);

  test('an unseated host sees the hint before the first request', () => {
    const g = s.game;
    const notices: string[] = [];
    g.printToAll = (text: string) => notices.push(text);
    g.Player.White.seated = false;
    g.onLoad('');
    s.flush(1);
    tick(1);
    expect(requests).toHaveLength(0);
    expect(field('setupHeading')).toBe('HOST APPROVAL');
    expect(field('setupStage')).toBe('Allow dune.zone if asked');
    s.flush(1);
    expect(requests).toHaveLength(1);
    expect(notices).toEqual([]);
  });

  test('wait for host access, then show the download progress', () => {
    const g = s.game;
    const notices: [number, string][] = [];
    g.printToAll = (text: string) => notices.push([requests.length, text]);
    g.UI.loading = true;
    g.onLoad('');
    expectWaiting();
    expect(requests).toHaveLength(0);
    s.flush(2);
    tick(60);
    expectWaiting();
    expect(mounts).toBe(0);
    expect(notices).toHaveLength(1);
    expect(notices[0][0]).toBe(0);
    expect(notices[0][1]).toContain('host must allow web requests to dune.zone');
    expect(urls()).toEqual([CATALOGUE + '?files=1']);
    g.UI.loading = false;
    tick(30);
    expect(field('setupStage')).toBe('Allow dune.zone if asked');
    expect(field('setupCount')).toBe('');
    requests[0][1].download_progress = 0.46;
    tick(30);
    expect(field('setupHeading')).toBe('TABLE SETUP');
    expect(field('setupStage')).toBe('Loading rulesets');
    expect(field('setupCount')).toBe('46%');
    expect(changes['setupFill.width']).toBe('149');
    expect(tableText()).not.toContain('allow');
    requests[0][1].download_progress = 1;
    tick(30);
    expect(field('setupCount')).toBe('100%');
    expect(changes['setupFill.width']).toBe('324');
    complete();
    s.flush();
    tick(60);
    expect(g.Time.time).toBeUndefined();
    expectBook(1);
    expect(xml()).toBe('');
  });

  test('a response without a download fraction retires the access instructions', () => {
    s.game.onLoad('');
    s.flush(2);
    const [, request] = requests[0];
    request.download_progress = undefined;
    tick(30);
    expectWaiting();
    request.response_code = 200;
    tick(30);
    expect(field('setupStage')).toBe('Loading rulesets');
    expect(field('setupCount')).toBe('');
    expect(tableText()).not.toContain('allow');
    complete();
    s.flush();
    tick(60);
    expectBook(1);
    expect(xml()).toBe('');
  });

  test('the fallback tracks the new request without repeating the access hint', () => {
    s.game.onLoad('');
    s.flush(2);
    complete(503);
    expect(requests[1][0]).toBe(CATALOGUE);
    tick(30);
    expect(tableText()).not.toContain('allow');
    expect(field('setupStage')).toBe('Loading rulesets');
    requests[1][1].download_progress = 0.75;
    tick(30);
    expect(field('setupCount')).toBe('75%');
    complete();
    tick(1);
    expectBook(1);
    expect(s.find('dz:welcome:book:1').getName()).toBe('KISS');
    expect(xml()).toBe('');
  });

  test('the count includes only books that have landed, then the panel clears', () => {
    const g = s.game;
    data.catalogue.rulesets = Array.from({ length: 8 }, (_, i) => ({
      id: String(i + 1),
      slug: `rule-${i + 1}`,
      name: `Rule ${i + 1}`,
      ready: true,
    }));
    g.onLoad('');
    s.flush(2);
    tick(30);
    g.Time.time = 0;
    complete();
    const books = Array.from({ length: 8 }, (_, i) => s.find(`dz:welcome:book:${i + 1}`));
    const counts: string[] = [];
    for (let frame = 1; frame < 75; frame += 1) {
      g.Time.time = frame / 60;
      s.flush(1);
      tick(1);
      if (!xml() || field('setupStage') !== 'Setting out rulesets') {
        continue;
      }
      const count = field('setupCount');
      if (counts.length === 0 || count !== counts.at(-1)) {
        expect(count).toBe(`${books.filter((b) => !b.getLock()).length} / 8`);
        counts.push(count);
      }
    }
    expect(counts.length).toBeGreaterThan(1);
    expect(xml()).toBe('');
    expect(mounts).toBe(2);
  });

  test('choosing an early arrival gathers the covers and a failed request restores the whole page', () => {
    const g = s.game;
    data.catalogue.rulesets = Array.from({ length: 8 }, (_, i) => ({
      id: String(i + 1),
      slug: `rule-${i + 1}`,
      name: `Rule ${i + 1}`,
      ready: true,
    }));
    g.onLoad('');
    s.flush(2);
    g.Time.time = 0;
    complete();
    const step = (frames: number) => {
      for (let i = 0; i < frames; i++) {
        g.Time.time += 1 / 60;
        s.flush(1);
        tick(1);
      }
    };
    step(30);
    const chosen = s.find('dz:welcome:book:1');
    const origin = chosen.getPosition();
    const other = s.find('dz:welcome:book:2');
    const last = s.find('dz:welcome:book:8');
    expect(chosen.getLock()).toBe(false);
    s.flip(chosen, 0);
    s.find(OPTIONS).destruct();
    step(15);
    expect(chosen.getPosition().y).toBeGreaterThan(origin.y);
    expect(other.getScale().x).toBeLessThan(1);
    expect(last.getPosition().y).toBeLessThan(0);
    step(45);
    expect(chosen.getPosition().x).toBeCloseTo(0);
    expect(other.hidden).toContain('Grey');
    expect(chosen.interactable).toBe(false);
    complete(503);
    expect(urls().at(-1)).toMatch(/rulesets\/1\.json$/);
    complete(503);
    step(20);
    expect(chosen.getPosition()).toEqual(origin);
    for (const book of [chosen, other, last]) {
      expect(book.getScale().x).toBe(1);
      expect(book.getPosition().y).toBeGreaterThan(0);
      expect(book.hidden ?? []).toHaveLength(0);
      expect(book.getLock()).toBe(false);
      expect(book.interactable).toBe(true);
    }
    openSetupOptions(s, 'welcome', 'Red');
    chooseSetupOption(s, 'sheets', 'Red');
    chooseSetupOption(s, 'confirm', 'Red');
    expect(s.state().showFactionSheets).toBe(false);
  });

  test.each(['', JSON.stringify({ stage: 'draft', rule: 'missing', showFactionSheets: true })])(
    'a catalogue retry keeps the guest choice for faction sheets with save %s',
    (saved) => {
      s.game.onLoad(saved);
      s.flush(2);
      data.catalogue.rulesets[0].ready = false;
      complete();
      openSetupOptions(s, 'welcome', 'Red');
      chooseSetupOption(s, 'sheets', 'Red');
      chooseSetupOption(s, 'confirm', 'Red');
      expect(s.state().showFactionSheets).toBe(false);
      s.flip(s.find(RETRY));
      s.flush(2);
      data.catalogue.rulesets[0].ready = true;
      complete();
      expectBook(1);
      expect(s.state().showFactionSheets).toBe(false);
    }
  );

  test('both ruleset filter choices survive a reload while a trade waits for its missing ruleset', () => {
    const saved = { stage: 'swap', count: 2, rule: 'missing', page: 2, picks: [{ seat: 1, id: 'a'.repeat(32) }] };
    data.catalogue.rulesets[0].ready = false;
    s.load(JSON.stringify(saved));
    complete();
    const options = openSetupOptions(s, 'welcome', 'Red');
    expect(options.querySelector('[id^="setupOption_more_"]')).toBeNull();
    expect(options.querySelector('[id^="setupOption_fewer_"]')).toBeNull();
    chooseSetupOption(s, 'scope', 'Red');
    expect(s.state()).toEqual(saved);
    chooseSetupOption(s, 'confirm', 'Red');
    expect(s.state()).toEqual({ ...saved, allRulesets: true });

    s.load(s.save());
    complete();
    expectBook(1);
    openSetupOptions(s, 'welcome');
    chooseSetupOption(s, 'scope');
    chooseSetupOption(s, 'confirm');
    expect(s.state()).toEqual(saved);
  });

  test('an empty catalogue offers a retry instead of an empty table', () => {
    s.game.onLoad('');
    s.flush(2);
    const rulesets = data.catalogue.rulesets;
    data.catalogue.rulesets = [];
    complete();
    tick(45);
    const retry = s.find(RETRY);
    expect(retry.interactable).toBe(true);
    s.flip(retry);
    data.catalogue.rulesets = rulesets;
    complete();
    s.flush();
    tick(60);
    expectBook(1);
  });

  test('a failed connection offers one retry and preserves the saved page', () => {
    const g = s.game;
    const saved = { stage: 'welcome', count: 2, page: 2 };
    data.catalogue.rulesets = Array.from({ length: 9 }, (_, i) => ({
      id: String(i + 1),
      slug: `rule-${i + 1}`,
      name: `Rule ${i + 1}`,
      ready: true,
    }));
    g.onLoad(JSON.stringify(saved));
    s.flush(2);
    expect(s.state()).toEqual(saved);
    complete(0);
    tick(45);
    expect(urls()).toEqual([CATALOGUE + '?files=1', CATALOGUE]);
    expect(field('setupStage')).toBe('Allow dune.zone if asked');
    expectWaiting();
    complete(0);
    expect(s.state()).toEqual(saved);
    expect(xml()).toBe('');
    const coin = s.find(RETRY);
    expect(coin.interactable).toBeTruthy();
    s.flip(coin);
    s.rotate(coin, 0, true, 'Red');
    expect(requests).toHaveLength(3);
    expectWaiting();
    complete();
    s.flush();
    tick(60);
    expect(s.state().page).toBe(2);
    expectBook(9);
    expect(xml()).toBe('');
  });
});

describe('setup progress', () => {
  beforeEach(() => {
    starter().onLoad('');
    s.flush();
  });

  test.each([false, true])('fast loads are skipped and private prompts stay intact (replace: %s)', (replace) => {
    progress.stage('Loading factions');
    tick(12);
    progress.clear();
    tick(60);
    expect(mounts).toBe(0);
    const secret = '<Panel id="private" visibility="Red"/>';
    prompt.clear();
    if (!replace) {
      prompt.mount(secret);
    }
    progress.stage('Setting out pieces', 0, 9);
    tick(25);
    if (replace) {
      prompt.mount(secret);
    }
    tick(60);
    progress.clear();
    expect(xml()).toContain('visibility="Red"');
  });

  test('the progress resumes after a private prompt closes', () => {
    progress.stage('Loading decks', 0, 3);
    tick(30);
    prompt.mount('<Panel id="private" visibility="Red"/>');
    progress.stage('Loading decks', 2, 3);
    tick(30);
    expect(xml()).toContain('visibility="Red"');
    prompt.clear();
    tick(30);
    expect(xml()).toContain('2 / 3');
  });

  test('one click-through panel and coalesced updates', () => {
    const g = s.game;
    g.UI.loading = true;
    progress.stage('Checking board skin');
    tick(60);
    expect(mounts).toBe(0);
    g.UI.loading = false;
    tick(1);
    for (const node of parseXml(xml()).querySelectorAll('root *')) {
      expect(node.getAttribute('raycastTarget')).toBe('false');
      expect(node.getAttribute('visibility')).toBeNull();
    }
    expect(xml()).toContain('0:01');
    expect(xml()).not.toContain('%');
    for (let i = 1; i < 7; i += 1) {
      progress.stage('Loading decks', i, 8);
      tick(1);
    }
    expect(Object.keys(changes)).toHaveLength(0);
    g.UI.loading = true;
    tick(60);
    g.UI.loading = false;
    tick(1);
    expect(changes.setupCount).toBe('6 / 8');
    expect(changes['setupFill.width']).toBe('243');
    expect(mounts).toBe(1);
    progress.clear();
    tick(60);
    expect(xml()).toBe('');
    expect(mounts).toBe(2);
  });

  test.each([
    ['missing publication', 404, {}],
    ['missing ruleset', 200, { ruleset: undefined }],
    ['empty faction list', 200, { factions: [] }],
    ['empty faction object', 200, { factions: {} }],
    ['invalid faction list', 200, { factions: 42 }],
    [
      'invalid early faction',
      200,
      { factions: [false], draftReady: true, fileSnapshot: 'b'.repeat(64), nextFilePage: 2 },
    ],
    ['invalid slot asset', 200, { slots: [{ slot: 'traitors', asset: false }] }],
    ['invalid linked flag', 200, { factions: [{ id: 'a', slug: 'a', name: 'Amber', linked: 'no' }] }],
    ['missing primary factions', 200, { factions: undefined }],
    ['invalid artwork map', 200, { files: 42, draftReady: true, fileSnapshot: 'b'.repeat(64), nextFilePage: 2 }],
    ['artwork list', 200, { files: ['/published/example.jpg'] }],
    ['invalid snapshot', 200, { nextFilePage: 2, fileSnapshot: 'broken' }],
    ['invalid artwork URL', 200, { files: { '/back.jpg': true } }],
    ['invalid readiness flag', 200, { draftReady: 'yes' }],
    ['missing slots', 200, { slots: undefined }],
    ['missing board asset', 200, { board: {} }],
  ] as const)('a guest can retry after %s', (_reason, code, changes) => {
    const g = s.game;
    const original = g.WebRequest.get;
    const pending: ((response: Data) => void)[] = [];
    g.WebRequest.get = (_url: string, callback: (response: Data) => void) => pending.push(callback);
    const book = s.find('dz:welcome:book:1');
    s.flip(book);
    tick(60);
    expect(xml()).toContain('Loading factions');
    expect(book.interactable).toBeFalsy();
    s.rotate(book, 0, true, 'Red');
    expect(pending).toHaveLength(1);
    pending[0]({ response_code: code, text: JSON.stringify({ ...data['rulesets/r'], ...changes }) });
    expect(s.session().session.state.rules).toBeUndefined();
    expect(book.interactable).toBeTruthy();
    expect(xml()).toBe('');
    g.WebRequest.get = original;
    s.rotate(book, 0, true, 'Red');
    tick(60);
    expect(s.find('dz:draft:crest:1').interactable).toBeTruthy();
    expect(xml()).toBe('');
  });

  /* The ruleset's last crest arrives on a second file page, which the test releases. */
  function splitRuleset(alias = false) {
    const g = s.game;
    const ruleset = data['rulesets/r'];
    const rows = ruleset.factions as Data[];
    rows.at(-1)!.token = '/published/faction-tokens/Jade/token.jpg';
    if (alias) {
      rows.at(-1)!.name = 'Amber';
    }
    const files = Object.fromEntries(
      rows.slice(0, -1).map((row) => [row.token, '/published/files/' + 'a'.repeat(64) + '.jpg'])
    );
    const snapshot = 'b'.repeat(64);
    Object.assign(ruleset, { files, nextFilePage: 2, fileSnapshot: snapshot, draftReady: true });
    const read = g.WebRequest.get;
    const pending: ((response: Data) => void)[] = [];
    g.WebRequest.get = (url: string, callback: (response: Data) => void) => {
      if (url.endsWith('?files=2&snapshot=' + snapshot)) {
        pending.push(callback);
      } else {
        read(url, callback);
      }
    };
    s.flip(s.find('dz:welcome:book:1'));
    expect(pending).toHaveLength(1);
    const path = '/published/files/' + 'c'.repeat(64) + '.jpg';
    const page = { fileSnapshot: snapshot, files: { [rows.at(-1)!.token]: path } };
    return [pending[0], { response_code: 200, text: JSON.stringify(page) }, 'https://dune.zone' + path] as const;
  }

  test('a guest can pick before hidden crests arrive, and search uses their pinned art', () => {
    const g = s.game;
    const [finish, page, url] = splitRuleset();
    s.rotate(s.find('dz:draft:crest:1'), 0, true, 'Red');
    g.onChat('!find Jade', g.Player.Red);
    expect(s.find('dz:draft:status').data.Text.Text).toContain('Loading more factions');
    finish(page);
    s.flush();
    expect(s.find('dz:draft:crest:1').data.CustomImage.ImageURL).toBe(url);
    const saved = s.state();
    expect(saved.search).toBe('Jade');
    expect((saved.draft as Data[]).filter((row) => row.enabled)).toHaveLength(1);
  });

  test('a late page cannot reopen a discarded draft', () => {
    const [finish, page] = splitRuleset();
    s.game.onChat('!find Jade', s.game.Player.Red);
    openSetupOptions(s, 'draft');
    chooseSetupOption(s, 'rulesets');
    chooseSetupOption(s, 'confirm');
    finish(page);
    s.flush();
    expect(s.state().stage).toBe('welcome');
  });

  test('an alias in a visible family keeps the full load path', () => {
    const [finish, page] = splitRuleset(true);
    expect(s.state().stage).toBe('welcome');
    finish(page);
    s.flush();
    expect(s.state().stage).toBe('draft');
  });
});
