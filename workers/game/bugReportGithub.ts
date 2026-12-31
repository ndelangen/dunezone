import { Buffer } from 'node:buffer';
import { createPrivateKey, sign } from 'node:crypto';

import { z } from 'zod';

import { BUG_REPORT_REPOSITORY } from '../../src/shared/play/bugReports';
import { redactReportText } from '../../src/shared/play/reportRedaction';

export type BugReportSecrets = {
  BUG_REPORT_GITHUB_APP_ID?: string;
  BUG_REPORT_GITHUB_INSTALLATION_ID?: string;
  BUG_REPORT_GITHUB_PRIVATE_KEY?: string;
};

const issueSchema = z.object({
  html_url: z.string().regex(/^https:\/\/github\.com\/ndelangen\/dunezone\/issues\/\d+$/u),
  labels: z.array(z.object({ name: z.string() })),
  body: z.string().nullable(),
});
const tokenSchema = z.object({ token: z.string().min(1) });
const apiRoot = 'https://api.github.com';

async function github(path: string, token: string, body?: unknown) {
  return await fetch(`${apiRoot}${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2026-03-10',
      'User-Agent': 'DuneZone-Play-bug-reports',
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    redirect: 'manual',
    signal: AbortSignal.timeout(20_000),
  });
}

export function bugReportConfigured(env: BugReportSecrets) {
  return Boolean(
    env.BUG_REPORT_GITHUB_APP_ID && env.BUG_REPORT_GITHUB_INSTALLATION_ID && env.BUG_REPORT_GITHUB_PRIVATE_KEY
  );
}

export async function bugReportInstallationToken(env: BugReportSecrets): Promise<string> {
  if (!bugReportConfigured(env)) {
    throw new Error('Bug reporting is not configured.');
  }
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({ iat: now - 60, exp: now + 240, iss: env.BUG_REPORT_GITHUB_APP_ID })
  ).toString('base64url');
  const unsigned = `${header}.${payload}`;
  const signature = sign(
    'RSA-SHA256',
    Buffer.from(unsigned),
    createPrivateKey(env.BUG_REPORT_GITHUB_PRIVATE_KEY!)
  ).toString('base64url');
  const response = await github(
    `/app/installations/${encodeURIComponent(env.BUG_REPORT_GITHUB_INSTALLATION_ID!)}/access_tokens`,
    `${unsigned}.${signature}`,
    {
      repositories: ['dunezone'],
      permissions: { issues: 'write' },
    }
  );
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error('GitHub authentication failed.');
  }
  return tokenSchema.parse(await response.json()).token;
}

export const reportMarker = (requestId: string) => `<!-- dunezone-play-report:${requestId} -->`;

/** GitHub refused the request without creating an issue; a new report is safe. */
export class BugReportIssueRejected extends Error {}

/** A player's words inside a preformatted block of a public issue: no credentials, no mentions, no HTML. */
export const safeProse = (value: string) =>
  redactReportText(value)
    .replaceAll('@', '@\u200b')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');

type PlayIssue = { prefix: string; title: string; body: string; label: string };

/** Once this request starts, a lost answer is ambiguous; callers must look for the issue before they repeat the POST. */
export async function createPlayIssue(token: string, { prefix, title, body, label }: PlayIssue) {
  const response = await github(`/repos/${BUG_REPORT_REPOSITORY}/issues`, token, {
    title: `${prefix} ${redactReportText(title).replaceAll('@', ' ').replaceAll(/\s+/gu, ' ').trim().slice(0, 120)}`,
    body,
    labels: [label],
  });
  if (!response.ok) {
    await response.body?.cancel();
    /* A timeout or server error can follow a successful write. Explicit client rejections cannot. */
    if (response.status >= 400 && response.status < 500 && response.status !== 408) {
      throw new BugReportIssueRejected('GitHub rejected the report.');
    }
    throw new Error('GitHub did not confirm the issue.');
  }
  const issue = issueSchema.parse(await response.json());
  /* The issue exists either way, and a caller that took this for a failure could open it twice. */
  if (!issue.labels.some((entry) => entry.name === label)) {
    console.warn(JSON.stringify({ event: 'play-issue-unlabelled', issue: issue.html_url }));
  }
  return issue.html_url;
}

const PAGE_SIZE = 100;
const PAGE_LIMIT = 10;

/**
 * The issue since a moment that carries a marker, or null when there is none;
 * throws when GitHub does not say for certain.
 * It reads every recent issue, not only labelled ones: a label can be missing or taken off, and a miss here can mean a second issue.
 */
export async function findPlayIssue(token: string, sought: { marker: string; since: number }) {
  const since = encodeURIComponent(new Date(sought.since).toISOString());
  for (let page = 1; page <= PAGE_LIMIT; page += 1) {
    const response = await github(
      `/repos/${BUG_REPORT_REPOSITORY}/issues?state=all&since=${since}&per_page=${PAGE_SIZE}&page=${page}&sort=created&direction=desc`,
      token
    );
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error('GitHub did not list the issues.');
    }
    const entries = z.array(z.unknown()).parse(await response.json());
    /* The list also holds pull requests, which do not read as issues. */
    const found = entries
      .map((entry) => issueSchema.safeParse(entry).data)
      .find((issue) => issue?.body?.includes(sought.marker));
    if (found) {
      return found.html_url;
    }
    if (entries.length < PAGE_SIZE) {
      return null;
    }
  }
  throw new Error('GitHub lists too many issues to search.');
}
