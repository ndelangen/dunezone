import { describe, expect, it, vi } from 'vite-plus/test';

import { handleMonitoringTunnel } from './monitoring';

const DSN = 'https://abc123@o1.ingest.de.sentry.io/4507';
const envelope = (dsn: string) => `${JSON.stringify({ dsn, sent_at: 'now' })}\n{"type":"event"}\n{}`;
const post = (body: string) => new Request('https://dune.zone/__play/monitoring', { method: 'POST', body });

describe('handleMonitoringTunnel', () => {
  it('leaves other paths alone', async () => {
    expect(await handleMonitoringTunnel(post('x'), '/__play/other', DSN)).toBeNull();
  });

  it('answers 404 while monitoring is off', async () => {
    expect((await handleMonitoringTunnel(post(envelope(DSN)), '/__play/monitoring', ''))?.status).toBe(404);
  });

  it("forwards our project's envelope to Sentry with only the rate-limit headers", async () => {
    const send = vi.fn(
      async () =>
        new Response('{}', { status: 200, headers: { 'X-Sentry-Rate-Limits': '60:error', 'Set-Cookie': 'a=b' } })
    );
    const answer = await handleMonitoringTunnel(post(envelope(DSN)), '/__play/monitoring', DSN, send);
    expect(answer?.status).toBe(200);
    expect(answer?.headers.get('X-Sentry-Rate-Limits')).toBe('60:error');
    expect(answer?.headers.get('Set-Cookie')).toBeNull();
    expect(send).toHaveBeenCalledWith('https://o1.ingest.de.sentry.io/api/4507/envelope/', expect.anything());
  });

  it('refuses an envelope for another project, so the route is no open relay', async () => {
    const send = vi.fn(fetch);
    const answer = await handleMonitoringTunnel(
      post(envelope('https://evil@o9.ingest.sentry.io/1')),
      '/__play/monitoring',
      DSN,
      send
    );
    expect(answer?.status).toBe(400);
    expect(send).not.toHaveBeenCalled();
  });

  it('refuses anything but POST', async () => {
    const answer = await handleMonitoringTunnel(
      new Request('https://dune.zone/__play/monitoring'),
      '/__play/monitoring',
      DSN
    );
    expect(answer?.status).toBe(405);
  });

  it('stops reading a body that never declared its length once it passes the limit', async () => {
    let pulled = 0;
    const chunk = new Uint8Array(1_000_000);
    const endless = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled++;
        controller.enqueue(chunk);
      },
    });
    const send = vi.fn(fetch);
    const request = new Request('https://dune.zone/__play/monitoring', {
      method: 'POST',
      body: endless,
      duplex: 'half',
    } as RequestInit);
    const answer = await handleMonitoringTunnel(request, '/__play/monitoring', DSN, send);
    expect(answer?.status).toBe(413);
    expect(pulled).toBeLessThan(25);
    expect(send).not.toHaveBeenCalled();
  });
});
