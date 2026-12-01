/* @jsxImportSource ./three-jsx */
import { useFrame, useThree } from '@react-three/fiber/webgpu';
import type { TablePing } from '@shared/play/protocol';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Vector3 } from 'three';
import type { Camera, Group } from 'three';

import { pingEdgePlacement } from './pingEdgeMarker';
import type { PingEdgeInsets, PingEdgePlacement, PixelRect } from './pingEdgeMarker';
import { pingRadius, pingSpan } from './pingLife';
import type { PingSpan } from './pingLife';
import { currentPingLook, usePingLook } from './pingLook';
import { pingAge, PingLookMark } from './PingLooks';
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

type ShownPing = TablePing & { key: number };

/**
 * Every ping at the table, this page's own included, marked where it landed for five seconds, with a sound (#3046).
 * The mark is in the pinger's faction colour, in the table's ping look: by default a chip with a dot inside a standing ring, with ripples spreading from it.
 * It holds, then fades out over its last second.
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
      }, pingSpan(currentPingLook()).ms);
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

function PingMark({ ping }: { ping: ShownPing }) {
  const look = usePingLook();
  const span = pingSpan(look);
  const invalidate = useThree((state) => state.invalidate);
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const renderer = useThree((state) => state.renderer);
  const eventTarget = useThree((state) => state.events.connected as Node | undefined);
  const started = useRef<number | null>(null);
  const mark = useRef<Group>(null);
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
    const marker = edgeMarker(ping.color, span);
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
  }, [eventTarget, invalidate, ping.color, renderer.domElement, span]);
  useFrame(() => {
    const elapsed = pingAge(started);
    if (mark.current) {
      /* Sized by how far the camera stands, so the mark is as plain from top-down over the whole table as from a close look. */
      const fov = 'fov' in camera ? (camera.fov as number) : 0;
      mark.current.scale.setScalar(pingRadius(camera.position.distanceTo(landed.set(...ping.position)), fov));
    }
    if (edge.current) {
      placeEdgeMarker(edge.current, ping, camera, size);
    }
    /* The look's motion and the fade both need frames, and the mark keeps its size while the camera moves: drawn for the whole life. */
    if (elapsed < span.ms) {
      invalidate();
    }
  });
  const [x, y, z] = ping.position;
  return (
    <group ref={mark} position={[x, y + LIFT, z]}>
      <PingLookMark look={look} color={ping.color} clock={started} />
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

/* The marker's pulses are a second each and its arrow's nudges half a second: as many of each as end before the fade. */
const PULSE_MS = 1000;
const NUDGE_MS = 500;

/** The edge marker of a ping in `color`; it lives and fades as long as `span`, the life of the ping's look, which without one is the stylesheet's five seconds. */
export function edgeMarker(color: string, span?: PingSpan): EdgeMarker {
  const marker = document.createElement('div');
  marker.className = styles.edgeMarker;
  marker.dataset.pingEdge = '';
  marker.setAttribute('aria-hidden', 'true');
  marker.style.setProperty('--ping-color', color);
  if (span) {
    const hold = span.ms - span.fadeMs;
    marker.style.setProperty('--ping-hold', `${hold}ms`);
    marker.style.setProperty('--ping-fade', `${span.fadeMs}ms`);
    marker.style.setProperty('--ping-pulses', `${Math.max(Math.floor(hold / PULSE_MS), 1)}`);
    marker.style.setProperty('--ping-nudges', `${Math.max(Math.floor(hold / NUDGE_MS), 1)}`);
  }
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
