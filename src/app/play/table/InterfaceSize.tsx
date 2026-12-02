import { Group, Slider, Stack, Text } from '@mantine/core';
import { HelpMark } from '@ui/content/HelpMark';
import { useId, useState } from 'react';

import { PLAY_UI_SIZE_MAX, PLAY_UI_SIZE_MIN, setPlayUiSize, usePlayUiSize } from './playUiScale';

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
 * The size is reported when the thumb is let go, or on each key press, and not while it is dragged.
 * A new size resizes the menu the slider sits in, so one applied mid-drag would move the track under the pointer and run the thumb to an end.
 */
export function InterfaceSizeSlider({
  size,
  onCommit,
}: Readonly<{
  /** The interface size in force, where 1 is the screen's own. */
  size: number;
  onCommit: (size: number) => void;
}>) {
  const labelId = useId();
  /* Where the thumb is while it is dragged, before the size is reported. */
  const [dragged, setDragged] = useState<number | null>(null);
  const shown = dragged ?? Math.round(size * 100);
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
        onChange={setDragged}
        onChangeEnd={(value) => {
          setDragged(null);
          onCommit(value / 100);
        }}
        label={percent}
      />
    </Stack>
  );
}

/* This viewer's interface size; it stays in this browser and never reaches the game. */
export function InterfaceSizeSetting() {
  return <InterfaceSizeSlider size={usePlayUiSize()} onCommit={setPlayUiSize} />;
}
