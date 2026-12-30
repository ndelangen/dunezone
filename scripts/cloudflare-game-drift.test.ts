import { expect, test } from 'vite-plus/test';

import { checkGameWorkerLiveDrift } from './cloudflare-live-drift';

const namespaceId = '1234567890abcdef1234567890abcdef';
const bugReportNamespaceId = 'c'.repeat(32);
const biddingNamespaceId = 'b'.repeat(32);
const gitSha = '0123456789abcdef0123456789abcdef01234567';

type GameApiOptions = {
  sqlite?: boolean;
  biddingSqlite?: boolean;
  biddingBinding?: boolean;
  biddingNamespace?: boolean;
  biddingNamespaceId?: string;
  biddingOwner?: string;
  biddingClass?: string;
  duplicateBidding?: boolean;
  route?: boolean;
  public?: boolean;
  extraBinding?: boolean;
  namespaceId?: string;
  owner?: string;
  namespacePages?: number;
  namespaceResultInfo?: Record<string, unknown> | ((page: number) => Record<string, unknown>);
  bindingName?: unknown;
  flags?: readonly unknown[];
  alertRelay?: boolean;
  alertEmail?: boolean;
  alertEmailType?: string;
  videoAlertType?: string;
  secretName?: string;
};

function gameSettings(options: GameApiOptions) {
  return {
    bindings: [
      { name: options.bindingName ?? 'GAME_ROOMS', type: 'durable_object_namespace', namespace_id: namespaceId },
      {
        name: 'BUG_REPORTS',
        type: 'durable_object_namespace',
        namespace_id: bugReportNamespaceId,
        class_name: 'BugReports',
      },
      ...(options.biddingBinding === false
        ? []
        : [
            {
              name: 'BIDDING_TABLES',
              type: 'durable_object_namespace',
              namespace_id: biddingNamespaceId,
              class_name: options.biddingClass ?? 'BiddingTable',
            },
          ]),
      { name: 'BUG_REPORT_STATES', type: 'r2_bucket', bucket_name: 'dunezone-bug-report-states' },
      { name: 'CF_VERSION_METADATA', type: 'version_metadata' },
      { name: 'CONVEX_URL', type: 'plain_text', text: 'https://exuberant-finch-263.eu-west-1.convex.cloud' },
      { name: 'APPLICATION_ORIGIN', type: 'plain_text', text: 'https://dune.zone' },
      { name: 'GIT_SHA', type: 'plain_text', text: gitSha },
      ...(options.extraBinding ? [{ name: 'EXTRA_SECRET', type: 'secret_text' }] : []),
      ...(options.alertEmail === false ? [] : [{ name: 'ALERT_EMAIL', type: options.alertEmailType ?? 'send_email' }]),
      ...(options.alertRelay ? [{ name: 'ALERT_EMAIL_TO', type: 'secret_text' }] : []),
      ...(options.videoAlertType ? [{ name: 'VIDEO_ALERT_SECRET_SHA256', type: options.videoAlertType }] : []),
    ],
    compatibility_date: '2026-08-11',
    compatibility_flags: options.flags ?? ['nodejs_compat'],
    limits: { cpu_ms: 30_000 },
  };
}

function namespacePage(url: URL, options: GameApiOptions) {
  const page = Number(url.searchParams.get('page'));
  const lastPage = options.namespacePages ?? 1;
  const game = {
    id: options.namespaceId ?? namespaceId,
    class: 'GameRoom',
    script: options.owner ?? 'dunezone-game',
    use_sqlite: options.sqlite ?? true,
  };
  const bidding = {
    id: options.biddingNamespaceId ?? biddingNamespaceId,
    class: 'BiddingTable',
    script: options.biddingOwner ?? 'dunezone-game',
    use_sqlite: options.biddingSqlite ?? true,
  };
  return [
    ...(page === 1
      ? [{ id: bugReportNamespaceId, class: 'BugReports', script: 'dunezone-game', use_sqlite: true }]
      : []),
    ...(page === lastPage ? [game] : []),
    ...(page === 1 && options.biddingNamespace !== false ? [bidding] : []),
    ...(page === 1 && options.duplicateBidding ? [{ ...bidding, id: 'd'.repeat(32) }] : []),
  ];
}

function gameApi(options: GameApiOptions = {}) {
  const requests: string[] = [];
  const authorization: Array<string | null> = [];
  return {
    requests,
    authorization,
    fetcher: async (input: string | URL | Request, init?: RequestInit) => {
      const url = new URL(input instanceof Request ? input.url : input);
      requests.push(`${init?.method ?? 'GET'} ${url.pathname}`);
      authorization.push(new Headers(init?.headers).get('Authorization'));
      const responses: Record<string, () => unknown> = {
        settings: () => gameSettings(options),
        secrets: () =>
          options.videoAlertType
            ? [{ name: 'VIDEO_ALERT_SECRET_SHA256', type: 'secret_text' }]
            : options.secretName
              ? [{ name: options.secretName, type: 'secret_text' }]
              : options.alertRelay
                ? [{ name: 'ALERT_EMAIL_TO', type: 'secret_text' }]
                : [],
        domains: () => [],
        routes: () => (options.route ? [{ pattern: 'other.example/*' }] : []),
        schedules: () => ({ schedules: [] }),
        subdomain: () => ({ enabled: options.public ?? false, previews_enabled: false }),
        namespaces: () => namespacePage(url, options),
      };
      const answer = responses[url.pathname.split('/').at(-1)!];
      if (!answer) {
        throw new Error(`Unexpected API request: ${url.pathname}`);
      }
      return Response.json({
        success: true,
        result: answer(),
        result_info:
          typeof options.namespaceResultInfo === 'function'
            ? options.namespaceResultInfo(Number(url.searchParams.get('page')))
            : (options.namespaceResultInfo ?? { total_pages: options.namespacePages ?? 1 }),
      });
    },
  };
}

test('the game audit verifies every bound SQLite namespace and all external ingress with authenticated GETs', async () => {
  const api = gameApi();
  await expect(
    checkGameWorkerLiveDrift({
      accountId: namespaceId,
      apiToken: 'read-only-test-token',
      fetcher: api.fetcher,
    })
  ).resolves.toEqual({
    worker: 'dunezone-game',
    namespaceId,
    bugReportNamespaceId,
    biddingNamespaceId,
    bindingCount: 9,
  });
  expect(api.requests).toHaveLength(7);
  expect(api.requests.every((request) => request.startsWith('GET '))).toBe(true);
  expect(api.authorization.every((value) => value === 'Bearer read-only-test-token')).toBe(true);
  expect(api.requests).toContain(
    `GET /client/v4/accounts/${namespaceId}/workers/services/dunezone-game/environments/production/routes`
  );
});

test.each([
  [{ sqlite: false }, /SQLite/],
  [{ biddingSqlite: false }, /BiddingTable SQLite/],
  [{ biddingBinding: false }, /bindings/],
  [{ biddingNamespace: false }, /owned BiddingTable/],
  [{ biddingNamespaceId: namespaceId }, /BiddingTable SQLite/],
  [{ biddingOwner: 'other-worker' }, /owned BiddingTable/],
  [{ biddingClass: 'GameRoom' }, /class_name/],
  [{ duplicateBidding: true }, /owned BiddingTable/],
  [{ route: true }, /routes/],
  [{ public: true }, /workers.dev/],
  [{ extraBinding: true }, /bindings/],
  [{ namespaceId: 'a'.repeat(32) }, /namespace/],
  [{ owner: 'other-worker' }, /owned/],
  [{ bindingName: {} }, /only strings/],
  [{ flags: [{}] }, /only strings/],
  [{ alertRelay: true, alertEmailType: 'secret_text' }, /ALERT_EMAIL binding type/],
  [{ videoAlertType: 'json' }, /VIDEO_ALERT_SECRET_SHA256 binding type/],
  [{ alertEmail: false }, /bindings/],
  [{ alertEmail: false, alertRelay: true }, /bindings/],
  [{ secretName: 'OTHER_SECRET' }, /secrets/],
] as const)('the game audit refuses live contract drift %j', async (options, error) => {
  const api = gameApi(options);
  await expect(
    checkGameWorkerLiveDrift({
      accountId: namespaceId,
      apiToken: 'read-only-test-token',
      fetcher: api.fetcher,
    })
  ).rejects.toThrow(error);
});

test('the game audit accepts the alert relay binding and its one recipient secret', async () => {
  const api = gameApi({ alertRelay: true });
  await expect(
    checkGameWorkerLiveDrift({
      accountId: namespaceId,
      apiToken: 'read-only-test-token',
      fetcher: api.fetcher,
    })
  ).resolves.toEqual({
    worker: 'dunezone-game',
    namespaceId,
    bugReportNamespaceId,
    biddingNamespaceId,
    bindingCount: 10,
  });
});

test('the game audit accepts the flagged-video alert secret when it is set', async () => {
  const api = gameApi({ videoAlertType: 'secret_text' });
  await expect(
    checkGameWorkerLiveDrift({ accountId: namespaceId, apiToken: 'read-only-test-token', fetcher: api.fetcher })
  ).resolves.toMatchObject({ worker: 'dunezone-game' });
});

test('the game audit reads the full namespace inventory before identifying the bound class', async () => {
  const api = gameApi({ namespacePages: 2 });
  await expect(
    checkGameWorkerLiveDrift({
      accountId: namespaceId,
      apiToken: 'read-only-test-token',
      fetcher: api.fetcher,
    })
  ).resolves.toMatchObject({ namespaceId, biddingNamespaceId });
  expect(api.requests.filter((request) => request.endsWith('/namespaces'))).toHaveLength(2);
});

test('the game audit accepts the live namespace pagination response without total_pages', async () => {
  const api = gameApi({ namespaceResultInfo: { page: 1, per_page: 1000, count: 3, total_count: 3 } });
  await expect(
    checkGameWorkerLiveDrift({ accountId: namespaceId, apiToken: 'read-only-test-token', fetcher: api.fetcher })
  ).resolves.toMatchObject({ namespaceId, biddingNamespaceId });
});

test('the game audit accepts consistent namespace totals alongside total_pages', async () => {
  const api = gameApi({ namespaceResultInfo: { total_pages: 1, page: 1, per_page: 1000, count: 3, total_count: 3 } });
  await expect(
    checkGameWorkerLiveDrift({ accountId: namespaceId, apiToken: 'read-only-test-token', fetcher: api.fetcher })
  ).resolves.toMatchObject({ namespaceId, biddingNamespaceId });
});

test.each([
  { page: 2 },
  { page: null },
  { count: 999 },
  { count: '1' },
  { per_page: 0 },
  { per_page: 1001 },
  { per_page: '1000' },
  { total_count: 'invalid' },
  { total_count: -1 },
  { total_count: null },
  { per_page: 1000, total_count: 5 },
  { per_page: 1, total_count: 2 },
])('the game audit validates supplied metadata even with total_pages %j', async (metadata) => {
  const api = gameApi({ namespaceResultInfo: { total_pages: 1, ...metadata } });
  await expect(
    checkGameWorkerLiveDrift({ accountId: namespaceId, apiToken: 'read-only-test-token', fetcher: api.fetcher })
  ).rejects.toThrow(/pagination|incomplete/);
});

test('the game audit derives every page from reported namespace totals', async () => {
  const api = gameApi({
    namespacePages: 2,
    namespaceResultInfo: (page) => ({ page, per_page: 2, count: page === 1 ? 2 : 1, total_count: 3 }),
  });
  await expect(
    checkGameWorkerLiveDrift({ accountId: namespaceId, apiToken: 'read-only-test-token', fetcher: api.fetcher })
  ).resolves.toMatchObject({ namespaceId, biddingNamespaceId });
  expect(api.requests.filter((request) => request.endsWith('/namespaces'))).toHaveLength(2);
});

test.each([
  {},
  { page: 2, per_page: 1000, count: 2, total_count: 2 },
  { page: 1, per_page: 0, count: 2, total_count: 2 },
  { page: 1, per_page: 1001, count: 2, total_count: 2 },
  { page: 1, per_page: 1000, count: 2, total_count: -1 },
  { page: 1, per_page: 1000, count: 2, total_count: '1' },
  { page: 1, per_page: 1000, count: 2, total_count: 1 },
  { page: 1, per_page: 1000, count: 1, total_count: 2 },
  { page: 1, per_page: 1000, count: 2, total_count: 2, total_pages: null },
])('the game audit refuses incomplete namespace pagination %j', async (namespaceResultInfo) => {
  const api = gameApi({ namespaceResultInfo });
  await expect(
    checkGameWorkerLiveDrift({ accountId: namespaceId, apiToken: 'read-only-test-token', fetcher: api.fetcher })
  ).rejects.toThrow(/pagination|incomplete/);
});

test.each([
  (page: number) => ({ page, per_page: 1, count: 1, total_count: page === 1 ? 3 : 2 }),
  (page: number) => ({ page, per_page: page, count: 1, total_count: 3 }),
])('the game audit rejects namespace totals or page sizes changing mid-walk', async (namespaceResultInfo) => {
  const api = gameApi({ namespacePages: 2, namespaceResultInfo });
  await expect(
    checkGameWorkerLiveDrift({ accountId: namespaceId, apiToken: 'read-only-test-token', fetcher: api.fetcher })
  ).rejects.toThrow(/pagination/);
});
