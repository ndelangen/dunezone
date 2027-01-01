/* @jsxImportSource ./three-jsx */

import { useThree } from '@react-three/fiber';
import { playUiColors } from '@shared/uiPalette';
import { createContext, useContext, useEffect, useState } from 'react';

import { PhaseSymbol } from './PhaseSymbol';
import { SPICE_BANK_PRESS } from './spiceBankPress';
import type { SpiceBankPress } from './spiceBankPress';
import { useTableKeyboard } from './TableKeyboardContext';
import { useTabletopCommands, useTabletopSelector } from './TabletopContext';
import { SPICE_DISC_COLOR } from './tableTrackers';

/** Opens the Spice Bank's menu at a point of the window; null where the table offers none, as for an observer. */
export const SpiceBankMenuContext = createContext<((x: number, y: number) => void) | null>(null);

export function SpiceBank({ radius }: Readonly<{ radius: number }>) {
  return (
    <group>
      <PhaseSymbol symbol="/vector/icon/spice.svg" radius={radius} faceColor={SPICE_DISC_COLOR} />
      <SpiceBankInteraction radius={radius} />
    </group>
  );
}

/** The spice bank's pointer target, installed once a live table can handle it. */
export function SpiceBankInteraction({ radius }: Readonly<{ radius: number }>) {
  const enabled = useTabletopSelector((table) => table.canHandleTable && !table.state.draftMove);
  const { setHoveredPiece } = useTabletopCommands();
  const keyboard = useTableKeyboard();
  const openMenu = useContext(SpiceBankMenuContext);
  const get = useThree((state) => state.get);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    if (!hovered || !enabled) {
      return undefined;
    }
    const canvas = get().renderer.domElement;
    canvas.style.cursor = 'pointer';
    return () => {
      canvas.style.cursor = 'default';
    };
  }, [enabled, hovered, get]);

  /* A disc that unmounts under the pointer hears no leave, so it lets go of the hover itself. */
  useEffect(() => () => keyboard.hoverSpiceBank(false), [keyboard]);

  return (
    <group>
      <mesh
        position={[0, 0.015, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        onPointerEnter={() => {
          setHovered(true);
          setHoveredPiece(null);
          keyboard.hoverSpiceBank(true);
        }}
        onPointerLeave={() => {
          setHovered(false);
          keyboard.hoverSpiceBank(false);
        }}
        onClick={(event) => event.stopPropagation()}
        onPointerDown={(event) => {
          /* A press on the bank may drag spice out of it, as off a stack; the table under it does nothing with the press. */
          if (!enabled || event.nativeEvent.button !== 0) {
            return;
          }
          event.stopPropagation();
          const { pointerId, clientX, clientY } = event.nativeEvent;
          get().renderer.domElement.dispatchEvent(
            new CustomEvent<SpiceBankPress>(SPICE_BANK_PRESS, { detail: { pointerId, clientX, clientY } })
          );
        }}
        /* A right-click while carrying is left to the table, which takes one more onto the hand. */
        onContextMenu={(event) => {
          if (enabled && openMenu) {
            event.stopPropagation();
            openMenu(event.nativeEvent.clientX, event.nativeEvent.clientY);
          }
        }}
      >
        <circleGeometry args={[radius, 96]} />
        <meshBasicMaterial
          transparent
          opacity={hovered && enabled ? 0.12 : 0}
          color={playUiColors.spiceHover}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
