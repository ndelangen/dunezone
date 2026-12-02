import { Center, FocusTrap, Group, Popover, SimpleGrid, Slider, Stack } from '@mantine/core';
/* oxlint-disable-next-line no-restricted-imports -- The Spice Bank's counts, 1 to 14, are keys and not worded actions. */
import { Button } from '@mantine/core';
import { SPICE_SPAWN_MAX } from '@shared/play/spiceBank';
import { Section } from '@ui/block/Section';
import { LabeledAction } from '@ui/control/LabeledAction';
import { RadialMenu } from '@ui/control/RadialMenu';
import { Stepper } from '@ui/control/Stepper';
import { Plus } from 'lucide-react';
import { useId, useState } from 'react';
import type { ComponentProps } from 'react';
import { createPortal } from 'react-dom';

import { useMotionAllowed } from '@app/styles/motion';

/** How a pane asks for the count: every count as a button, a stepped count with a Spawn button, or a slider with quick picks. */
type SpiceSpawnPickerVariant = 'grid' | 'stepper' | 'slider';

/** How the Spice Bank's menu asks for the count: a ring of counts round the pointer, or a pane holding one of the pickers. */
export type SpiceBankMenuVariant = 'ring' | SpiceSpawnPickerVariant;

/** The variant the live table opens. Change this one word to try another. */
export const SPICE_BANK_MENU_VARIANT: SpiceBankMenuVariant = 'grid';

const COUNTS = Array.from({ length: SPICE_SPAWN_MAX }, (_, index) => index + 1);
/* Counts worth one click from the slider variant, ending on the most one spawn takes. */
const QUICK_PICKS = [2, 5, 10, SPICE_SPAWN_MAX];
const SLIDER_MARKS = [1, 5, 10, SPICE_SPAWN_MAX].map((value) => ({ value, label: String(value) }));
const HELP = `Spawns a stack of 1 to ${SPICE_SPAWN_MAX} spice beside the Spice Bank.\nHovering the disc and pressing 1 to 9, or 0 for ten, does the same.`;

const spawnLabel = (count: number) => `Spawn ${count} spice`;

type PickerProps = Readonly<{ onSpawn: (count: number) => void }>;

/* One click per count, read in order like a number pad. */
function CountGrid({ onSpawn }: PickerProps) {
  return (
    <SimpleGrid cols={7} spacing="xs" role="group" aria-label="Spawn spice">
      {COUNTS.map((count) => (
        <Button
          key={count}
          variant="default"
          size="compact-md"
          aria-label={spawnLabel(count)}
          onClick={() => onSpawn(count)}
        >
          {count}
        </Button>
      ))}
    </SimpleGrid>
  );
}

/* A count stepped, wheeled or typed, then spawned; a typed count that does not fit holds the button. */
function CountStepper({ onSpawn }: PickerProps) {
  const [count, setCount] = useState(1);
  const [draft, setDraft] = useState<string | null>(null);
  const typed = draft === null ? count : Number(draft);
  const fits = Number.isInteger(typed) && typed >= 1 && typed <= SPICE_SPAWN_MAX;
  const current = fits ? typed : count;
  return (
    <Group gap="xs" wrap="nowrap">
      <Stepper
        label="Spice to spawn"
        value={count}
        min={1}
        max={SPICE_SPAWN_MAX}
        onChange={setCount}
        onDraftChange={setDraft}
      />
      <LabeledAction
        icon={<Plus size={16} />}
        emphasis="strong"
        accessibleName={spawnLabel(current)}
        disabledReason={fits ? undefined : `Spawn between 1 and ${SPICE_SPAWN_MAX} spice at a time.`}
        onClick={() => onSpawn(current)}
      >
        Spawn
      </LabeledAction>
    </Group>
  );
}

/* A count dragged to and then spawned, with a few counts one click away. */
function CountSlider({ onSpawn }: PickerProps) {
  const [count, setCount] = useState(1);
  return (
    <Stack gap="lg" miw={280}>
      <Slider
        thumbLabel="Spice to spawn"
        min={1}
        max={SPICE_SPAWN_MAX}
        value={count}
        onChange={setCount}
        marks={SLIDER_MARKS}
        mb="sm"
      />
      <Group gap="xs" justify="space-between" wrap="nowrap">
        <Group gap="xs" wrap="nowrap" role="group" aria-label="Quick picks">
          {QUICK_PICKS.map((pick) => (
            <Button
              key={pick}
              variant="default"
              size="compact-sm"
              aria-label={`${spawnLabel(pick)} at once`}
              onClick={() => onSpawn(pick)}
            >
              {pick}
            </Button>
          ))}
        </Group>
        <LabeledAction
          icon={<Plus size={16} />}
          emphasis="strong"
          size="compact-sm"
          accessibleName={spawnLabel(count)}
          onClick={() => onSpawn(count)}
        >
          {`Spawn ${count}`}
        </LabeledAction>
      </Group>
    </Stack>
  );
}

const PICKERS = { grid: CountGrid, stepper: CountStepper, slider: CountSlider } as const;

/** The Spice Bank menu's content: asks how much spice to spawn, from 1 to the most one spawn takes, and reports the count picked. */
function SpiceSpawnPicker({
  variant,
  onSpawn,
}: Readonly<{ variant: SpiceSpawnPickerVariant; onSpawn: (count: number) => void }>) {
  const Picker = PICKERS[variant];
  return (
    <Section title="Spice Bank" help={HELP}>
      <Picker onSpawn={onSpawn} />
    </Section>
  );
}

/*
 * An empty positioning anchor at the pointer, not a control.
 * It lives on the body, where fixed is against the viewport whatever transform the table's frame carries.
 */
function PointerAnchor({ x, y, style, ...target }: ComponentProps<'span'> & { x: number; y: number }) {
  return createPortal(
    <span
      aria-hidden
      {...target}
      style={{ ...style, position: 'fixed', left: x, top: y, width: 1, height: 1, pointerEvents: 'none' }}
    />,
    document.body
  );
}

/**
 * The Spice Bank's right-click menu, opened at the pointer: pick a count and that much spice spawns.
 * It closes after a pick, on Escape and on a press anywhere else.
 */
export function SpiceBankMenu({
  x,
  y,
  variant = SPICE_BANK_MENU_VARIANT,
  onSpawn,
  onClose,
}: Readonly<{
  x: number;
  y: number;
  variant?: SpiceBankMenuVariant;
  onSpawn: (count: number) => void;
  onClose: () => void;
}>) {
  const motion = useMotionAllowed();
  const labelId = useId();
  const pick = (count: number) => {
    onSpawn(count);
    onClose();
  };
  if (variant === 'ring') {
    return (
      <RadialMenu
        name="Spice Bank"
        hub="Spawn spice"
        x={x}
        y={y}
        openInto="spawn"
        actions={[
          {
            key: 'spawn',
            label: 'Spawn spice',
            icon: 'reserve',
            targets: COUNTS.map((count) => ({
              key: String(count),
              label: spawnLabel(count),
              name: `${count} spice`,
              face: <Center>{count}</Center>,
              onSelect: () => pick(count),
            })),
          },
        ]}
        onClose={onClose}
      />
    );
  }
  return (
    <Popover
      opened
      onChange={(opened) => !opened && onClose()}
      withinPortal
      trapFocus
      returnFocus
      position="bottom-start"
      transitionProps={{ duration: motion ? 120 : 0 }}
    >
      <Popover.Target>
        <PointerAnchor x={x} y={y} />
      </Popover.Target>
      <Popover.Dropdown aria-labelledby={labelId}>
        <span id={labelId} hidden>
          Spice Bank
        </span>
        {/* Focus lands in the pane for Escape and Tab, on no control: on the (?) it would open the help unasked. */}
        <FocusTrap.InitialFocus />
        <SpiceSpawnPicker variant={variant} onSpawn={pick} />
      </Popover.Dropdown>
    </Popover>
  );
}
