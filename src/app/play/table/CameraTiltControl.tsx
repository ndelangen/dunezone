import { Group, Popover, SimpleGrid, Slider, Stack, Text } from '@mantine/core';
import { HelpMark } from '@ui/content/HelpMark';
import { IconAction } from '@ui/control/IconAction';
import { useId } from 'react';
import type { ComponentProps } from 'react';

import { setCameraTiltSoon, useCameraTilt } from '../../widgets/tabletop/cameraTilt';
import { CAMERA_TILTED, CAMERA_TOP_DOWN } from '../../widgets/tabletop/playView';
import type { CameraTilt } from '../../widgets/tabletop/playView';
import { SHORTCUTS } from '../compass/shortcuts';

const HELP =
  'The angle the camera looks at the table from, anywhere between tilted and straight down.\nHold Shift and scroll over the table to tilt it from there; scrolling alone zooms.\nIt stays in this browser.';

/* The slider counts in whole percent toward top-down, so its steps land exactly on the named tilts. */
const STEP = 5;
const HALFWAY = 50;
const NAMES: Readonly<Record<number, string>> = { 0: 'Tilted', [HALFWAY]: 'Halfway', 100: 'Top-down' };
/* A dot at each named tilt; their words sit under the track, held inside its ends. */
const MARKS = Object.keys(NAMES).map((value) => ({ value: Number(value) }));

/** A tilt in words: its name at a named tilt, and how far toward top-down it is anywhere between. */
export function cameraTiltText(percent: number): string {
  return NAMES[percent] ?? `${percent}%`;
}

/* Mantine's focus trap starts on an element marked this way. */
const THUMB_AUTOFOCUS = { 'data-autofocus': true } as ComponentProps<'div'>;

const toPercent = (tilt: CameraTilt) => Math.round((tilt * 100) / STEP) * STEP;

/* A whole number of hundredths, so the glyph's path stays short. */
const round = (value: number) => Math.round(value * 100) / 100;

/*
 * The table as a plane with its two centre lines, drawn as the camera sees it at a tilt.
 * It is square seen from above, and its far edge narrows and drops as the camera leans back to the approved angle.
 */
function PlaneGlyph({ tilt }: Readonly<{ tilt: CameraTilt }>) {
  const t = Math.max(CAMERA_TILTED, Math.min(CAMERA_TOP_DOWN, tilt));
  const flat = t >= CAMERA_TOP_DOWN;
  /* The far and near edges, each as its height and how far it sits in from the side. */
  const far = { y: round(7 - 3 * t), inset: round(7.5 - 3.5 * t) };
  const near = { y: round(18 + 2 * t), inset: round(3 + t) };
  /* The line across the middle sits a little nearer the far edge the more the plane recedes. */
  const midY = round(13 - t);
  const midInset = round(far.inset + ((near.inset - far.inset) * (midY - far.y)) / (near.y - far.y));
  return (
    <svg
      viewBox="0 0 24 24"
      width="1.25rem"
      height="1.25rem"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {flat ? (
        <>
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <path d="M4 12h16M12 4v16" />
        </>
      ) : (
        <>
          <path d={`M${far.inset} ${far.y}H${24 - far.inset}L${24 - near.inset} ${near.y}H${near.inset}z`} />
          <path d={`M${midInset} ${midY}H${round(24 - midInset)}M12 ${far.y}V${near.y}`} />
        </>
      )}
    </svg>
  );
}

/**
 * The camera button's tooltip, with U only while U is the camera's.
 * U flips the viewer's faction token up when it can, so the tooltip leaves the key out then rather than name one that does something else.
 */
export function cameraTiltTooltip(shortcut: boolean): string {
  return shortcut ? `Camera tilt\n${SHORTCUTS.faceUp} looks straight down and back` : 'Camera tilt';
}

/**
 * The "Camera tilt" setting: its name, its help and the tilt it stands at, over a slider from Tilted to Top-down.
 * It is laid out as the game menu's sliders are, and the camera follows the thumb as it is dragged.
 */
export function CameraTiltSetting({
  tilt,
  onChange,
}: Readonly<{ tilt: CameraTilt; onChange: (tilt: CameraTilt) => void }>) {
  const labelId = useId();
  const percent = toPercent(tilt);
  return (
    <Stack role="group" aria-labelledby={labelId} gap={4} px="sm" pt="xs" pb="xs" miw={240}>
      <Group gap="xs" justify="space-between" wrap="nowrap">
        <Group gap={6} wrap="nowrap">
          <Text id={labelId} size="sm">
            Camera tilt
          </Text>
          <HelpMark text={HELP} />
        </Group>
        <Text size="sm" c="dimmed">
          {cameraTiltText(percent)}
        </Text>
      </Group>
      <Slider
        thumbLabel="Camera tilt"
        thumbValueText={cameraTiltText}
        min={0}
        max={100}
        step={STEP}
        marks={MARKS}
        value={percent}
        onChange={(value) => onChange(value / 100)}
        label={null}
        /* Opened from the camera button, the focus lands on the slider, not on the help mark ahead of it, whose tooltip would open. */
        thumbProps={THUMB_AUTOFOCUS}
      />
      {/* The end words line up with the ends of the track, as the name and value above line up with its sides, and Halfway sits under its dot. */}
      <SimpleGrid cols={3} spacing={0} aria-hidden>
        {Object.values(NAMES).map((name, index) => (
          <Text key={name} size="xs" c="dimmed" ta={(['left', 'center', 'right'] as const)[index]}>
            {name}
          </Text>
        ))}
      </SimpleGrid>
    </Stack>
  );
}

/*
 * The camera's control, in the header's toolbar beside the game menu and as quiet as its button.
 * A click opens the "Camera tilt" setting under it; its glyph draws the tilt the camera holds.
 * A new tilt changes the angle alone, so the camera stays over the spot it was over.
 */
export function CameraTiltControl({ shortcut }: Readonly<{ shortcut: boolean }>) {
  const tilt = useCameraTilt();
  return (
    <span className="seated-toolbar__camera" role="group" aria-label="Table view">
      <Popover position="bottom-end" shadow="md" withinPortal trapFocus returnFocus>
        <Popover.Target>
          <IconAction
            label="Camera tilt"
            tooltip={cameraTiltTooltip(shortcut)}
            tooltipPosition="left"
            intent="neutral"
            emphasis="quiet"
            size="lg"
            icon={<PlaneGlyph tilt={tilt} />}
          />
        </Popover.Target>
        {/* The setting brings its own inset, as it would in the game menu. */}
        <Popover.Dropdown p="xs">
          <CameraTiltSetting tilt={tilt} onChange={setCameraTiltSoon} />
        </Popover.Dropdown>
      </Popover>
    </span>
  );
}
