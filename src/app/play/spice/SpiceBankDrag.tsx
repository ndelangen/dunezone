import { Html } from '@react-three/drei/webgpu';
import { useThree } from '@react-three/fiber/webgpu';
import type { Vector3Tuple } from '@shared/play/model';
import { isSpiceBankPosition, SPICE_SPAWN_MAX } from '@shared/play/spiceBank';
import { TRACKER_DISC_TOP_Y } from '@shared/play/tableTrackers';
import { DarkSchemeIsland } from '@ui/surface/DarkSchemeIsland';
import { useEffect, useState } from 'react';
import type { Camera } from 'three';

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

/* What a key does to spice held from the Spice Bank: Escape puts it back, T takes one more once it is lifted. */
function heldKey(event: KeyboardEvent, lifted: boolean): 'cancel' | 'more' | null {
  if (event.key === 'Escape') {
    return 'cancel';
  }
  return event.key.toLowerCase() === 't' && !event.repeat && lifted ? 'more' : null;
}

/*
 * Where spice let go lands: a release over the canvas, on the table's plate and away from the bank; null otherwise.
 * The table would only push spice let go past its edge back onto the plate, so off the plate it stays in the bank.
 * The bank is read at its disc's top, where the pointer sees it, as well as at the drop's height.
 */
function bankDropPosition(released: PointerEvent, canvas: HTMLCanvasElement, camera: Camera): Vector3Tuple | null {
  if (!overCanvas(released, canvas)) {
    return null;
  }
  const position = tableDropPosition(released, canvas, camera);
  const bank = tableDropPosition(released, canvas, camera, TRACKER_DISC_TOP_Y);
  const overBank = (point: Vector3Tuple | null) => Boolean(point && isSpiceBankPosition(point));
  return position && onTablePlate(position) && !overBank(position) && !overBank(bank) ? position : null;
}

type CarryHost = {
  canvas: HTMLCanvasElement;
  camera: Camera;
  show: (drag: Drag | null) => void;
  /* Sends the spawn of `count` spice at `position`. */
  land: (count: number, position: Vector3Tuple) => void;
  /* Lets go of the pointer session the carry held. */
  release: () => void;
};

/** One press on the Spice Bank, followed until it lifts, is called off, or lands spice on the table. */
class BankCarry {
  private current: Drag = { count: 1, position: null, lifted: false };

  constructor(
    private readonly press: SpiceBankPress,
    private readonly host: CarryHost,
    private readonly ended: () => void
  ) {
    window.addEventListener('pointermove', this.move);
    window.addEventListener('pointerup', this.up);
    window.addEventListener('pointercancel', this.lost);
    window.addEventListener('keydown', this.key, true);
    window.addEventListener('contextmenu', this.more, true);
    window.addEventListener('blur', this.cancel);
    host.canvas.style.cursor = 'grabbing';
  }

  readonly cancel = () => this.finish(null);

  private show(next: Drag) {
    this.current = next;
    this.host.show(next.lifted ? next : null);
  }

  private takeOneMore() {
    this.show({ ...this.current, count: Math.min(this.current.count + 1, SPICE_SPAWN_MAX) });
  }

  private readonly move = (moved: PointerEvent) => {
    if (moved.pointerId !== this.press.pointerId) {
      return;
    }
    const travelled = Math.hypot(moved.clientX - this.press.clientX, moved.clientY - this.press.clientY);
    const lifted = this.current.lifted || travelled >= DRAG_THRESHOLD_PX;
    this.show({ ...this.current, lifted, position: tableDropPosition(moved, this.host.canvas, this.host.camera) });
  };

  private readonly up = (lifted: PointerEvent) => {
    if (lifted.pointerId === this.press.pointerId) {
      this.finish(lifted);
    }
  };

  private readonly lost = (lifted: PointerEvent) => {
    if (lifted.pointerId === this.press.pointerId) {
      this.cancel();
    }
  };

  /*
   * Right-click while holding spice takes one more, as on a stack; it opens no menu.
   * Before the spice is lifted, a context menu (a long press, or Control and a click) calls the press off and opens the bank's own menu.
   */
  private readonly more = (event: MouseEvent) => {
    if (!this.current.lifted) {
      this.cancel();
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    this.takeOneMore();
  };

  private readonly key = (event: KeyboardEvent) => {
    const action = heldKey(event, this.current.lifted);
    if (!action) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (action === 'cancel') {
      this.cancel();
    } else {
      this.takeOneMore();
    }
  };

  private finish(lifted: PointerEvent | null) {
    window.removeEventListener('pointermove', this.move);
    window.removeEventListener('pointerup', this.up);
    window.removeEventListener('pointercancel', this.lost);
    window.removeEventListener('keydown', this.key, true);
    window.removeEventListener('contextmenu', this.more, true);
    window.removeEventListener('blur', this.cancel);
    this.host.canvas.style.cursor = '';
    this.host.release();
    this.host.show(null);
    this.ended();
    const position =
      lifted && this.current.lifted ? bankDropPosition(lifted, this.host.canvas, this.host.camera) : null;
    if (position) {
      this.host.land(this.current.count, position);
    }
  }
}

/**
 * Spice dragged out of the Spice Bank as off a stack: a press on the bank and a move takes 1 spice, and right-click or T while it is held takes 1 more.
 * Let go on the table, it lands there;
 * let go over the bank, off the table, or called off by Escape, it stays in the bank.
 * Only the drop is sent, so the table changes once.
 */
export function SpiceBankDrag({ client }: Readonly<{ client: TableSession; table: TableProjection }>) {
  const [drag, setDrag] = useState<Drag | null>(null);
  useBankCarry(client, setDrag);
  return drag?.position ? <HeldSpice count={drag.count} position={drag.position} /> : null;
}

/* Starts a carry on each press of the Spice Bank while this viewer can handle the table and no other drag holds the pointer. */
function useBankCarry(client: TableSession, setDrag: (drag: Drag | null) => void) {
  const { camera, renderer, invalidate } = useThree();
  const pointerSession = usePointerSession();
  useEffect(() => {
    const canvas = renderer.domElement;
    let carry: BankCarry | null = null;
    const land = (count: number, position: Vector3Tuple) => {
      if (client.getTable()?.canHandleTable) {
        client.command({ kind: 'spice-spawn', count, position });
      }
    };
    const show = (next: Drag | null) => {
      setDrag(next);
      invalidate();
    };
    const press = (event: Event) => {
      const release = !carry && client.getTable()?.canHandleTable ? pointerSession.claim() : null;
      if (release) {
        const host: CarryHost = { canvas, camera, release, show, land };
        carry = new BankCarry((event as CustomEvent<SpiceBankPress>).detail, host, () => {
          carry = null;
        });
      }
    };
    canvas.addEventListener(SPICE_BANK_PRESS, press);
    return () => {
      canvas.removeEventListener(SPICE_BANK_PRESS, press);
      carry?.cancel();
    };
  }, [renderer, camera, client, pointerSession, invalidate, setDrag]);
}

/* The spice in hand, under the pointer on the table, with how much it holds. */
function HeldSpice({ count, position }: Readonly<{ count: number; position: Vector3Tuple }>) {
  return (
    <Html position={position} center className={styles.held} style={{ pointerEvents: 'none' }} zIndexRange={[40, 30]}>
      <DarkSchemeIsland>
        <div role="status" aria-label={`Holding ${count} spice from the Spice Bank`}>
          <SpiceTokenPreview amount={count} />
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
