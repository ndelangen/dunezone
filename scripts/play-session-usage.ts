import { parseArgs } from 'node:util';

import { z } from 'zod';

import { discoverDatasets, queryNamespace } from './play-load/provider-usage';

const { values } = parseArgs({
  options: { namespace: { type: 'string' }, from: { type: 'string' }, to: { type: 'string' } },
});
const id = z.string().regex(/^[0-9a-f]{32}$/i);
const timestamp = z.iso.datetime({ offset: true });
const inputs = z
  .object({ accountTag: id, namespace: id, from: timestamp, to: timestamp })
  .parse({ ...values, accountTag: process.env.CLOUDFLARE_ACCOUNT_ID });
const from = new Date(inputs.from);
const to = new Date(inputs.to);
if (from >= to) {
  throw new Error('--from must precede --to.');
}
const token = process.env.CLOUDFLARE_ANALYTICS_TOKEN;
if (!token) {
  throw new Error('Set CLOUDFLARE_ANALYTICS_TOKEN to a read-only analytics token.');
}

const datasets = await discoverDatasets(fetch, token);
const totals = await queryNamespace(
  fetch,
  token,
  { accountTag: inputs.accountTag, namespaceId: inputs.namespace, from, to },
  datasets
);
console.log(
  JSON.stringify(
    {
      capturedAt: new Date().toISOString(),
      namespaceId: inputs.namespace,
      requestedWindow: { from: from.toISOString(), to: to.toISOString() },
      limitation:
        'These counters cover the whole Durable Object namespace, including any other rooms. Each dataset reports the actual bucket bounds it used.',
      totals,
    },
    null,
    2
  )
);
