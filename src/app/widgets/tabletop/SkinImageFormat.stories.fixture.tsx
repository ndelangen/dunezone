import type { Skin } from '@shared/boards/skins/skinLayers';
import { SKINS } from '@shared/boards/skins/skinLayers';
import { SKIN_IMAGE_SIZE, skinFingerprint, skinOutline } from '@shared/boards/skins/skinOutline';
import type { SkinOutline } from '@shared/boards/skins/skinOutline';
import type { BoardCapture } from '@shared/play/capture';
import { arrakisBoardCapture } from '@shared/play/fixtures/board';
import { useState } from 'react';
import type { CSSProperties } from 'react';

import { BOARD_SKIN_LABELS } from './boardSkins';
import { drawSkinPixels } from './drawSkinPixels';
import { PreparedTable } from './PreparedTable.stories.fixture';

/*
 * A review page for how the published skin images are stored: lossless on one side of the slider, JPEG on the other,
 * both loaded through the table's real download path. The page serves the images itself, drawn here and encoded by this browser.
 */

type Format = Readonly<{ type: 'image/png' | 'image/jpeg'; quality?: number }>;

/* Two copies of Arrakis, one a hair apart, so each gets its own image address and its own format. */
const lossless = arrakisBoardCapture;
const nudged: BoardCapture = (() => {
  const definition = structuredClone(arrakisBoardCapture.definition);
  const [key, [x, y]] = Object.entries(definition.nodes)[0];
  definition.nodes[key] = [x + 1e-9, y];
  return { ...arrakisBoardCapture, definition };
})();

const served = new Map<string, Readonly<{ outline: SkinOutline; format: Format }>>();
for (const [capture, format] of [
  [lossless, { type: 'image/png' }],
  [nudged, { type: 'image/jpeg', quality: 0.95 }],
] as const) {
  const outline = skinOutline(capture.definition);
  served.set(skinFingerprint(outline), { outline, format });
}

const sizes = new Map<string, number>();
const listeners = new Set<() => void>();

async function encode(outline: SkinOutline, skin: Skin, format: Format) {
  const pixels = await drawSkinPixels(outline, skin, new AbortController().signal);
  const canvas = new OffscreenCanvas(SKIN_IMAGE_SIZE, SKIN_IMAGE_SIZE);
  canvas
    .getContext('2d')!
    .putImageData(
      new ImageData(new Uint8ClampedArray(pixels.buffer as ArrayBuffer), SKIN_IMAGE_SIZE, SKIN_IMAGE_SIZE),
      0,
      0
    );
  return await canvas.convertToBlob(format);
}

const images = new Map<string, Promise<Blob>>();
const realFetch = window.fetch.bind(window);
window.fetch = Object.assign(async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, location.href);
  const match = /^\/published\/board-skins\/([0-9a-f]{64})\.(\w+)\/skin\.jpg$/.exec(url.pathname);
  const entry = match ? served.get(match[1]) : undefined;
  if (!match || !entry) {
    return await realFetch(input, init);
  }
  const key = `${match[1]}.${match[2]}`;
  let image = images.get(key);
  if (!image) {
    image = encode(entry.outline, match[2] as Skin, entry.format);
    images.set(key, image);
    void image.then((blob) => {
      sizes.set(`${entry.format.type}.${match[2]}`, blob.size);
      listeners.forEach((listener) => listener());
    });
  }
  return new Response(await image, { headers: { 'Content-Type': entry.format.type } });
}, realFetch);

function useSize(type: Format['type'], skin: Skin) {
  const [, rerender] = useState(0);
  useState(() => listeners.add(() => rerender((count) => count + 1)));
  const bytes = sizes.get(`${type}.${skin}`);
  return bytes === undefined ? 'loading…' : `${(bytes / 1e6).toFixed(1)} MB`;
}

const label: CSSProperties = {
  position: 'absolute',
  top: 12,
  padding: '4px 10px',
  borderRadius: 4,
  background: 'rgba(0, 0, 0, 0.7)',
  color: '#fff',
  font: '14px system-ui',
};

/** The lossless image left of the slider and the JPEG right of it; the buttons switch skin on both, as a player would. */
export function SkinImageFormat({ skin: initial }: { skin: Skin }) {
  const [skin, setSkin] = useState<Skin>(initial);
  const [split, setSplit] = useState(50);
  const pngSize = useSize('image/png', skin);
  const jpegSize = useSize('image/jpeg', skin);
  return (
    <div style={{ position: 'relative', height: '100vh', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        <PreparedTable presentation="preview" board={lossless} skin={skin} />
      </div>
      <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', clipPath: `inset(0 0 0 ${split}%)` }}>
        <PreparedTable presentation="preview" board={nudged} skin={skin} />
      </div>
      <div
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: `${split}%`,
          width: 2,
          background: '#fff',
          pointerEvents: 'none',
        }}
      />
      <span style={{ ...label, left: 12 }}>Lossless (PNG): {pngSize}</span>
      <span style={{ ...label, right: 12 }}>JPEG, quality 95: {jpegSize}</span>
      <div
        style={{
          ...label,
          top: 'auto',
          left: '50%',
          bottom: 16,
          transform: 'translateX(-50%)',
          display: 'flex',
          gap: 12,
          alignItems: 'center',
        }}
      >
        <input
          type="range"
          aria-label="Split between the lossless image and the JPEG"
          min={0}
          max={100}
          value={split}
          onChange={(event) => setSplit(Number(event.target.value))}
          style={{ width: 'min(50vw, 400px)' }}
        />
        {SKINS.map((value) => (
          <button key={value} type="button" disabled={value === skin} onClick={() => setSkin(value)}>
            {BOARD_SKIN_LABELS[value]}
          </button>
        ))}
      </div>
    </div>
  );
}
