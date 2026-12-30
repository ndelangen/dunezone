import { createHash } from 'node:crypto';

import { describe, expect, test, vi } from 'vite-plus/test';

import type { AlertEnv, AlertMarkers } from './alerts';
import {
  ALERT_EMAIL_TEXT,
  ALERT_INTERVAL_SECONDS,
  ALERT_MARKER,
  ALERT_WEBHOOK_PATH,
  ALERT_WEBHOOK_SECRET_SHA256,
  VIDEO_ALERT_EMAIL_TEXT,
  VIDEO_ALERT_PATH,
  handleAlertWebhook,
  handleVideoAlert,
} from './alerts';

const TO = 'alerts-inbox@example.com';
const INTERVAL_MS = ALERT_INTERVAL_SECONDS * 1000;
/* The isolate guard is module state, so each test starts well past the previous test's window. */
let clock = 0;
function laterWindow() {
  clock += INTERVAL_MS * 10;
  return clock;
}

function cacheKey(key: RequestInfo | URL) {
  return key instanceof Request ? key.url : key.toString();
}

function relay(overrides: Partial<AlertEnv> = {}) {
  const send = vi.fn(async () => ({ messageId: 'sent' }));
  const stored = new Map<string, Response>();
  const markers: AlertMarkers = {
    match: vi.fn(async (key: RequestInfo | URL) => stored.get(cacheKey(key))),
    put: vi.fn(async (key: RequestInfo | URL, value: Response) => {
      stored.set(cacheKey(key), value);
    }),
  } as unknown as AlertMarkers;
  const env: AlertEnv = { ALERT_EMAIL: { send } as unknown as SendEmail, ALERT_EMAIL_TO: TO, ...overrides };
  return { env, send, markers, stored };
}

const SECRET = 'test-webhook-secret';
const SECRET_SHA256 = createHash('sha256').update(SECRET).digest('hex');
const webhook = (body = '{"name":"New issue"}', secret: string | null = SECRET) =>
  new Request(`https://dune.zone${ALERT_WEBHOOK_PATH}`, {
    method: 'POST',
    body,
    headers: secret === null ? {} : { 'cf-webhook-auth': secret },
  });
/* Every case runs against a known test secret; the deployed hash's secret lives only in the automation. */
const handle = (...[request, pathname, env, context]: Parameters<typeof handleAlertWebhook>) =>
  handleAlertWebhook(request, pathname, env, { secretSha256: SECRET_SHA256, ...context });

describe('alert webhook relay', () => {
  test('leaves other paths and the unconfigured route to the game router', async () => {
    const { env, markers } = relay();
    expect(await handle(webhook(), '/__play/health', env, { markers, now: laterWindow() })).toBeNull();
    const unconfigured = relay({ ALERT_EMAIL_TO: undefined });
    expect(
      await handle(webhook(), ALERT_WEBHOOK_PATH, unconfigured.env, {
        markers: unconfigured.markers,
        now: laterWindow(),
      })
    ).toBeNull();
    expect(unconfigured.send).not.toHaveBeenCalled();
  });

  test('refuses a call without the automation secret, so it can neither send nor start the quiet interval', async () => {
    const { env, send, markers } = relay();
    const now = laterWindow();
    for (const secret of [null, '', 'wrong', SECRET.slice(1), `${SECRET}x`]) {
      const response = await handle(webhook(undefined, secret), ALERT_WEBHOOK_PATH, env, { markers, now });
      expect(response?.status).toBe(401);
    }
    expect(send).not.toHaveBeenCalled();
    expect((await handle(webhook(), ALERT_WEBHOOK_PATH, env, { markers, now }))?.status).toBe(202);
    expect(send).toHaveBeenCalledOnce();
  });

  test('checks the deployed secret by its hash only', async () => {
    const { env, send, markers } = relay();
    const response = await handleAlertWebhook(webhook(), ALERT_WEBHOOK_PATH, env, { markers, now: laterWindow() });
    expect(response?.status).toBe(401);
    expect(ALERT_WEBHOOK_SECRET_SHA256).toMatch(/^[0-9a-f]{64}$/u);
    expect(send).not.toHaveBeenCalled();
  });

  test('refuses anything but POST', async () => {
    const { env, send, markers } = relay();
    const response = await handle(new Request(`https://dune.zone${ALERT_WEBHOOK_PATH}`), ALERT_WEBHOOK_PATH, env, {
      markers,
      now: laterWindow(),
    });
    expect(response?.status).toBe(405);
    expect(response?.headers.get('Allow')).toBe('POST');
    expect(send).not.toHaveBeenCalled();
  });

  test('emails a fixed nudge that carries nothing from the request', async () => {
    const { env, send, markers } = relay();
    const response = await handle(
      webhook('{"name":"<a href=https://phish.example>click</a>"}'),
      ALERT_WEBHOOK_PATH,
      env,
      { markers, now: laterWindow() }
    );
    expect(response?.status).toBe(202);
    expect(send).toHaveBeenCalledWith({
      from: { name: 'dune.zone alerts', email: 'alerting@dune.zone' },
      to: TO,
      subject: '[dune.zone] Worker issue reported',
      text: ALERT_EMAIL_TEXT,
    });
    expect(ALERT_EMAIL_TEXT).not.toContain('phish');
  });

  test('sends at most one email per interval in an isolate', async () => {
    const { env, send, markers, stored } = relay();
    const start = laterWindow();
    await handle(webhook(), ALERT_WEBHOOK_PATH, env, { markers, now: start });
    stored.clear();
    const repeat = await handle(webhook(), ALERT_WEBHOOK_PATH, env, {
      markers,
      now: start + INTERVAL_MS - 1,
    });
    expect(repeat?.status).toBe(202);
    expect(send).toHaveBeenCalledTimes(1);
    await handle(webhook(), ALERT_WEBHOOK_PATH, env, { markers, now: start + INTERVAL_MS });
    expect(send).toHaveBeenCalledTimes(2);
  });

  test('a marker from another isolate does not extend the interval in this one', async () => {
    const { env, send, markers, stored } = relay();
    const start = laterWindow();
    await markers.put(ALERT_MARKER, new Response(null));
    const response = await handle(webhook(), ALERT_WEBHOOK_PATH, env, { markers, now: start });
    expect(response?.status).toBe(202);
    expect(send).not.toHaveBeenCalled();
    stored.clear();
    await handle(webhook(), ALERT_WEBHOOK_PATH, env, { markers, now: start + INTERVAL_MS / 2 });
    expect(send).toHaveBeenCalledTimes(1);
  });

  test('logs a failed send as a warning without the address and still answers 202', async () => {
    const { env, markers } = relay({
      ALERT_EMAIL: { send: vi.fn(async () => Promise.reject(new TypeError('unverified'))) } as unknown as SendEmail,
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const response = await handle(webhook(), ALERT_WEBHOOK_PATH, env, { markers, now: laterWindow() });
    expect(response?.status).toBe(202);
    expect(warn).toHaveBeenCalledWith(JSON.stringify({ event: 'alert-email-failed', error: 'TypeError' }));
    warn.mockRestore();
  });

  test('sends once when two requests arrive together', async () => {
    const { env, send, markers } = relay();
    const now = laterWindow();
    await Promise.all([
      handle(webhook(), ALERT_WEBHOOK_PATH, env, { markers, now }),
      handle(webhook(), ALERT_WEBHOOK_PATH, env, { markers, now }),
    ]);
    expect(send).toHaveBeenCalledTimes(1);
  });

  test('keeps the isolate guard when the cache throws', async () => {
    const { env, send } = relay();
    const broken = {
      match: vi.fn(async () => Promise.reject(new Error('no cache'))),
      put: vi.fn(),
    } as unknown as AlertMarkers;
    const now = laterWindow();
    await handle(webhook(), ALERT_WEBHOOK_PATH, env, { markers: broken, now });
    await handle(webhook(), ALERT_WEBHOOK_PATH, env, { markers: broken, now: now + 1 });
    expect(send).toHaveBeenCalledTimes(1);
  });
});

describe('flagged video alert', () => {
  const knock = (secret: string | null = SECRET) =>
    new Request(`https://dune.zone${VIDEO_ALERT_PATH}`, {
      method: 'POST',
      headers: secret === null ? {} : { 'cf-webhook-auth': secret },
    });

  test('answers try-later when the video email did not go out, so the backend knocks again', async () => {
    const { env, markers } = relay({
      VIDEO_ALERT_SECRET_SHA256: SECRET_SHA256,
      ALERT_EMAIL: { send: vi.fn(async () => Promise.reject(new TypeError('unverified'))) } as unknown as SendEmail,
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const response = await handleVideoAlert(knock(), VIDEO_ALERT_PATH, env, { markers, now: laterWindow() });
    expect(response?.status).toBe(429);
    warn.mockRestore();
  });

  test('does not exist until both the inbox and the secret hash are configured', async () => {
    for (const overrides of [{}, { ALERT_EMAIL_TO: undefined, VIDEO_ALERT_SECRET_SHA256: SECRET_SHA256 }]) {
      const { env, send, markers } = relay(overrides);
      expect(await handleVideoAlert(knock(), VIDEO_ALERT_PATH, env, { markers, now: laterWindow() })).toBeNull();
      expect(send).not.toHaveBeenCalled();
    }
  });

  test('emails once per interval for the backend secret only, apart from the Worker issue interval', async () => {
    const { env, send, markers } = relay({ VIDEO_ALERT_SECRET_SHA256: SECRET_SHA256 });
    const now = laterWindow();
    expect((await handleVideoAlert(knock('wrong'), VIDEO_ALERT_PATH, env, { markers, now }))?.status).toBe(401);
    expect((await handleVideoAlert(knock(null), VIDEO_ALERT_PATH, env, { markers, now }))?.status).toBe(401);
    expect(send).not.toHaveBeenCalled();
    expect((await handle(webhook(), ALERT_WEBHOOK_PATH, env, { markers, now }))?.status).toBe(202);
    expect((await handleVideoAlert(knock(), VIDEO_ALERT_PATH, env, { markers, now }))?.status).toBe(202);
    expect((await handleVideoAlert(knock(), VIDEO_ALERT_PATH, env, { markers, now: now + 1000 }))?.status).toBe(429);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send).toHaveBeenLastCalledWith(
      expect.objectContaining({ to: TO, subject: '[dune.zone] A video was flagged', text: VIDEO_ALERT_EMAIL_TEXT })
    );
  });
});
