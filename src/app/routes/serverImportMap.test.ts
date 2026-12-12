import { describe, expect, it } from 'vite-plus/test';

import { withImportMap } from './serverImportMap';

const MAP = '{"imports":{"/public/a-key.js":"/public/a-final.js"}}';

function html(parts: string[], contentType = 'text/html; charset=utf-8'): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const part of parts) {
        controller.enqueue(encoder.encode(part));
      }
      controller.close();
    },
  });
  return new Response(body, { status: 200, headers: { 'Content-Type': contentType, 'Content-Length': '999' } });
}

describe('withImportMap', () => {
  it('puts the map first in <head>, with the render nonce', async () => {
    const response = withImportMap(
      html(['<!DOCTYPE html><html><head><link rel="modulepreload" href="/public/a-final.js"></head></html>']),
      MAP,
      'n1'
    );
    expect(await response.text()).toBe(
      `<!DOCTYPE html><html><head><script type="importmap" nonce="n1">${MAP}</script><link rel="modulepreload" href="/public/a-final.js"></head></html>`
    );
    expect(response.headers.get('Content-Length')).toBeNull();
  });

  it('finds <head> split across stream chunks', async () => {
    const response = withImportMap(html(['<!DOCTYPE html><html><he', 'ad><title>x</title></head>']), MAP, null);
    expect(await response.text()).toBe(
      `<!DOCTYPE html><html><head><script type="importmap">${MAP}</script><title>x</title></head>`
    );
  });

  it('inserts once, and leaves a document without <head> as it was', async () => {
    expect(await withImportMap(html(['<head></head>', '<head></head>']), MAP, null).text()).toBe(
      `<head><script type="importmap">${MAP}</script></head><head></head>`
    );
    expect(await withImportMap(html(['<p>no ', 'head</p>']), MAP, null).text()).toBe('<p>no head</p>');
  });

  it('accepts a <head> with attributes, but not <header>', async () => {
    expect(await withImportMap(html(['<html><header></header><head data-x="1">', '</head>']), MAP, null).text()).toBe(
      `<html><header></header><head data-x="1"><script type="importmap">${MAP}</script></head>`
    );
  });

  it('keeps characters whole when no <head> arrives, and drops a malformed nonce', async () => {
    expect(await withImportMap(html(['<p>😀', '😀</p>']), MAP, null).text()).toBe('<p>😀😀</p>');
    expect(await withImportMap(html(['<head>']), MAP, '"><script>').text()).toBe(
      `<head><script type="importmap">${MAP}</script>`
    );
  });

  it('passes through non-HTML responses and builds without a map', async () => {
    const json = html(['{"a":1}'], 'application/json');
    expect(withImportMap(json, MAP, null)).toBe(json);
    const page = html(['<head></head>']);
    expect(withImportMap(page, null, null)).toBe(page);
  });
});
