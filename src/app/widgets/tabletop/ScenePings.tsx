/* @jsxImportSource ./three-jsx */
import { useFrame, useThree } from '@react-three/fiber/webgpu';
import type { TablePing } from '@shared/play/protocol';
import { playUiColors } from '@shared/uiPalette';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Vector3 } from 'three';
import type { Camera, Group, Mesh, MeshBasicMaterial } from 'three';

import { useMotionAllowed } from '@app/styles/motion';

import { ignoreRaycast } from './ignoreRaycast';
import { pingEdgePlacement } from './pingEdgeMarker';
import type { PingEdgeInsets, PingEdgePlacement, PixelRect } from './pingEdgeMarker';
import { PING_MS, pingAt, pingRadius, RIPPLE_COUNT } from './pingLife';
import { playPingSound } from './pingSound';
import styles from './ScenePings.module.css';
import { tableChromeInsets, tableChromeObstacles, watchTableChrome } from './seatedHeader';
import { useTabletopActions } from './TabletopContext';

/* A table full of players pinging at once shows the newest this many: six seats at the fastest ping rate, for as long as a ping lasts. */
const MOST_PINGS = 48;
/* How far the marker keeps inside the canvas edge and the chrome over it, in pixels: its arrow reaches 34 px from its centre at the end of its nudge. */
const EDGE_CLEARANCE = 40;
/* Lifted off the surface it lands on; the mark is drawn over whatever stands there anyway, as card wells and cards rise above it. */
const LIFT = 0.006;
const FLAT: [number, number, number] = [-Math.PI / 2, 0, 0];
/* The mark's parts as shares of its radius: the chip on the spot itself, as on the edge marker, and the standing ring round it. */
const CHIP_RADIUS = 0.4;
const CHIP_RIM = 0.07;
const DOT_RADIUS = 0.24;
const RING_INNER = 0.86;
const RING_RIM = 0.05;
const RIPPLES = Array.from({ length: RIPPLE_COUNT }, (_, index) => index);

type ShownPing = TablePing & { key: number };

/**
 * Every ping at the table, this page's own included, marked where it landed for five seconds, with a sound (#3046).
 * The mark is a chip with a dot in the pinger's faction colour inside a standing ring of that colour, with ripples spreading from it;
 * it holds, then fades out over its last second.
 * A ping out of view also shows on the canvas edge for as long, pulsing, with an arrow towards where it landed (#2672).
 */
export function ScenePings() {
  const { subscribePings } = useTabletopActions();
  const [pings, setPings] = useState<ShownPing[]>([]);
  useEffect(() => {
    let next = 0;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const stop = subscribePings((ping) => {
      const key = next;
      next += 1;
      playPingSound(ping.sound);
      setPings((shown) => [...shown.slice(1 - MOST_PINGS), { ...ping, key }]);
      const timer = setTimeout(() => {
        timers.delete(timer);
        setPings((shown) => shown.filter((candidate) => candidate.key !== key));
      }, PING_MS);
      timers.add(timer);
    });
    return () => {
      stop();
      timers.forEach(clearTimeout);
    };
  }, [subscribePings]);
  return (
    <>
      {pings.map((ping) => (
        <PingMark key={ping.key} ping={ping} />
      ))}
    </>
  );
}

const inView = new Vector3();
const projected = new Vector3();
const landed = new Vector3();

/* One flat part of the mark; `opacity` is what it shows at full strength, kept on the mesh for the frame that fades it. */
function Part({
  color,
  opacity,
  order,
  children,
}: {
  color: string;
  opacity: number;
  order: number;
  children: ReactNode;
}) {
  return (
    <mesh raycast={ignoreRaycast} renderOrder={order} userData={{ opacity }}>
      {children}
      <meshBasicMaterial
        color={color}
        transparent
        opacity={0}
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
        fog={false}
      />
    </mesh>
  );
}

function PingMark({ ping }: { ping: ShownPing }) {
  const motion = useMotionAllowed();
  const invalidate = useThree((state) => state.invalidate);
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const renderer = useThree((state) => state.renderer);
  const eventTarget = useThree((state) => state.events.connected as Node | undefined);
  const started = useRef<number | null>(null);
  const mark = useRef<Group>(null);
  const standing = useRef<Group>(null);
  const ripples = useRef<Group>(null);
  const edge = useRef<EdgeMarker | null>(null);
  /* The scene draws on demand, so a new ping asks for the frames that play it. */
  useEffect(() => invalidate(), [invalidate]);
  /* The edge marker is a page element over the canvas, laid beside the hands; its own animations pulse it and fade it out. */
  useLayoutEffect(() => {
    const container = eventTarget ?? renderer.domElement.parentNode;
    if (!container) {
      return;
    }
    const canvas = renderer.domElement;
    const marker = edgeMarker(ping.color);
    /* The chrome moves with the layout, not with the camera: measured when the ping lands and again whenever the canvas or the chrome resizes. */
    const measure = () => {
      marker.chrome = tableChromeInsets(canvas);
      marker.obstacles = tableChromeObstacles(canvas);
      marker.shown = null;
      invalidate();
    };
    measure();
    const stopWatching = watchTableChrome(canvas, measure);
    container.appendChild(marker.element);
    edge.current = marker;
    return () => {
      stopWatching();
      edge.current = null;
      marker.element.remove();
    };
  }, [eventTarget, invalidate, ping.color, renderer.domElement]);
  useFrame(() => {
    const now = performance.now();
    if (started.current === null) {
      started.current = now;
    }
    const elapsed = now - started.current;
    const at = pingAt(elapsed, motion);
    if (mark.current) {
      /* Sized by how far the camera stands, so the mark is as plain from top-down over the whole table as from a close look. */
      const fov = 'fov' in camera ? (camera.fov as number) : 0;
      mark.current.scale.setScalar(pingRadius(camera.position.distanceTo(landed.set(...ping.position)), fov));
    }
    standing.current?.children.forEach((part) => {
      ((part as Mesh).material as MeshBasicMaterial).opacity = (part.userData.opacity as number) * at.life;
    });
    ripples.current?.children.forEach((part, index) => {
      const ripple = at.ripples[index]!;
      part.visible = ripple.opacity > 0;
      part.scale.setScalar(ripple.scale);
      ((part as Mesh).material as MeshBasicMaterial).opacity = ripple.opacity;
    });
    if (edge.current) {
      placeEdgeMarker(edge.current, ping, camera, size);
    }
    /* The ripples and the fade both need frames, and the mark keeps its size while the camera moves: drawn for the whole life. */
    if (elapsed < PING_MS) {
      invalidate();
    }
  });
  const [x, y, z] = ping.position;
  return (
    <group ref={mark} position={[x, y + LIFT, z]} rotation={FLAT}>
      <group ref={ripples}>
        {RIPPLES.map((index) => (
          <Part key={index} color={ping.color} opacity={0} order={10}>
            <ringGeometry args={[0.93, 1, 64]} />
          </Part>
        ))}
      </group>
      <group ref={standing}>
        {/* The light rims are chrome, as on the edge marker: they keep a dark faction's ring and dot plain on any part of the table. */}
        <Part color={playUiColors.pingEdgeRim} opacity={0.9} order={11}>
          <ringGeometry args={[RING_INNER - RING_RIM, 1 + RING_RIM, 64]} />
        </Part>
        <Part color={ping.color} opacity={1} order={12}>
          <ringGeometry args={[RING_INNER, 1, 64]} />
        </Part>
        <Part color={playUiColors.pingEdgeRim} opacity={1} order={13}>
          <circleGeometry args={[CHIP_RADIUS + CHIP_RIM, 48]} />
        </Part>
        <Part color={playUiColors.pingEdgeChip} opacity={1} order={14}>
          <circleGeometry args={[CHIP_RADIUS, 48]} />
        </Part>
        <Part color={ping.color} opacity={1} order={15}>
          <circleGeometry args={[DOT_RADIUS, 32]} />
        </Part>
      </group>
    </group>
  );
}

export type EdgeMarker = {
  element: HTMLDivElement;
  heading: HTMLDivElement;
  chrome: PingEdgeInsets;
  /* The chrome over the canvas away from its edges, such as the Panel dock. */
  obstacles: readonly PixelRect[];
  /* What the marker last showed, so a frame that changes nothing writes nothing; null after a re-measure, so the next frame writes afresh. */
  shown: string | null;
};

export function edgeMarker(color: string): EdgeMarker {
  const marker = document.createElement('div');
  marker.className = styles.edgeMarker;
  marker.dataset.pingEdge = '';
  marker.setAttribute('aria-hidden', 'true');
  marker.style.setProperty('--ping-color', color);
  const part = (className: string, parent: HTMLElement = marker) => {
    const element = document.createElement('div');
    element.className = className;
    parent.appendChild(element);
    return element;
  };
  part(styles.pulse);
  part(styles.pulse);
  const heading = part(styles.heading);
  part(styles.arrow, heading);
  part(styles.dot, part(styles.chip));
  return { element: marker, heading, chrome: { top: 0, right: 0, bottom: 0, left: 0 }, obstacles: [], shown: null };
}

/* On the edge towards the ping while the view leaves it out; hidden while it shows, where the mark stands on it. */
function placeEdgeMarker(marker: EdgeMarker, ping: TablePing, camera: Camera, size: { width: number; height: number }) {
  const [x, y, z] = ping.position;
  inView.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
  projected.set(x, y, z).project(camera);
  const placement = pingEdgePlacement(
    inView.toArray(),
    [projected.x, projected.y],
    size,
    marker.chrome,
    EDGE_CLEARANCE,
    marker.obstacles
  );
  showEdgeMarker(marker, placement);
}

/** Writes a placement to the marker, or hides it for none; a frame that changes nothing writes nothing. */
export function showEdgeMarker(marker: EdgeMarker, placement: PingEdgePlacement | null) {
  const shown = placement ? `${placement.x.toFixed(1)},${placement.y.toFixed(1)},${placement.angle.toFixed(3)}` : '';
  if (shown === marker.shown) {
    return;
  }
  marker.shown = shown;
  marker.element.toggleAttribute('data-shown', placement !== null);
  if (placement) {
    marker.element.style.transform = `translate3d(${placement.x}px,${placement.y}px,0)`;
    marker.heading.style.rotate = `${placement.angle}rad`;
  }
}
