import type { Board } from '@shared/boards/schema';
import type { Skin } from '@shared/boards/skins/skinLayers';
import { arrakisBoardCapture } from '@shared/play/fixtures/board';
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { WebGPURenderer } from 'three/webgpu';

import { authoredBoardGeometry } from './authoredBoardGeometry';
import { readGpuSkinPixels } from './bakeBoardSkin';
import { PreparedTable } from './PreparedTable.stories.fixture';
import { SkinPixelSource } from './useBoardSkinMaterial';

/*
 * A review page for moving the skins to the server: today's GPU bake beside the skin the server code draws,
 * on the same table, with a slider between them and a view of where their bytes differ.
 */

const SIZE = 2048;

type ServerBake = Readonly<{ pixels: Uint8Array; seconds: number }>;

const serverBakes = new Map<Skin, Promise<ServerBake>>();

/** The server's drawing of a skin, done once per skin in a worker so the page stays responsive. */
function serverBake(board: Board, skin: Skin): Promise<ServerBake> {
  let bake = serverBakes.get(skin);
  if (!bake) {
    bake = new Promise<ServerBake>((resolve, reject) => {
      const worker = new Worker(new URL('./serverSkin.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (event: MessageEvent<ServerBake>) => {
        resolve(event.data);
        worker.terminate();
      };
      worker.onerror = (error) => {
        reject(new Error(error.message));
        worker.terminate();
      };
      worker.postMessage({ board, skin });
    });
    serverBakes.set(skin, bake);
  }
  return bake;
}

/* The table copies the bytes into its texture, so each caller gets its own copy. */
const serverSource = (board: Board, skin: Skin) => serverBake(board, skin).then(({ pixels }) => pixels.slice());

const board = arrakisBoardCapture.definition;

type Difference = Readonly<{
  /** The largest difference in any channel, out of 255. */
  max: number;
  /** The share of pixels where some channel differs by more than 2 of 255. */
  visible: number;
  /** Whether the GPU's rows came back bottom first. */
  flipped: boolean;
}>;

/** Compares the two drawings channel by channel, and paints each pixel's largest difference, eight times brighter, into `out`. */
function compare(gpu: Uint8Array, server: Uint8Array, out: ImageData): Difference {
  const rowBytes = SIZE * 4;
  /* Backends disagree on which row a readback returns first; the right order is the one that matches. */
  let straight = 0;
  let reversed = 0;
  for (let row = 0; row < SIZE; row += 64) {
    for (let i = 0; i < rowBytes; i += 4) {
      straight += Math.abs(gpu[row * rowBytes + i] - server[row * rowBytes + i]);
      reversed += Math.abs(gpu[(SIZE - 1 - row) * rowBytes + i] - server[row * rowBytes + i]);
    }
  }
  const flipped = reversed < straight;
  let max = 0;
  let visible = 0;
  for (let row = 0; row < SIZE; row++) {
    const gpuRow = (flipped ? SIZE - 1 - row : row) * rowBytes;
    for (let column = 0; column < SIZE; column++) {
      const g = gpuRow + column * 4;
      const s = row * rowBytes + column * 4;
      const difference = Math.max(
        Math.abs(gpu[g] - server[s]),
        Math.abs(gpu[g + 1] - server[s + 1]),
        Math.abs(gpu[g + 2] - server[s + 2])
      );
      max = Math.max(max, difference);
      visible += Number(difference > 2);
      const bright = Math.min(255, difference * 8);
      out.data.set([bright, bright, bright, 255], s);
    }
  }
  return { max, visible: visible / (SIZE * SIZE), flipped };
}

/** The GPU bake and the server drawing side by side as raw bytes, and the difference between them. */
function DifferenceView({ skin }: { skin: Skin }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [result, setResult] = useState<Difference | 'working' | Error>('working');
  useEffect(() => {
    let live = true;
    const renderer = new WebGPURenderer();
    const geometry = authoredBoardGeometry(board);
    void (async () => {
      try {
        await renderer.init();
        const [gpu, server] = await Promise.all([
          readGpuSkinPixels(renderer, geometry, board, skin),
          serverBake(board, skin),
        ]);
        const context = canvas.current?.getContext('2d');
        if (!live || !context) {
          return;
        }
        const image = context.createImageData(SIZE, SIZE);
        const difference = compare(gpu, server.pixels, image);
        context.putImageData(image, 0, 0);
        setResult(difference);
      } catch (error) {
        if (live) {
          setResult(error instanceof Error ? error : new Error(String(error)));
        }
      }
    })();
    return () => {
      live = false;
      geometry.dispose();
      renderer.dispose();
    };
  }, [skin]);
  return (
    <div style={{ position: 'absolute', inset: 0, background: '#111', color: '#eee', overflow: 'auto', padding: 16 }}>
      <p style={{ margin: '0 0 12px' }}>
        {result === 'working'
          ? 'Drawing both and comparing their bytes…'
          : result instanceof Error
            ? `The comparison failed: ${result.message}`
            : `Brighter means more different (8× amplified). Largest difference ${result.max} of 255; ${(result.visible * 100).toFixed(2)}% of pixels differ by more than 2 of 255.`}
      </p>
      <canvas ref={canvas} width={SIZE} height={SIZE} style={{ width: 'min(100%, 90vh)', imageRendering: 'pixelated' }} />
    </div>
  );
}

function ServerTiming({ skin }: { skin: Skin }) {
  const [seconds, setSeconds] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    void serverBake(board, skin).then((bake) => live && setSeconds(bake.seconds));
    return () => {
      live = false;
    };
  }, [skin]);
  return <>{seconds === null ? 'drawing…' : `drawn in ${seconds.toFixed(1)} s on one core`}</>;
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

/** Today's GPU skin on the left of the slider, the server's on the right; Difference swaps the table for the byte comparison. */
export function SkinBakeComparison({ skin }: { skin: Skin }) {
  const [split, setSplit] = useState(50);
  const [difference, setDifference] = useState(false);
  return (
    <div style={{ position: 'relative', height: '100vh', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        <PreparedTable presentation="preview" skin={skin} />
      </div>
      <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', clipPath: `inset(0 0 0 ${split}%)` }}>
        <SkinPixelSource value={serverSource}>
          <PreparedTable presentation="preview" skin={skin} />
        </SkinPixelSource>
      </div>
      <div
        style={{ position: 'absolute', top: 0, bottom: 0, left: `${split}%`, width: 2, background: '#fff', pointerEvents: 'none' }}
      />
      <span style={{ ...label, left: 12 }}>Today: drawn on this GPU</span>
      <span style={{ ...label, right: 12 }}>
        Server: <ServerTiming skin={skin} />
      </span>
      {difference && <DifferenceView skin={skin} />}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          bottom: 16,
          transform: 'translateX(-50%)',
          display: 'flex',
          gap: 12,
          alignItems: 'center',
          ...label,
          top: 'auto',
        }}
      >
        <input
          type="range"
          aria-label="Split between today's skin and the server's"
          min={0}
          max={100}
          value={split}
          disabled={difference}
          onChange={(event) => setSplit(Number(event.target.value))}
          style={{ width: 'min(60vw, 480px)' }}
        />
        <label>
          <input type="checkbox" checked={difference} onChange={(event) => setDifference(event.target.checked)} /> Show
          difference
        </label>
      </div>
    </div>
  );
}
