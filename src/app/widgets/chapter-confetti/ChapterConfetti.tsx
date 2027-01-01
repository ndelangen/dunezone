import { FOIL_COLORS } from '@shared/uiPalette';
import { useEffect, useRef } from 'react';

import { useMotionAllowed } from '@app/styles/motion';

import styles from './ChapterConfetti.module.css';

/*
 * A burst of foil over the whole page as a chapter is done: two streams from the window's lower corners that arc in and flutter down.
 * The same foil colours as a game's result, drawn flat on a canvas above the page, so it never touches the table.
 * It plays once and ignores the pointer; where the site's motion preference is off the foil just lies still.
 * A burst the reader asked for by pressing something flies all the same: a press is an explicit request, where a chapter's end arrives on its own.
 */

const PIECES = 220;
const SECONDS = 4;
const GRAVITY = 600;
const DRAG = 1.1;

type Foil = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  turn: number;
  flip: number;
  size: number;
  color: string;
};

function burst(width: number, height: number): Foil[] {
  return Array.from({ length: PIECES }, (_, index) => {
    /* Every other piece fires from the right, pointing in toward the middle of the page. */
    const inward = index % 2 === 0 ? 1 : -1;
    /* Steep, and fanned, so the streams cross high over the middle of the page. */
    const elevation = 0.85 + Math.random() * 0.5;
    const speed = 1400 + Math.random() * 1100;
    return {
      x: inward === 1 ? 0 : width,
      y: height,
      vx: inward * Math.cos(elevation) * speed,
      vy: -Math.sin(elevation) * speed,
      spin: Math.random() * Math.PI * 2,
      turn: (Math.random() - 0.5) * 12,
      flip: Math.random() * Math.PI * 2,
      size: 6 + Math.random() * 6,
      color: FOIL_COLORS[index % FOIL_COLORS.length]!,
    };
  });
}

/* One disc of foil; one turning over in the air reads as an ellipse that narrows and widens. */
function paint(context: CanvasRenderingContext2D, piece: Foil) {
  context.save();
  context.translate(piece.x, piece.y);
  context.rotate(piece.spin);
  context.scale(1, Math.cos(piece.flip));
  context.fillStyle = piece.color;
  context.beginPath();
  context.ellipse(0, 0, piece.size / 2, piece.size / 2, 0, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

/* The foil lying still, spread over the page. */
function scatter(context: CanvasRenderingContext2D, width: number, height: number) {
  for (const piece of burst(width, height)) {
    paint(context, { ...piece, x: Math.random() * width, y: Math.random() * height });
  }
}

/* Runs the burst on the canvas until it has fallen, and gives back what stops it early. */
function play(context: CanvasRenderingContext2D, width: number, height: number) {
  const foil = burst(width, height);
  let last = performance.now();
  const started = last;
  let frame = requestAnimationFrame(function draw(now) {
    const step = Math.min((now - last) / 1000, 1 / 30);
    last = now;
    const age = (now - started) / 1000;
    context.clearRect(0, 0, width, height);
    /* The last second fades the foil out, so it leaves rather than vanishes. */
    context.globalAlpha = Math.max(0, Math.min(1, SECONDS - age));
    for (const piece of foil) {
      piece.vx -= piece.vx * DRAG * step;
      piece.vy += (GRAVITY - piece.vy * DRAG) * step;
      piece.x += piece.vx * step;
      piece.y += piece.vy * step;
      piece.spin += piece.turn * step;
      piece.flip += 9 * step;
      paint(context, piece);
    }
    if (age < SECONDS) {
      frame = requestAnimationFrame(draw);
    } else {
      context.clearRect(0, 0, width, height);
    }
  });
  return () => cancelAnimationFrame(frame);
}

export function ChapterConfetti({
  requested = false,
}: Readonly<{
  /** True when the reader pressed for this burst, so it flies whatever the motion preference says. */
  requested?: boolean;
}>) {
  const canvas = useRef<HTMLCanvasElement>(null);
  /* The site's own motion preference: the profile's switch wins over the system's reduced-motion hint. */
  const motion = useMotionAllowed();
  const flies = requested || motion;

  useEffect(() => {
    const context = canvas.current?.getContext('2d');
    if (!context) {
      return undefined;
    }
    const scale = window.devicePixelRatio || 1;
    const width = window.innerWidth;
    const height = window.innerHeight;
    context.canvas.width = width * scale;
    context.canvas.height = height * scale;
    context.scale(scale, scale);
    /* Anyone who asked for less motion gets the foil lying still across the page instead of a burst, unless they asked for the burst itself. */
    if (!flies) {
      scatter(context, width, height);
      return undefined;
    }
    return play(context, width, height);
  }, [flies]);

  return <canvas ref={canvas} className={styles.confetti} aria-hidden data-chapter-confetti />;
}
