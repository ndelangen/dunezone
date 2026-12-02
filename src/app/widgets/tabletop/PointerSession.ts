import type { TablePiece, Vector3Tuple } from '@shared/play/model';
import type { PointerRay } from '@shared/play/tableGeometry';

import type { TabletopContextValue } from './TabletopContext';

const DRAG_THRESHOLD_PX = 4;
const STACK_HOLD_MS = 320;

type PointerInput = Pick<PointerEvent, 'pointerId' | 'button' | 'clientX' | 'clientY' | 'timeStamp'>;
type Controls = Pick<
  TabletopContextValue,
  'beginGesture' | 'updateGesture' | 'finishGesture' | 'cancelDraft' | 'canHandleTable' | 'publishPointer'
> & {
  hasDraft: boolean;
  piece(id: string): TablePiece | undefined;
  point(piece: TablePiece, x: number, y: number): Vector3Tuple | null;
  /** The ray from the camera through the pointer, for the faction token a held piece is let go over; a surface with no gifts leaves it out. */
  pointerRay?(x: number, y: number): PointerRay;
  isPublicPoint(x: number, y: number): boolean;
  onActiveChange(active: boolean): void;
};
type Binding = {
  events: Pick<Window, 'addEventListener' | 'removeEventListener'>;
  canvas: HTMLCanvasElement;
  read(): Controls;
};
type ActivePress = {
  input: PointerInput;
  pieceId: string;
  origin: 'table' | 'panel';
  dragging: boolean;
  draftObserved: boolean;
  /* Where the pointer last was, so a carry can follow the camera moving under a still pointer. */
  last?: Pick<PointerInput, 'clientX' | 'clientY'>;
};

/** Owns one table's active pointer from pickup through drop or cancellation. */
export class PointerSession {
  private binding: Binding | null = null;
  private active: ActivePress | null = null;
  private holdTimer: ReturnType<typeof setTimeout> | null = null;
  private holdFrame: number | null = null;

  /* Set while a drag the session does not run itself holds the pointer, such as spice carried out of the Spice Bank. */
  private claimed = false;

  get busy() {
    return this.active !== null || this.claimed;
  }

  /** Holds the pointer for a drag run elsewhere, so pieces neither start a carry nor take the cursor meanwhile; null when it is already busy. */
  claim(): (() => void) | null {
    if (this.busy) {
      return null;
    }
    this.claimed = true;
    /* The camera keeps still while the drag holds the pointer, as for a piece's carry. */
    const binding = this.binding;
    binding?.read().onActiveChange(true);
    return () => {
      if (!this.claimed) {
        return;
      }
      this.claimed = false;
      binding?.read().onActiveChange(false);
    };
  }

  bind(binding: Binding) {
    this.cancel();
    this.binding?.events.removeEventListener('keydown', this.keyDown);
    this.binding = binding;
    binding.events.addEventListener('keydown', this.keyDown);
    return () => {
      if (this.binding === binding) {
        this.cancel();
        binding.events.removeEventListener('keydown', this.keyDown);
        this.binding = null;
      }
    };
  }

  press(input: PointerInput, pieceId: string) {
    if (!this.start(input, pieceId, 'table')) {
      return false;
    }
    this.holdTimer = setTimeout(() => {
      this.holdTimer = null;
      /* A busy frame can delay a quick pointer move past this timer. Let queued native input run before
       * lifting: its own timestamp still decides whether the player moved before the hold threshold. */
      this.holdFrame = requestAnimationFrame(() => {
        this.holdFrame = null;
        const controls = this.binding?.read();
        if (
          !controls?.canHandleTable ||
          !controls.piece(pieceId) ||
          !controls.isPublicPoint(input.clientX, input.clientY)
        ) {
          this.cancel();
          return;
        }
        const point = this.point(input);
        if (point) {
          this.beginDrag('whole');
          controls.updateGesture(point);
        }
      });
    }, STACK_HOLD_MS);
    return true;
  }

  carry(input: PointerInput, pieceId: string, pickup: 'top' | 'whole') {
    if (this.start(input, pieceId, 'panel')) {
      this.beginDrag(pickup);
    }
  }

  /**
   * Whether the held piece has moved away from where it was pressed.
   * A piece carried out of a panel always has, and one lifted by holding still has once past the drag threshold.
   */
  movedFromPress() {
    const active = this.active;
    if (!active?.dragging) {
      return false;
    }
    if (active.origin === 'panel') {
      return true;
    }
    const last = active.last ?? active.input;
    return Math.hypot(last.clientX - active.input.clientX, last.clientY - active.input.clientY) >= DRAG_THRESHOLD_PX;
  }

  isDragging(pieceId: string) {
    return this.active?.pieceId === pieceId && this.active.dragging;
  }

  /** Moves a carried piece to the table point now under the still pointer, after the camera moved beneath it. */
  refreshCarry() {
    const active = this.active;
    if (!active?.dragging || !active.last || !this.binding) {
      return;
    }
    const controls = this.binding.read();
    const piece = controls.piece(active.pieceId);
    const point = piece ? controls.point(piece, active.last.clientX, active.last.clientY) : null;
    if (point) {
      controls.updateGesture(point);
    }
  }

  reconcile() {
    if (!this.active || !this.binding) {
      return;
    }
    const controls = this.binding.read();
    if (!controls.canHandleTable || !controls.piece(this.active.pieceId)) {
      this.cancel();
    } else if (controls.hasDraft) {
      this.active.draftObserved = true;
    } else if (this.active.draftObserved) {
      /* Scene renders can lag pickup; only a draft that was observed can disappear. */
      this.release('default');
    }
  }

  cancel = () => {
    if (!this.active || !this.binding) {
      return;
    }
    const dragging = this.active.dragging;
    const controls = this.binding.read();
    this.release('default');
    if (dragging) {
      controls.cancelDraft();
    }
    controls.publishPointer(null);
  };

  private start(input: PointerInput, pieceId: string, origin: ActivePress['origin']) {
    if (input.button !== 0 || this.busy || !this.binding) {
      return false;
    }
    const controls = this.binding.read();
    if (!controls.canHandleTable || !controls.piece(pieceId)) {
      return false;
    }
    this.active = { input, pieceId, origin, dragging: false, draftObserved: false, last: input };
    this.listen(this.binding);
    controls.onActiveChange(true);
    try {
      this.binding.canvas.setPointerCapture(input.pointerId);
    } catch {
      this.release('default');
      return false;
    }
    return true;
  }

  private listen({ events, canvas }: Binding) {
    events.addEventListener('pointermove', this.move);
    events.addEventListener('pointerup', this.drop);
    events.addEventListener('pointercancel', this.pointerCancelled);
    events.addEventListener('blur', this.cancel);
    canvas.addEventListener('lostpointercapture', this.pointerCancelled);
  }

  private release(cursor: string) {
    this.cancelHold();
    const active = this.active;
    const binding = this.binding;
    if (!active || !binding) {
      return;
    }
    this.active = null;
    const { events, canvas } = binding;
    events.removeEventListener('pointermove', this.move);
    events.removeEventListener('pointerup', this.drop);
    events.removeEventListener('pointercancel', this.pointerCancelled);
    events.removeEventListener('blur', this.cancel);
    canvas.removeEventListener('lostpointercapture', this.pointerCancelled);
    try {
      canvas.releasePointerCapture(active.input.pointerId);
    } catch {
      /* The browser may already have released capture after cancellation. */
    }
    canvas.style.cursor = cursor;
    binding.read().onActiveChange(false);
  }

  private matches(input: Pick<PointerInput, 'pointerId'>) {
    return this.active?.input.pointerId === input.pointerId;
  }

  private beginDrag(pickup: 'top' | 'whole') {
    this.cancelHold();
    if (!this.active || !this.binding) {
      return;
    }
    this.active.dragging = true;
    this.binding.read().beginGesture(this.active.pieceId, pickup);
    this.binding.canvas.style.cursor = 'grabbing';
  }

  private cancelHold() {
    if (this.holdTimer !== null) {
      clearTimeout(this.holdTimer);
      this.holdTimer = null;
    }
    if (this.holdFrame !== null) {
      cancelAnimationFrame(this.holdFrame);
      this.holdFrame = null;
    }
  }

  private dragAfterThreshold(input: PointerInput) {
    const active = this.active;
    if (!active) {
      return false;
    }
    if (active.dragging) {
      return true;
    }
    const distance = Math.hypot(input.clientX - active.input.clientX, input.clientY - active.input.clientY);
    if (distance < DRAG_THRESHOLD_PX) {
      return false;
    }
    this.beginDrag(input.timeStamp - active.input.timeStamp >= STACK_HOLD_MS ? 'whole' : 'top');
    return true;
  }

  private point(input: PointerInput) {
    if (!this.active || !this.binding) {
      return null;
    }
    const controls = this.binding.read();
    const piece = controls.piece(this.active.pieceId);
    return piece ? controls.point(piece, input.clientX, input.clientY) : null;
  }

  private move = (event: PointerEvent) => {
    if (!this.matches(event) || !this.binding) {
      return;
    }
    const controls = this.binding.read();
    if (this.active?.origin === 'table' && !controls.isPublicPoint(event.clientX, event.clientY)) {
      this.cancel();
      return;
    }
    if (!this.dragAfterThreshold(event)) {
      return;
    }
    if (this.active) {
      this.active.last = { clientX: event.clientX, clientY: event.clientY };
    }
    const point = this.point(event);
    if (point) {
      controls.updateGesture(point);
    }
  };

  private drop = (event: PointerEvent) => {
    if (event.button !== 0) {
      return;
    }
    if (!this.matches(event) || !this.binding) {
      return;
    }
    const controls = this.binding.read();
    const dragging = this.dragAfterThreshold(event);
    const point = dragging ? this.point(event) : null;
    this.release('grab');
    if (!dragging) {
      return;
    }
    if (point) {
      controls.finishGesture(point, {
        x: event.clientX,
        y: event.clientY,
        ray: controls.pointerRay?.(event.clientX, event.clientY),
      });
    } else {
      controls.cancelDraft();
      controls.publishPointer(null);
    }
  };

  private pointerCancelled = (event: PointerEvent) => {
    if (this.matches(event)) {
      this.cancel();
    }
  };

  private keyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') {
      return;
    }
    if (this.active) {
      this.cancel();
    } else {
      this.binding?.read().cancelDraft();
    }
  };
}
