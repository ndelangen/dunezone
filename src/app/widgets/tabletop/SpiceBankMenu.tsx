import { Center } from '@mantine/core';
import { SPICE_SPAWN_MAX } from '@shared/play/spiceBank';
import { RadialMenu } from '@ui/control/RadialMenu';

const COUNTS = Array.from({ length: SPICE_SPAWN_MAX }, (_, index) => index + 1);

/**
 * The Spice Bank's right-click menu: a ring of counts round the pointer, as a piece's menu is (Norbert picked it, 2026-12-02).
 * Picking a count spawns that much spice;
 * it closes after a pick, on Escape and on a press anywhere else.
 */
export function SpiceBankMenu({
  x,
  y,
  onSpawn,
  onClose,
}: Readonly<{
  x: number;
  y: number;
  onSpawn: (count: number) => void;
  onClose: () => void;
}>) {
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
            label: `Spawn ${count} spice`,
            name: `${count} spice`,
            face: <Center>{count}</Center>,
            onSelect: () => {
              onSpawn(count);
              onClose();
            },
          })),
        },
      ]}
      onClose={onClose}
    />
  );
}
