/* @vitest-environment jsdom */

import type { Vector3Tuple } from '@shared/play/model';
import type { PublicPointer } from '@shared/play/protocol';
import { act, cleanup, render } from '@testing-library/react';
import { useCallback } from 'react';
import { Group, PerspectiveCamera, Scene, Vector3 } from 'three';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vite-plus/test';

import { ScenePresence } from './ScenePresence';
import styles from './ScenePresence.module.css';
import { isCursorTablePoint, isPublicTablePoint } from './tablePointerPoint';
import { PlatePosesProvider, useTablePose } from './useTablePose';

const scheduler = vi.hoisted(() => ({
  frames: new Set<(state: unknown, delta: number) => void>(),
  three: {} as Record<string, unknown>,
  invalidations: 0,
}));
const presence = vi.hoisted(() => ({
  pointers: [] as PublicPointer[],
  listeners: new Set<() => void>(),
  canInteract: true,
  publishPointer: vi.fn(),
}));

vi.mock('@react-three/fiber/webgpu', async () => {
  const { useLayoutEffect } = await import('react');
  return {
    useThree: (select?: (state: Record<string, unknown>) => unknown) => {
      const state = {
        invalidate: () => {
          scheduler.invalidations += 1;
        },
        ...scheduler.three,
      };
      return select ? select(state) : state;
    },
    useFrame: (callback: (state: unknown, delta: number) => void) => {
      useLayoutEffect(() => {
        scheduler.frames.add(callback);
        return () => {
          scheduler.frames.delete(callback);
        };
      }, [callback]);
    },
  };
});

vi.mock('@react-three/drei/webgpu', () => ({ Html: () => null }));

vi.mock('./TabletopContext', () => {
  const table = {
    get canInteract() {
      return presence.canInteract;
    },
    viewer: { color: '#abcdef', avatarUrl: '' },
  };
  const commands = { publishPointer: presence.publishPointer };
  const actions = {
    subscribePointers: (listener: () => void) => {
      presence.listeners.add(listener);
      return () => {
        presence.listeners.delete(listener);
      };
    },
    getPointers: () => presence.pointers,
  };
  return {
    useTabletopSelector: (select: (value: typeof table) => unknown) => select(table),
    useTabletopCommands: () => commands,
    useTabletopActions: () => actions,
  };
});

afterEach(() => {
  cleanup();
  scheduler.frames.clear();
  scheduler.three = {};
  scheduler.invalidations = 0;
  presence.pointers = [];
  presence.listeners.clear();
  presence.canInteract = true;
  presence.publishPointer.mockClear();
  document.body.replaceChildren();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  Reflect.deleteProperty(document, 'elementFromPoint');
});

function renderRemotePose(position: Vector3Tuple) {
  const group = new Group();

  function RemotePose({ at }: { at: Vector3Tuple }) {
    const poseRef = useTablePose(at, 0, true);
    return (
      <span
        ref={(element) => {
          poseRef.current = element ? group : null;
        }}
      />
    );
  }

  const view = render(<RemotePose at={position} />);
  return {
    group,
    moveTo: (next: Vector3Tuple) => view.rerender(<RemotePose at={next} />),
    runFrames: (count: number, delta: number) => {
      for (let frame = 0; frame < count; frame += 1) {
        act(() => {
          for (const callback of scheduler.frames) {
            callback({}, delta);
          }
        });
      }
    },
  };
}

describe('remote pose smoothing', () => {
  /* A smooth frame rate, a slow one, and the slowest two up to the 0.25 s frame clamp. */
  test.each([
    { fps: 60, frames: 12 },
    { fps: 10, frames: 2 },
    { fps: 5, frames: 1 },
    { fps: 4, frames: 1 },
  ])(
    'at $fps fps a remote pose first reaches 99 percent of a move on frame $frames, about 0.2 s in',
    ({ fps, frames }) => {
      const pose = renderRemotePose([0, 0, 0]);
      pose.moveTo([1, 0, 0]);

      pose.runFrames(frames - 1, 1 / fps);
      expect(pose.group.position.x).toBeLessThan(0.99);

      pose.runFrames(1, 1 / fps);
      expect(pose.group.position.x).toBeGreaterThan(0.99);
      expect(pose.group.position.x).toBeLessThanOrEqual(1);
    }
  );
});

describe('a rider on a plate another player carries', () => {
  type Pose = { at: Vector3Tuple; turn: number };
  let plate = new Group();
  let rider = new Group();
  beforeEach(() => {
    plate = new Group();
    rider = new Group();
  });

  function Posed({
    pose,
    group,
    links,
    remote = Boolean(links?.plateId),
    immediate = false,
  }: {
    pose: Pose;
    group: Group;
    links: Parameters<typeof useTablePose>[4];
    remote?: boolean;
    immediate?: boolean;
  }) {
    const poseRef = useTablePose(pose.at, pose.turn, remote, immediate, links);
    /* A stable ref, as the scene's own groups have: an inline one is let go and taken again on every render. */
    const attach = useCallback(
      (element: HTMLSpanElement | null) => {
        poseRef.current = element ? group : null;
      },
      [group, poseRef]
    );
    return <span ref={attach} />;
  }

  /*
   * The plate is carried by someone else while `riding`, so the rider follows it; otherwise both rest on their own.
   * The plate is in another player's hand unless `plateHeld` says otherwise.
   * `riderInHand` has this page's own hand hold the rider, which puts it down at once; `riderFirst` mounts the rider before its plate.
   */
  function Plate({
    plate: platePose,
    rider: riderPose,
    riding = true,
    riderInHand = false,
    riderFirst = false,
    riderRemote = false,
    plateHeld,
  }: {
    plate: Pose;
    rider: Pose;
    riding?: boolean;
    riderInHand?: boolean;
    riderFirst?: boolean;
    /* Whether another player holds the rider. */
    riderRemote?: boolean;
    /* Whose hand the plate is in: this page's own sets it down at once, while another player's glides; `false` has it rest after this page's hand let go. */
    plateHeld?: 'own' | false;
  }) {
    const pieces = [
      <Posed
        key="plate"
        pose={platePose}
        group={plate}
        links={{ plateId: 'hms' }}
        remote={plateHeld === undefined}
        immediate={plateHeld === 'own'}
      />,
      <Posed
        key="rider"
        pose={riderPose}
        group={rider}
        links={{ follows: riding ? 'hms' : undefined }}
        remote={riderRemote}
        immediate={riderInHand}
      />,
    ];
    return <PlatePosesProvider>{riderFirst ? pieces.reverse() : pieces}</PlatePosesProvider>;
  }

  const runFrames = (count: number) => {
    for (let frame = 0; frame < count; frame += 1) {
      act(() => {
        for (const callback of scheduler.frames) {
          callback({}, 1 / 60);
        }
      });
    }
  };
  /* How far the rider is from where it sits on the plate as shown, at 0.75 towards the plate's point. */
  const offPlate = () => {
    const turn = plate.rotation.y;
    return Math.hypot(
      rider.position.x - (plate.position.x + 0.75 * Math.sin(turn) * -1),
      rider.position.z - (plate.position.z - 0.75 * Math.cos(turn))
    );
  };

  test('keeps its place on the plate while the plate turns, rather than cutting across it', () => {
    const view = render(<Plate plate={{ at: [0, 0, 0], turn: 0 }} rider={{ at: [0, 0, -0.75], turn: 0 }} />);
    view.rerender(<Plate plate={{ at: [0, 0, 0], turn: Math.PI }} rider={{ at: [0, 0, 0.75], turn: Math.PI }} />);
    runFrames(1);
    expect(plate.rotation.y).toBeGreaterThan(0);
    expect(plate.rotation.y).toBeLessThan(Math.PI);
    expect(offPlate()).toBeCloseTo(0);
    expect(rider.rotation.y).toBeCloseTo(plate.rotation.y);
  });

  test('glides on from where it was last shown to its own place once the ride ends', () => {
    const view = render(<Plate plate={{ at: [0, 0, 0], turn: 0 }} rider={{ at: [0, 0, -0.75], turn: 0 }} />);
    view.rerender(<Plate plate={{ at: [0, 0, 0], turn: Math.PI }} rider={{ at: [0, 0, 0.75], turn: Math.PI }} />);
    runFrames(1);
    view.rerender(
      <Plate plate={{ at: [0, 0, 0], turn: Math.PI }} rider={{ at: [0, 0, 0.75], turn: Math.PI }} riding={false} />
    );
    const before = rider.position.clone();
    runFrames(1);
    const amount = 1 - Math.exp(-24 / 60);
    expect(rider.position.x).toBeCloseTo(before.x * (1 - amount));
    expect(rider.position.z).toBeCloseTo(before.z + (0.75 - before.z) * amount);
    runFrames(60);
    expect(rider.position.z).toBeCloseTo(0.75);
    expect(rider.rotation.y).toBeCloseTo(Math.PI);
  });

  test('starts its glide from where it was last drawn, even when it moved and was let go before a frame', () => {
    const at = (plateX: number, riding = true) => (
      <Plate
        plate={{ at: [plateX, 0, 0], turn: 0 }}
        rider={{ at: [plateX, 0, -0.75], turn: 0 }}
        riding={riding}
        riderFirst
      />
    );
    const view = render(at(0));
    runFrames(30);
    const drawn = rider.position.clone();
    view.rerender(at(2));
    view.rerender(at(2, false));
    expect(rider.position.toArray()).toEqual(drawn.toArray());
  });

  test('starts at its own place when its ride ends before its first frame', () => {
    const view = render(<Plate plate={{ at: [2, 0, 0], turn: 0 }} rider={{ at: [2, 0, -0.75], turn: 0 }} />);
    view.rerender(<Plate plate={{ at: [2, 0, 0], turn: 0 }} rider={{ at: [2, 0, -0.75], turn: 0 }} riding={false} />);
    runFrames(1);
    expect(rider.position.toArray()).toEqual([2, 0, -0.75]);
  });

  test("snaps back with a plate in this page's own hand when the carry is cancelled", () => {
    const held = (plateX: number, riding: boolean, plateHeld: 'own' | false) => (
      <Plate
        plate={{ at: [plateX, 0, 0], turn: 0 }}
        rider={{ at: [plateX, 0, -0.75], turn: 0 }}
        riding={riding}
        plateHeld={plateHeld}
      />
    );
    const view = render(held(0, true, 'own'));
    view.rerender(held(3, true, 'own'));
    runFrames(1);
    expect(rider.position.x).toBeCloseTo(3);
    view.rerender(held(0, false, false));
    runFrames(1);
    expect(plate.position.x).toBe(0);
    expect(rider.position.toArray()).toEqual([0, 0, -0.75]);
  });

  test("glides to another player's hand when they take it off a plate in this page's own hand", () => {
    const view = render(
      <Plate plate={{ at: [0, 0, 0], turn: 0 }} rider={{ at: [0, 0, -0.75], turn: 0 }} plateHeld="own" />
    );
    view.rerender(<Plate plate={{ at: [3, 0, 0], turn: 0 }} rider={{ at: [3, 0, -0.75], turn: 0 }} plateHeld="own" />);
    runFrames(1);
    expect(rider.position.x).toBeCloseTo(3);
    view.rerender(
      <Plate
        plate={{ at: [3, 0, 0], turn: 0 }}
        rider={{ at: [5, 0.4, -0.75], turn: 0 }}
        plateHeld="own"
        riding={false}
        riderRemote
      />
    );
    runFrames(1);
    expect(rider.position.x).toBeCloseTo(3 + 2 * (1 - Math.exp(-24 / 60)));
  });

  test("is set down at once where this page's own hand puts it, during a ride or after one", () => {
    const view = render(<Plate plate={{ at: [0, 0, 0], turn: 0 }} rider={{ at: [0, 0, -0.75], turn: 0 }} />);
    view.rerender(<Plate plate={{ at: [0, 0, 0], turn: Math.PI }} rider={{ at: [0, 0, 0.75], turn: Math.PI }} />);
    runFrames(1);
    view.rerender(
      <Plate
        plate={{ at: [0, 0, 0], turn: Math.PI }}
        rider={{ at: [0.43, 0.4, 0], turn: 0 }}
        riding={false}
        riderInHand
      />
    );
    expect(rider.position.toArray()).toEqual([0.43, 0.4, 0]);
    runFrames(60);
    view.rerender(
      <Plate plate={{ at: [0, 0, 0], turn: Math.PI }} rider={{ at: [0.43, 0, 0], turn: 0 }} riding={false} />
    );
    runFrames(60);
    view.rerender(
      <Plate
        plate={{ at: [0, 0, 0], turn: Math.PI }}
        rider={{ at: [-0.43, 0.4, 0], turn: 0 }}
        riding={false}
        riderInHand
      />
    );
    expect(rider.position.toArray()).toEqual([-0.43, 0.4, 0]);
  });

  test('stands at its own place while its plate is not drawn', () => {
    const Alone = ({ at }: { at: Vector3Tuple }) => (
      <PlatePosesProvider>
        <Posed pose={{ at, turn: 0.3 }} group={rider} links={{ follows: 'hms' }} />
      </PlatePosesProvider>
    );
    const view = render(<Alone at={[1, 0, 1]} />);
    view.rerender(<Alone at={[2, 0, -1]} />);
    runFrames(1);
    expect(rider.position.toArray()).toEqual([2, 0, -1]);
    expect(rider.rotation.y).toBeCloseTo(0.3);
  });

  test('takes a new place on a still plate in the next frame', () => {
    const view = render(<Plate plate={{ at: [2, 0, 0], turn: 0 }} rider={{ at: [2, 0, -0.75], turn: 0 }} />);
    runFrames(30);
    view.rerender(<Plate plate={{ at: [2, 0, 0], turn: 0 }} rider={{ at: [2.2, 0, -0.5], turn: 0.4 }} />);
    runFrames(1);
    expect(rider.position.x).toBeCloseTo(2.2);
    expect(rider.position.z).toBeCloseTo(-0.5);
    expect(rider.rotation.y).toBeCloseTo(0.4);
  });
});

/** Renders the scene's presence layer on an 800 by 400 canvas at (100, 50), seen by a camera that looks at the origin. */
function renderPresence(showLocal = false) {
  const camera = new PerspectiveCamera(50, 2, 0.1, 100);
  camera.position.set(0, 0, 10);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const canvas = document.createElement('canvas');
  canvas.getBoundingClientRect = () => new DOMRect(100, 50, 800, 400);
  const area = document.createElement('div');
  area.append(canvas);
  document.body.append(area);
  scheduler.three = {
    camera,
    renderer: { domElement: canvas },
    scene: new Scene(),
    size: { width: 800, height: 400, top: 50, left: 100 },
    events: {},
  };
  Object.defineProperty(document, 'elementFromPoint', {
    configurable: true,
    value: () => canvas,
  });
  const { rerender } = render(<ScenePresence showLocal={showLocal} />);
  return { camera, rerender };
}

describe('the viewer cursor', () => {
  test('publishes the stationary hand again when interaction resumes', () => {
    const { rerender } = renderPresence(true);
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 500, clientY: 220 }));
    const position = presence.publishPointer.mock.lastCall?.[0];
    expect(position).toEqual(expect.any(Array));
    presence.canInteract = false;
    rerender(<ScenePresence showLocal />);
    expect(presence.publishPointer.mock.lastCall?.[0]).toBeNull();
    presence.canInteract = true;
    rerender(<ScenePresence showLocal />);
    expect(presence.publishPointer.mock.lastCall?.[0]).toEqual(position);
  });
  test.each([0, 15])('positions the avatar at the pointer with a %s px fixed-position origin', (gutter) => {
    let fixedOrigin = gutter;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.dataset.tableHand !== 'local') {
        /* The spy sits on HTMLElement.prototype, so Element.prototype still holds the browser's own measurement. */
        return Element.prototype.getBoundingClientRect.call(this);
      }
      const translation = this.style.transform.match(/translate3d\(([-\d.]+)px, ([-\d.]+)px, 0(?:px)?\)/);
      return new DOMRect(fixedOrigin + Number(translation?.[1] ?? 0), Number(translation?.[2] ?? 0), 26, 32);
    });
    renderPresence(true);
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 500, clientY: 250 }));
    const avatar = document.querySelector<HTMLElement>('[data-table-hand=local]');
    expect(avatar?.getBoundingClientRect().x).toBe(492);
    expect(avatar?.getBoundingClientRect().y).toBe(248);
    fixedOrigin = gutter === 0 ? 15 : 0;
    window.dispatchEvent(new Event('resize'));
    expect(avatar?.getBoundingClientRect().x).toBe(492);
    expect(avatar?.getBoundingClientRect().y).toBe(248);
  });

  test('uses a native cursor and moves the avatar during input without a scene frame', () => {
    renderPresence(true);
    const canvas = (scheduler.three.renderer as { domElement: HTMLCanvasElement }).domElement;
    for (const [x, y] of [
      [500, 250],
      [640, 300],
      [400, 250],
    ]) {
      window.dispatchEvent(new MouseEvent('pointermove', { clientX: x, clientY: y }));
      expect(canvas.style.getPropertyValue('--table-hand-cursor')).toContain('url(');
      expect(canvas.classList.contains(styles.localCursor)).toBe(true);
      const avatar = document.querySelector<HTMLElement>('[data-table-hand=local]');
      expect(avatar?.style.transform).toBe(`translate3d(${x - 8}px, ${y - 2}px, 0px)`);
      expect(avatar?.hidden).toBe(false);
    }
    window.dispatchEvent(new Event('blur'));
    expect(canvas.classList.contains(styles.localCursor)).toBe(false);
    expect(document.querySelector<HTMLElement>('[data-table-hand=local]')?.hidden).toBe(true);
    cleanup();
    expect(canvas.style.getPropertyValue('--table-hand-cursor')).toBe('');
    expect(document.querySelector('[data-table-hand=local]')).toBeNull();
  });
});

describe("another player's hand", () => {
  const animationFrames: FrameRequestCallback[] = [];
  let now = 0;
  beforeEach(() => {
    animationFrames.length = 0;
    now = 0;
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => animationFrames.push(callback));
    vi.stubGlobal('cancelAnimationFrame', () => {});
    vi.stubGlobal('devicePixelRatio', 1);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const point = (positions: Vector3Tuple[]) => {
    act(() => {
      presence.pointers = positions.map((position) => ({
        connectionId: 'other',
        viewerSeat: 'harkonnen',
        displayName: 'Bob',
        color: '#bbcf87',
        position,
        updatedAt: 0,
      }));
      for (const listener of presence.listeners) {
        listener();
      }
    });
  };
  /* Runs the hands' own animation frames at 60 fps until they stop asking for one or the count runs out, and says how many ran. */
  const runAnimationFrames = (count: number) => {
    let ran = 0;
    while (ran < count && animationFrames.length > 0) {
      now += 1000 / 60;
      for (const frame of animationFrames.splice(0)) {
        frame(now);
      }
      ran += 1;
    }
    return ran;
  };
  const runSceneFrame = () => {
    act(() => {
      for (const callback of scheduler.frames) {
        callback({}, 1 / 60);
      }
    });
  };
  /* The element placed over the canvas, which holds the label's wrapper and the label. */
  const handElement = () =>
    document.querySelector<HTMLElement>('[data-table-hand=remote]')?.parentElement?.parentElement ?? null;
  const screenX = () => Number(handElement()?.style.transform.match(/translate3d\(([-\d.]+)px/)?.[1]);

  test('is placed over the canvas where its pointer is, stacked as the scene placed it', () => {
    renderPresence();
    point([[0, 0, 0]]);
    runAnimationFrames(1);
    const element = handElement();
    expect(element?.parentElement?.querySelector('canvas')).not.toBeNull();
    expect(element?.style.transform).toBe('translate3d(400px, 200px, 0px) scale(1)');
    /* Ten units from a camera whose range is 0.1 to 100, in the hands' z-index range of 6 down to 0. */
    expect(element?.style.zIndex).toBe(`${Math.round((-6 / 99.9) * 10 + (6 / 99.9) * 100)}`);
    expect(element?.firstElementChild).toHaveProperty('style.pointerEvents', 'none');
  });

  test('glides to each new place in its own frames, without drawing the scene, and then stops', () => {
    const { camera } = renderPresence();
    point([[0, 0, 0]]);
    runAnimationFrames(1);
    const invalidations = scheduler.invalidations;
    const unit = new Vector3(1, 0, 0).project(camera).x * 400;
    const amount = 1 - Math.exp(-24 / 60);
    point([[1, 0, 0]]);
    /* The first frame after the hands were still counts for no longer than the last frame they ran, and none had run yet. */
    runAnimationFrames(1);
    expect(screenX()).toBe(400);
    runAnimationFrames(1);
    expect(screenX()).toBe(Math.round(400 + unit * amount));
    expect(runAnimationFrames(120)).toBeLessThan(120);
    expect(animationFrames).toHaveLength(0);
    expect(screenX()).toBe(Math.round(400 + unit));
    point([[2, 0, 0]]);
    runAnimationFrames(1);
    expect(screenX()).toBe(Math.round(400 + unit + unit * amount));
    expect(scheduler.invalidations).toBe(invalidations);
  });

  test('follows the camera in the scene frames', () => {
    const { camera } = renderPresence();
    point([[0, 0, 0]]);
    runAnimationFrames(1);
    camera.position.set(1, 0, 10);
    runSceneFrame();
    expect(screenX()).toBeLessThan(399);
    expect(animationFrames).toHaveLength(0);
  });

  test('is hidden while it is behind the camera, and goes when its pointer does', () => {
    renderPresence();
    point([[0, 0, 20]]);
    runAnimationFrames(1);
    expect(handElement()?.style.display).toBe('none');
    point([]);
    expect(document.querySelector('[data-table-hand=remote]')).toBeNull();
  });
});

describe('the table diagnostic that browser verification projects through', () => {
  test.each([
    ['a development', true, undefined],
    ['the local-auth', false, 'true'],
  ] as const)('%s build installs it, and it projects through the rendered camera', (_build, dev, localAuth) => {
    vi.stubEnv('DEV', dev);
    vi.stubEnv('VITE_E2E_LOCAL_AUTH', localAuth);
    const { camera } = renderPresence();

    const centre = window.__duneTable?.worldToScreen([0, 0, 0]);
    expect(centre?.x).toBeCloseTo(500);
    expect(centre?.y).toBeCloseTo(250);

    camera.position.set(1, 0, 10);
    camera.updateMatrixWorld();
    expect(window.__duneTable?.worldToScreen([0, 0, 0]).x).toBeLessThan(499);
  });

  test('a production build does not install it', () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_E2E_LOCAL_AUTH', undefined);
    renderPresence();

    expect(window.__duneTable).toBeUndefined();
  });
});

describe('cursor points', () => {
  function placed<T extends HTMLElement>(element: T, rectangle: DOMRect) {
    element.getBoundingClientRect = () => rectangle;
    element.getClientRects = () => [rectangle] as unknown as DOMRectList;
    document.body.append(element);
    return element;
  }

  test('a point under the header is no cursor, though a drag may still pass under it (#1665)', () => {
    const canvas = placed(document.createElement('canvas'), new DOMRect(0, 0, 800, 600));
    const header = placed(document.createElement('header'), new DOMRect(0, 0, 800, 80));
    header.dataset.hidesCursor = '';
    try {
      expect(isCursorTablePoint(canvas, 400, 40)).toBe(false);
      expect(isPublicTablePoint(canvas, 400, 40)).toBe(true);
      expect(isCursorTablePoint(canvas, 400, 300)).toBe(true);
      header.hidden = true;
      expect(isCursorTablePoint(canvas, 400, 40)).toBe(true);
    } finally {
      canvas.remove();
      header.remove();
    }
  });
});
