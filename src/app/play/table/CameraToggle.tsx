import { Group, Switch, Tooltip } from '@mantine/core';
import { IconAction } from '@ui/control/IconAction';
import { LabeledAction } from '@ui/control/LabeledAction';
import { Box, Grid2x2, Rotate3d, Square } from 'lucide-react';
import type { ReactNode } from 'react';

import type { CameraProjection } from '../../widgets/tabletop/playView';
import { SHORTCUTS } from '../compass/shortcuts';
import type { BarCamera, CameraToggleVariant } from './cameraToggleVariant';

/*
 * The camera's one control: on, it looks straight down on the table; off, it looks at the approved tilted angle.
 * It changes the angle alone, so the camera stays over the spot it was over, and U does the same from the keyboard.
 * Every variant under trial (#3045) is the same toggle in another look and another place.
 */

type Toggle = Readonly<{ projection: CameraProjection; onToggle: () => void }>;

/* The hover text opens for the keyboard too, as an icon action's does. */
const TOOLTIP_EVENTS = { hover: true, focus: true, touch: false };

function tip(topDown: boolean) {
  return topDown
    ? `Camera: top-down. Switch to perspective (${SHORTCUTS.faceUp})`
    : `Camera: perspective. Switch to top-down (${SHORTCUTS.faceUp})`;
}

/* The table as a plane with its two centre lines: square seen from above, receding seen at the tilt. */
function PlaneGlyph({ flat, size = 20 }: Readonly<{ flat: boolean; size?: number }>) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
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
          <path d="M7.5 7h9L21 18H3z" />
          <path d="M5.1 13h13.8M12 7v11" />
        </>
      )}
    </svg>
  );
}

/* What each icon variant draws for top-down and for the tilt, at the size of the icons it sits with. */
const ICONS = {
  corner: (topDown: boolean) => (topDown ? <Grid2x2 size={18} aria-hidden /> : <Box size={18} aria-hidden />),
  toolbar: (topDown: boolean) => <PlaneGlyph flat={topDown} />,
  flush: (topDown: boolean) => (topDown ? <Square size={20} aria-hidden /> : <Box size={20} aria-hidden />),
  dock: (topDown: boolean) => (topDown ? <Grid2x2 size={20} aria-hidden /> : <Rotate3d size={20} aria-hidden />),
} satisfies Partial<Record<CameraToggleVariant, (topDown: boolean) => ReactNode>>;

function IconToggle({ variant, projection, onToggle }: Toggle & Readonly<{ variant: keyof typeof ICONS }>) {
  const topDown = projection === 'top-down';
  return (
    <IconAction
      label="Top-down camera"
      tooltip={tip(topDown)}
      /* The shipped toggle stands alone on the table; the others take the quiet look of the buttons they sit with. */
      intent={variant === 'corner' ? undefined : 'neutral'}
      emphasis={variant === 'corner' ? 'standard' : 'quiet'}
      tooltipPosition={variant === 'dock' ? 'left' : undefined}
      size="lg"
      pressed={topDown}
      /* A toggle that is off still announces as one. */
      aria-pressed={topDown}
      icon={ICONS[variant](topDown)}
      onClick={onToggle}
    />
  );
}

/* Both views named side by side, each with its plane, the one in use pressed. */
function SegmentedToggle({ projection, onToggle }: Toggle) {
  const topDown = projection === 'top-down';
  return (
    <Tooltip label={tip(topDown)} events={TOOLTIP_EVENTS}>
      <Group gap="xs" wrap="nowrap">
        <LabeledAction
          size="xs"
          intent="neutral"
          icon={<PlaneGlyph flat size={14} />}
          pressed={topDown}
          onClick={topDown ? undefined : onToggle}
        >
          Top
        </LabeledAction>
        <LabeledAction
          size="xs"
          intent="neutral"
          icon={<PlaneGlyph flat={false} size={14} />}
          pressed={!topDown}
          onClick={topDown ? onToggle : undefined}
        >
          Tilt
        </LabeledAction>
      </Group>
    </Tooltip>
  );
}

/* A pill in the chat bar that says what its switch turns on. */
function SwitchToggle({ projection, onToggle }: Toggle) {
  const topDown = projection === 'top-down';
  return (
    <Tooltip label={tip(topDown)} events={TOOLTIP_EVENTS}>
      <div className="seated-bar-camera seated-bar-camera--switch" data-camera-toggle="bar-switch">
        <Switch
          size="sm"
          color="selected"
          label="Top-down"
          labelPosition="left"
          checked={topDown}
          aria-keyshortcuts={SHORTCUTS.faceUp}
          onChange={onToggle}
        />
      </div>
    </Tooltip>
  );
}

/* A round well like the bar's other buttons, reading the view the camera is in. */
function RoundToggle({ projection, onToggle }: Toggle) {
  const topDown = projection === 'top-down';
  return (
    <Tooltip label={tip(topDown)} events={TOOLTIP_EVENTS}>
      <button
        type="button"
        className="seated-bar-camera seated-bar-camera--round"
        data-camera-toggle="bar-round"
        aria-label="Top-down camera"
        aria-pressed={topDown}
        aria-keyshortcuts={SHORTCUTS.faceUp}
        onClick={onToggle}
      >
        <span aria-hidden>{topDown ? '2D' : '3D'}</span>
      </button>
    </Tooltip>
  );
}

/** Where the table puts its camera toggle: floating over a corner, in the header's toolbar beside the game menu, hung under that menu, or in the chat bar. */
export type CameraSlots = Readonly<{ floating: ReactNode; toolbar: ReactNode; underMenu: ReactNode; bar: BarCamera }>;

const NOWHERE: CameraSlots = { floating: null, toolbar: null, underMenu: null, bar: {} };

/**
 * The camera toggle of a variant, in the one slot that variant stands in.
 * A stage overlay hides the table, and the toggle with it.
 * A toggle outside the header's chips and the bar is `.seated-camera`, the corner the table's chrome measures apart.
 * One in the toolbar or the bar is measured with them.
 */
export function cameraSlots({
  variant,
  hidden,
  inert,
  ...toggle
}: Toggle & Readonly<{ variant: CameraToggleVariant; hidden: boolean; inert: boolean }>): CameraSlots {
  if (hidden) {
    return NOWHERE;
  }
  switch (variant) {
    case 'toolbar':
      return {
        ...NOWHERE,
        toolbar: (
          <span className="seated-toolbar__camera" role="group" aria-label="Table view" data-camera-toggle={variant}>
            <IconToggle variant={variant} {...toggle} />
          </span>
        ),
      };
    case 'bar-switch':
      return { ...NOWHERE, bar: { start: <SwitchToggle {...toggle} /> } };
    case 'bar-round':
      return { ...NOWHERE, bar: { end: <RoundToggle {...toggle} /> } };
    /* Hung from the game menu's own box, so it keeps that button's right edge and the toolbar's gap however the header lays out. */
    case 'flush':
    case 'segmented':
      return {
        ...NOWHERE,
        underMenu: (
          <div className="seated-camera" role="group" aria-label="Table view" data-camera-toggle={variant}>
            {variant === 'segmented' ? <SegmentedToggle {...toggle} /> : <IconToggle variant={variant} {...toggle} />}
          </div>
        ),
      };
    case 'corner':
    case 'dock':
      return {
        ...NOWHERE,
        floating: (
          <div
            className="seated-camera"
            role="group"
            aria-label="Table view"
            data-camera-toggle={variant}
            data-hides-cursor
            inert={inert}
          >
            <IconToggle variant={variant} {...toggle} />
          </div>
        ),
      };
  }
}
