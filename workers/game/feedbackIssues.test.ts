import { generateKeyPairSync } from 'node:crypto';

import { afterEach, expect, test, vi } from 'vite-plus/test';

import { FEEDBACK_ISSUE_PATH, FEEDBACK_LABEL } from '../../src/shared/play/feedbackIssue';
import { handleFeedbackIssue } from './feedbackIssues';

const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const env = {
  CONVEX_URL: 'https://convex.invalid',
  BUG_REPORT_GITHUB_APP_ID: '1',
  BUG_REPORT_GITHUB_INSTALLATION_ID: '2',
  BUG_REPORT_GITHUB_PRIVATE_KEY: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
};
const wanted = { feedbackId: 'feedback1', claim: 'a'.repeat(64) };
const ISSUE = 'https://github.com/ndelangen/dunezone/issues/7';
const issue = (body: string) => ({ html_url: ISSUE, labels: [{ name: FEEDBACK_LABEL }], body });

function ask(body: unknown = wanted) {
  return new Request(`https://dune.zone${FEEDBACK_ISSUE_PATH}`, { method: 'POST', body: JSON.stringify(body) });
}

/* GitHub as the route sees it: a token, the labelled issues so far, and an answer to a new one. */
function github(existing: unknown[], created: () => Response = () => Response.json(issue(''), { status: 201 })) {
  const posted: { title: string; body: string; labels: string[] }[] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    if (url.endsWith('/access_tokens')) {
      return Response.json({ token: 'installation' }, { status: 201 });
    }
    if (init.method === 'GET') {
      const page = Number(new URL(url).searchParams.get('page'));
      return Response.json(existing.slice((page - 1) * 100, page * 100));
    }
    posted.push(JSON.parse(init.body as string));
    return created();
  });
  return posted;
}

const take = (text: string) => async () => ({ kind: 'idea' as const, text, sentAt: Date.now() });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test('opens a labelled issue with the words made safe', async () => {
  const posted = github([]);
  const text = `Let @someone see <b>more</b>.\n${'word '.repeat(60)}end, mail me@example.com`;
  const response = await handleFeedbackIssue(ask(), FEEDBACK_ISSUE_PATH, env, take(text));
  expect(response?.status).toBe(200);
  await expect(response?.json()).resolves.toEqual({ issueUrl: ISSUE });
  expect(posted).toHaveLength(1);
  const [{ title, body, labels }] = posted;
  expect(title).toMatch(/^\[Feedback\] Let someone see <b>more/u);
  expect(labels).toEqual([FEEDBACK_LABEL]);
  expect(body).toContain('**An idea**');
  expect(body).toContain('&lt;b&gt;more&lt;/b&gt;');
  expect(body).not.toContain('@someone');
  expect(body).not.toContain('me@example.com');
  const prose = body.slice(body.indexOf('<pre>'), body.indexOf('</pre>'));
  expect(Math.max(...prose.split('\n').map((line) => line.length))).toBeLessThanOrEqual(120);
  expect(prose.match(/word/gu)).toHaveLength(60);
});

test('answers with the issue an earlier try opened instead of opening another', async () => {
  const pullRequest = { ...issue(''), html_url: 'https://github.com/ndelangen/dunezone/pull/8' };
  const newer = Array.from({ length: 100 }, () => pullRequest);
  const posted = github([...newer, { ...issue('text <!-- dunezone-play-feedback:feedback1 -->'), labels: [] }]);
  const response = await handleFeedbackIssue(ask(), FEEDBACK_ISSUE_PATH, env, take('Again.'));
  await expect(response?.json()).resolves.toEqual({ issueUrl: ISSUE });
  expect(posted).toHaveLength(0);
});

test('counts an issue GitHub left unlabelled as opened, so it is not opened twice', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  github([], () => Response.json({ ...issue(''), labels: [] }, { status: 201 }));
  const response = await handleFeedbackIssue(ask(), FEEDBACK_ISSUE_PATH, env, take('Hello.'));
  expect(response?.status).toBe(200);
});

test('opens nothing without a claim the backend knows, or for a malformed request', async () => {
  const posted = github([]);
  const refused = await handleFeedbackIssue(ask(), FEEDBACK_ISSUE_PATH, env, async () => null);
  expect(refused?.status).toBe(401);
  const unread = vi.fn(async () => null);
  for (const body of [{ ...wanted, claim: 'short' }, { ...wanted, text: 'x'.repeat(600) }, 'nonsense']) {
    expect((await handleFeedbackIssue(ask(body), FEEDBACK_ISSUE_PATH, env, unread))?.status).toBe(400);
  }
  expect(unread).not.toHaveBeenCalled();
  expect(posted).toHaveLength(0);
});

test('asks for another try, never a server error, when GitHub fails or its key is missing', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  github([], () => new Response(null, { status: 502 }));
  expect((await handleFeedbackIssue(ask(), FEEDBACK_ISSUE_PATH, env, take('Hello.')))?.status).toBe(429);
  const unread = vi.fn(async () => null);
  const keyless = { ...env, BUG_REPORT_GITHUB_PRIVATE_KEY: undefined };
  expect((await handleFeedbackIssue(ask(), FEEDBACK_ISSUE_PATH, keyless, unread))?.status).toBe(429);
  expect(unread).not.toHaveBeenCalled();
});

test('leaves every other path alone and takes only POST', async () => {
  expect(await handleFeedbackIssue(ask(), '/__play/health', env)).toBeNull();
  const read = new Request(`https://dune.zone${FEEDBACK_ISSUE_PATH}`);
  expect((await handleFeedbackIssue(read, FEEDBACK_ISSUE_PATH, env))?.status).toBe(405);
});
