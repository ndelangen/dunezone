import { Html } from '@react-three/drei/webgpu';
import { useThree } from '@react-three/fiber/webgpu';
import type { Vector3Tuple } from '@shared/play/model';
import { isSpiceBankPosition, SPICE_SPAWN_MAX } from '@shared/play/spiceBank';
import { TRACKER_DISC_TOP_Y } from '@shared/play/tableTrackers';
import { DarkSchemeIsland } from '@ui/surface/DarkSchemeIsland';
import { useEffect, useState } from 'react';

import type { TableProjection, TableSession } from '../../db/tabletop/TableSession';
import { usePointerSession } from '../../widgets/tabletop/PointerSessionContext';
import { SPICE_BANK_PRESS } from '../../widgets/tabletop/spiceBankPress';
import type { SpiceBankPress } from '../../widgets/tabletop/spiceBankPress';
import { TABLE_PLATE_BOUNDS } from '../../widgets/tabletop/tablePlateGeometry';
import { tableDropPosition } from '../table/tableDropPosition';
import styles from './SpiceBankDrag.module.css';
import { SpiceTokenPreview } from './SpiceTokenPreview';

/* How far the pointer moves from the press before the spice leaves the bank, as a piece's drag threshold. */
const DRAG_THRESHOLD_PX = 4;

type Drag = { count: number; position: Vector3Tuple | null; lifted: boolean };

/** One more spice in hand, up to the most the Spice Bank gives at a time. */
function takeOneMore(count: number) {
  return Math.min(count + 1, SPICE_SPAWN_MAX);
}

/**
 * Spice dragged out of the Spice Bank as off a stack: a press on the bank and a move takes 1 spice, and right-click or T while it is held takes 1 more.
 * Let go on the table, it lands there;
 * let go over the bank, off the table, or called off by Escape, it stays in the bank.
 * Only the drop is sent, so the table changes once.
 */
export function SpiceBankDrag({ client }: Readonly<{ client: TableSession; table: TableProjection }>) {
  const { camera, renderer, invalidate } = useThree();
  const pointerSession = usePointerSession();
  const [drag, setDrag] = useState<Drag | null>(null);

  useEffect(() => {
    const canvas = renderer.domElement;
    let end: (() => void) | null = null;
    const press = (event: Event) => {
      const { pointerId, clientX, clientY } = (event as CustomEvent<SpiceBankPress>).detail;
      if (end || !client.getTable()?.canHandleTable) {
        return;
      }
      const release = pointerSession.claim();
      if (!release) {
        return;
      }
      let current: Drag = { count: 1, position: null, lifted: false };
      const show = (next: Drag) => {
        current = next;
        setDrag(next.lifted ? next : null);
        invalidate();
      };
      const at = (x: number, y: number) => tableDropPosition({ clientX: x, clientY: y }, canvas, camera);
      const move = (moved: PointerEvent) => {
        if (moved.pointerId !== pointerId) {
          return;
        }
        const lifted =
          current.lifted || Math.hypot(moved.clientX - clientX, moved.clientY - clientY) >= DRAG_THRESHOLD_PX;
        show({ ...current, lifted, position: at(moved.clientX, moved.clientY) });
      };
      const finish = (lifted: PointerEvent | null) => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', lost);
        window.removeEventListener('keydown', key, true);
        window.removeEventListener('contextmenu', more, true);
        window.removeEventListener('blur', cancel);
        canvas.style.cursor = '';
        end = null;
        release();
        const released = lifted && current.lifted && overCanvas(lifted, canvas) ? lifted : null;
        const position = released && at(released.clientX, released.clientY);
        /* The bank is read at its disc's top, where the pointer sees it. */
        const bank = released && tableDropPosition(released, canvas, camera, TRACKER_DISC_TOP_Y);
        setDrag(null);
        /* The table would only push spice let go past its edge back onto the plate, so off the plate it stays in the bank. */
        const lands = position && onTablePlate(position) && !isSpiceBankPosition(position);
        if (lands && !(bank && isSpiceBankPosition(bank)) && client.getTable()?.canHandleTable) {
          client.command({ kind: 'spice-spawn', count: current.count, position });
        }
      };
      const cancel = () => finish(null);
      const up = (lifted: PointerEvent) => lifted.pointerId === pointerId && finish(lifted);
      const lost = (lifted: PointerEvent) => lifted.pointerId === pointerId && cancel();
      /*
       * Right-click while holding spice takes one more, as on a stack; it opens no menu.
       * Before the spice is lifted, a context menu (a long press, or Control and a click) calls the press off and opens the bank's own menu.
       */
      const more = (event: MouseEvent) => {
        if (!current.lifted) {
          cancel();
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        show({ ...current, count: takeOneMore(current.count) });
      };
      const key = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          cancel();
        } else if (event.key.toLowerCase() === 't' && !event.repeat && current.lifted) {
          event.preventDefault();
          event.stopPropagation();
          show({ ...current, count: takeOneMore(current.count) });
        }
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', lost);
      window.addEventListener('keydown', key, true);
      window.addEventListener('contextmenu', more, true);
      window.addEventListener('blur', cancel);
      canvas.style.cursor = 'grabbing';
      end = cancel;
    };
    canvas.addEventListener(SPICE_BANK_PRESS, press);
    return () => {
      canvas.removeEventListener(SPICE_BANK_PRESS, press);
      end?.();
    };
  }, [renderer, camera, client, pointerSession, invalidate]);

  if (!drag?.position) {
    return null;
  }
  return (
    <Html
      position={drag.position}
      center
      className={styles.held}
      style={{ pointerEvents: 'none' }}
      zIndexRange={[40, 30]}
    >
      <DarkSchemeIsland>
        <div role="status" aria-label={`Holding ${drag.count} spice from the Spice Bank`}>
          <SpiceTokenPreview amount={drag.count} />
        </div>
      </DarkSchemeIsland>
    </Html>
  );
}

function onTablePlate([x, , z]: Vector3Tuple) {
  const { minX, maxX, minZ, maxZ } = TABLE_PLATE_BOUNDS;
  return x >= minX && x <= maxX && z >= minZ && z <= maxZ;
}

/* A release over the panels or header lands on them, not on the table hidden underneath. */
function overCanvas(event: PointerEvent, canvas: HTMLCanvasElement) {
  return canvas.ownerDocument.elementFromPoint(event.clientX, event.clientY) === canvas;
}
