type JsonRecord = Record<string, unknown>;
type ReadClient = { get(pathname: string): Promise<{ result: unknown; resultInfo?: JsonRecord }> };
const ALERT_RECIPIENT = 'ALERT_EMAIL_TO';
const ALERT_BINDINGS = ['ALERT_EMAIL', ALERT_RECIPIENT];
const REPORT_SECRETS = [
  'BUG_REPORT_GITHUB_APP_ID',
  'BUG_REPORT_GITHUB_INSTALLATION_ID',
  'BUG_REPORT_GITHUB_PRIVATE_KEY',
];
/* The hash of the secret the backend sends with a flagged-video alert; set by hand, and the route is off without it. */
const VIDEO_ALERT_SECRET_HASH = 'VIDEO_ALERT_SECRET_SHA256';
/* Optional secrets whose binding, when present, must be a secret and nothing else. */
const SECRET_TEXTS = [VIDEO_ALERT_SECRET_HASH, ...REPORT_SECRETS];
const OPTIONAL_SECRETS = [ALERT_RECIPIENT, VIDEO_ALERT_SECRET_HASH, ...REPORT_SECRETS];

export type GameDriftReport = {
  worker: string;
  namespaceId: string;
  bugReportNamespaceId: string;
  biddingNamespaceId: string;
  bindingCount: number;
};

function record(value: unknown, label: string): JsonRecord {
  if (value === null || typeof value !== 'object') {
    throw new TypeError(`Game ${label} response is invalid`);
  }
  if (Array.isArray(value)) {
    throw new TypeError(`Game ${label} response is invalid`);
  }
  return value as JsonRecord;
}

function array(value: unknown, label: string): unknown[] {
  if (!Array.isArray(value)) {
    throw new TypeError(`Game ${label} response is invalid`);
  }
  return value;
}

function sortedStrings(value: unknown, label: string): string[] {
  return array(value, label)
    .map((item) => {
      if (typeof item !== 'string') {
        throw new TypeError(`Game ${label} must contain only strings`);
      }
      return item;
    })
    .sort((left, right) => left.localeCompare(right));
}

function exact(value: unknown, expected: unknown, label: string) {
  if (JSON.stringify(value) !== JSON.stringify(expected)) {
    throw new Error(`Game ${label} drift detected`);
  }
}

async function namespaces(client: ReadClient): Promise<JsonRecord[]> {
  const result: JsonRecord[] = [];
  let extent: ReturnType<typeof namespacePage>['extent'] | undefined;
  for (let page = 1; ; page++) {
    const response = await client.get(`/workers/durable_objects/namespaces?page=${page}&per_page=1000`);
    const inventory = namespacePage(response, page);
    extent ??= inventory.extent;
    exact(inventory.extent, extent, 'namespace pagination');
    result.push(...inventory.namespaces);
    if (page === extent.totalPages) {
      if (typeof extent.totalCount === 'number') {
        exact(result.length, extent.totalCount, 'namespace inventory count');
      }
      return result;
    }
  }
}

function namespacePage(response: Awaited<ReturnType<ReadClient['get']>>, page: number) {
  const entries = array(response.result, 'namespace inventory').map((value) => record(value, 'namespace'));
  const info = response.resultInfo;
  const totalPages = namespacePageCount(info, page, entries.length);
  return {
    namespaces: entries,
    extent: { totalPages, totalCount: info?.total_count, perPage: info?.per_page },
  };
}

function namespacePageCount(info: JsonRecord | undefined, page: number, count: number): number {
  assertNamespacePageIdentity(info, page, count);
  const perPage = namespaceInteger(info?.per_page, { minimum: 1, maximum: 1000 });
  const total = namespaceInteger(info?.total_count, { minimum: 0 });
  const totalPages = namespaceInteger(info?.total_pages, { minimum: page });
  if (perPage !== undefined && total !== undefined) {
    return completeNamespacePageCount({ page, count, perPage, total, totalPages });
  }
  if (totalPages === undefined || (perPage !== undefined && count > perPage)) {
    throw new Error('Game namespace pagination is invalid');
  }
  return totalPages;
}

function assertNamespacePageIdentity(info: JsonRecord | undefined, page: number, count: number) {
  const deriving = info?.total_pages === undefined;
  if (
    ((deriving || info?.page !== undefined) && info?.page !== page) ||
    ((deriving || info?.count !== undefined) && info?.count !== count)
  ) {
    throw new Error('Game namespace pagination is invalid');
  }
}

function namespaceInteger(
  value: unknown,
  { minimum, maximum = Number.MAX_SAFE_INTEGER }: { minimum: number; maximum?: number }
) {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < minimum || value > maximum) {
    throw new Error('Game namespace pagination is invalid');
  }
  return value;
}

function completeNamespacePageCount({
  page,
  count,
  perPage,
  total,
  totalPages,
}: {
  page: number;
  count: number;
  perPage: number;
  total: number;
  totalPages: number | undefined;
}) {
  const expectedCount = Math.min(perPage, Math.max(0, total - (page - 1) * perPage));
  if (count !== expectedCount) {
    throw new Error('Game namespace inventory is incomplete');
  }
  const derivedPages = Math.max(1, Math.ceil(total / perPage));
  if (totalPages !== undefined) {
    exact(totalPages, derivedPages, 'namespace pagination');
  }
  if (derivedPages < page) {
    throw new Error('Game namespace pagination is invalid');
  }
  return derivedPages;
}

function checkVariables(bindings: JsonRecord[], vars: JsonRecord): void {
  for (const name of ['APPLICATION_ORIGIN', 'CONVEX_URL', 'GIT_SHA']) {
    const binding = bindings.find((value) => value.name === name)!;
    checkVariable(binding, { name, expected: vars[name] });
  }
}

function checkVariable(binding: JsonRecord, variable: { name: string; expected: unknown }) {
  exact(binding.type, 'plain_text', `${variable.name} binding type`);
  if (variable.name === 'GIT_SHA') {
    if (typeof binding.text !== 'string' || !/^[0-9a-f]{40}$/u.test(binding.text)) {
      throw new Error('Game source SHA drift detected');
    }
  } else {
    exact(binding.text, variable.expected, `${variable.name} binding value`);
  }
}

function checkRoomBinding(room: JsonRecord, config: JsonRecord, className: string): string {
  exact(room.type, 'durable_object_namespace', 'Durable Object binding type');
  if (typeof room.namespace_id !== 'string' || !/^[0-9a-f]{32}$/u.test(room.namespace_id)) {
    throw new Error('Game namespace ID is invalid');
  }
  for (const [field, expected] of Object.entries({
    class_name: className,
    script_name: config.name,
    environment: 'production',
  })) {
    if (room[field] !== undefined) {
      exact(room[field], expected, `Durable Object ${field}`);
    }
  }
  return room.namespace_id;
}

function checkBindings(settings: JsonRecord, config: JsonRecord): Omit<GameDriftReport, 'worker'> {
  const bindings = array(settings.bindings, 'bindings').map((value) => record(value, 'binding'));
  const names = sortedStrings(
    bindings.map((binding) => binding.name),
    'binding names'
  );
  /*
   * The alert relay's email binding ships with every deploy, so a Worker without it has drifted and its alerts would fail silently.
   * Only the recipient secret is set by hand after the deploy, so only it may be absent.
   */
  exact(
    names.filter((name) => !OPTIONAL_SECRETS.includes(name)),
    [
      'ALERT_EMAIL',
      'APPLICATION_ORIGIN',
      'BIDDING_TABLES',
      'BUG_REPORT_STATES',
      'BUG_REPORTS',
      'CF_VERSION_METADATA',
      'CONVEX_URL',
      'GAME_ROOMS',
      'GIT_SHA',
    ],
    'bindings'
  );
  for (const binding of bindings.filter((value) => ALERT_BINDINGS.includes(value.name as string))) {
    exact(
      binding.type,
      binding.name === 'ALERT_EMAIL' ? 'send_email' : 'secret_text',
      `${binding.name as string} binding type`
    );
  }
  for (const binding of bindings.filter((value) => SECRET_TEXTS.includes(value.name as string))) {
    exact(binding.type, 'secret_text', `${binding.name as string} binding type`);
  }
  const reportBucket = bindings.find((binding) => binding.name === 'BUG_REPORT_STATES')!;
  exact(reportBucket.type, 'r2_bucket', 'bug report bucket type');
  exact(reportBucket.bucket_name, 'dunezone-bug-report-states', 'bug report bucket');
  checkVariables(bindings, record(config.vars, 'configured variables'));
  exact(
    bindings.find((binding) => binding.name === 'CF_VERSION_METADATA')!.type,
    'version_metadata',
    'version metadata'
  );
  const room = bindings.find((binding) => binding.name === 'GAME_ROOMS')!;
  const reports = bindings.find((binding) => binding.name === 'BUG_REPORTS')!;
  const bidding = bindings.find((binding) => binding.name === 'BIDDING_TABLES')!;
  return {
    namespaceId: checkRoomBinding(room, config, 'GameRoom'),
    bugReportNamespaceId: checkRoomBinding(reports, config, 'BugReports'),
    biddingNamespaceId: checkRoomBinding(bidding, config, 'BiddingTable'),
    bindingCount: bindings.length,
  };
}

function checkOwnedNamespace(
  inventory: JsonRecord[],
  binding: Pick<GameDriftReport, 'worker' | 'namespaceId'>,
  className: string
) {
  const owned = inventory.filter((namespace) => namespace.script === binding.worker && namespace.class === className);
  exact(owned.length, 1, `owned ${className} namespaces`);
  const [namespace] = owned;
  if (namespace!.id !== binding.namespaceId || namespace!.use_sqlite !== true) {
    throw new Error(`Game bound namespace must be the unique ${className} SQLite namespace owned by dunezone-game`);
  }
}

/** Proves the private Worker owns its bound SQLite namespaces before the publisher routes traffic to it. */
export async function auditGameWorker(client: ReadClient, config: JsonRecord): Promise<GameDriftReport> {
  if (config.name !== 'dunezone-game') {
    throw new Error('Game Worker name differs from the deployment contract');
  }
  const worker = config.name;
  const [settingsResult, secrets, schedules, domains, subdomain, routes, inventory] = await Promise.all([
    client.get(`/workers/scripts/${worker}/settings`),
    client.get(`/workers/scripts/${worker}/secrets`),
    client.get(`/workers/scripts/${worker}/schedules`),
    client.get(`/workers/domains?service=${worker}`),
    client.get(`/workers/scripts/${worker}/subdomain`),
    client.get(`/workers/services/${worker}/environments/production/routes?show_zonename=true`),
    namespaces(client),
  ]);
  const settings = record(settingsResult.result, 'settings');
  const binding = checkBindings(settings, config);
  exact(settings.compatibility_date, config.compatibility_date, 'compatibility date');
  exact(
    sortedStrings(settings.compatibility_flags, 'compatibility flags'),
    sortedStrings(config.compatibility_flags, 'configured flags'),
    'compatibility flags'
  );
  exact(record(settings.limits, 'limits').cpu_ms, record(config.limits, 'configured limits').cpu_ms, 'CPU limit');
  for (const secret of array(secrets.result, 'secrets')) {
    if (!OPTIONAL_SECRETS.includes(String(record(secret, 'secret').name))) {
      throw new Error('Game secrets drift detected');
    }
  }
  exact(array(record(schedules.result, 'schedules').schedules, 'schedules'), [], 'schedules');
  exact(array(domains.result, 'Custom Domains'), [], 'Custom Domains');
  exact(array(routes.result, 'routes'), [], 'routes');
  const ingress = record(subdomain.result, 'workers.dev ingress');
  exact(ingress.enabled, false, 'workers.dev ingress');
  exact(ingress.previews_enabled, false, 'preview ingress');
  checkOwnedNamespace(inventory, { worker, namespaceId: binding.namespaceId }, 'GameRoom');
  checkOwnedNamespace(inventory, { worker, namespaceId: binding.bugReportNamespaceId }, 'BugReports');
  checkOwnedNamespace(inventory, { worker, namespaceId: binding.biddingNamespaceId }, 'BiddingTable');
  return { worker, ...binding };
}
