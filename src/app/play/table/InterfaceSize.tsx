import { Group, Slider, Stack, Text } from '@mantine/core';
import { HelpMark } from '@ui/content/HelpMark';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { useMotionAllowed } from '../../styles/motion';
import {
  PLAY_UI_SIZE_MAX,
  PLAY_UI_SIZE_MIN,
  previewPlayUiSize,
  usePlayUiSizePreviewing,
  setPlayUiSize,
  usePlayUiScale,
  usePlayUiSize,
} from './playUiScale';

const HELP =
  'Makes Panels, cards and controls bigger or smaller.\nLarge screens already grow them automatically; this adjusts on top.';

/* The slider counts in whole percent, so its ten-percent steps land exactly. */
const MIN = PLAY_UI_SIZE_MIN * 100;
const MAX = PLAY_UI_SIZE_MAX * 100;
const STEP = 10;
const percent = (value: number) => `${value}%`;

/* A dot at every step, and words at the ends and at the size the screen gives by itself. */
const LABELLED = new Set([MIN, 100, MAX]);
const MARKS = Array.from({ length: (MAX - MIN) / STEP + 1 }, (_, index) => MIN + index * STEP).map((value) => ({
  value,
  label: LABELLED.has(value) ? percent(value) : undefined,
}));

/**
 * The "Interface size" setting as the game menu shows it: its name, its help, the size it stands at and a slider from 80% to 150%.
 * Each step the thumb is dragged to is previewed at once, and the size is kept when the thumb is let go, or on each key press.
 */
export function InterfaceSizeSlider({
  size,
  onPreview,
  onCommit,
}: Readonly<{
  /** The interface size in force, where 1 is the screen's own. */
  size: number;
  /** A size the thumb is dragged to, then null when it is let go. */
  onPreview?: (size: number | null) => void;
  onCommit: (size: number) => void;
}>) {
  const labelId = useId();
  /* Where the thumb is while it is dragged, before the size is reported. */
  const [dragged, setDragged] = useState<number | null>(null);
  const shown = dragged ?? Math.round(size * 100);
  /* A menu closed mid-drag never lets the thumb go, so the dragged size is dropped as it unmounts rather than left drawn and never kept. */
  useEffect(() => () => onPreview?.(null), [onPreview]);
  return (
    <Stack role="group" aria-labelledby={labelId} gap={4} px="sm" pt="xs" pb="lg" miw={200}>
      <Group gap="xs" justify="space-between" wrap="nowrap">
        <Group gap={6} wrap="nowrap">
          <Text id={labelId} size="sm">
            Interface size
          </Text>
          <HelpMark text={HELP} />
        </Group>
        <Text size="sm" c="dimmed">
          {percent(shown)}
        </Text>
      </Group>
      <Slider
        thumbLabel="Interface size"
        thumbValueText={percent}
        min={MIN}
        max={MAX}
        step={STEP}
        marks={MARKS}
        value={shown}
        onChange={(value) => {
          setDragged(value);
          onPreview?.(value / 100);
        }}
        onChangeEnd={(value) => {
          setDragged(null);
          onCommit(value / 100);
          onPreview?.(null);
        }}
        label={null}
      />
    </Stack>
  );
}

/* How long the menu takes to catch up with the interface once the thumb is let go, as long as the interface itself takes. */
const CATCH_UP_MS = 250;

/**
 * Holds the game menu at the size it had when a drag began, while the table around it grows or shrinks with the thumb.
 * The menu grows with the interface, so a menu resized mid-drag would move the slider's track under the pointer and run the thumb to an end.
 * Its contents are zoomed against the change instead, and ease back to the interface's size once the thumb is let go.
 */
export function HeldWhileDragging({ children }: Readonly<{ children: ReactNode }>) {
  const held = usePlayUiSizePreviewing();
  const motion = useMotionAllowed();
  const box = useRef<HTMLDivElement>(null);
  const scale = usePlayUiScale();
  /* The interface's scale when the drag began, which the menu keeps until it is let go. */
  const start = useRef<number | null>(null);
  useLayoutEffect(() => {
    const element = box.current;
    if (!element) {
      return undefined;
    }
    if (held) {
      /* Effects run child first, so the table has not drawn the new size yet when a drag begins. */
      /* A drag begun while the menu still catches up from the last one starts from the size it shows. */
      start.current ??= scale * (Number.parseFloat(element.style.zoom) || 1);
      element.style.zoom = String(start.current / scale);
      return undefined;
    }
    start.current = null;
    const from = Number.parseFloat(element.style.zoom) || 1;
    if (from === 1 || !motion) {
      element.style.zoom = '';
      return undefined;
    }
    const began = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.max(0, Math.min(1, (now - began) / CATCH_UP_MS));
      const eased = 1 - (1 - t) ** 3;
      element.style.zoom = t < 1 ? String(from + (1 - from) * eased) : '';
      if (t < 1) {
        frame = requestAnimationFrame(step);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [held, scale, motion]);
  return <div ref={box}>{children}</div>;
}

/* This viewer's interface size; it stays in this browser and never reaches the game. */
export function InterfaceSizeSetting() {
  return <InterfaceSizeSlider size={usePlayUiSize()} onPreview={previewPlayUiSize} onCommit={setPlayUiSize} />;
}
