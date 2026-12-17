import { describe, expect, it } from 'vite-plus/test';

import { browserName, clientBuild, osName } from './reportEnvironment';

const CHROME_MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const SAFARI_MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15';
const FIREFOX_WIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0';
const EDGE_WIN =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0';

describe('browserName', () => {
  it('names the browser and its major version from the user agent', () => {
    expect(browserName(CHROME_MAC)).toBe('Chrome 131');
    expect(browserName(SAFARI_MAC)).toBe('Safari 18.2');
    expect(browserName(FIREFOX_WIN)).toBe('Firefox 133');
    expect(browserName(EDGE_WIN)).toBe('Edge 131');
  });

  it('prefers client hints, skipping the placeholder and Chromium brands', () => {
    const hints = {
      brands: [
        { brand: 'Not_A Brand', version: '24' },
        { brand: 'Chromium', version: '131' },
        { brand: 'Brave', version: '131' },
      ],
    };
    expect(browserName(CHROME_MAC, hints)).toBe('Brave 131');
  });
});

describe('osName', () => {
  it('names the operating system', () => {
    expect(osName(CHROME_MAC)).toBe('macOS');
    expect(osName(FIREFOX_WIN)).toBe('Windows');
    expect(osName(CHROME_MAC, { platform: 'macOS' })).toBe('macOS');
  });
});

describe('clientBuild', () => {
  it('names the hashed chunk a release shipped, and development otherwise', () => {
    expect(clientBuild('https://dune.zone/assets/HostedTable-Bx1_9aQz.js')).toBe('HostedTable-Bx1_9aQz.js');
    expect(clientBuild('http://localhost:3000/src/app/play/table/reportEnvironment.ts?t=1')).toBe('development');
  });
});
