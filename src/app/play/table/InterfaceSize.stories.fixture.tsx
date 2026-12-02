import { Box } from '@mantine/core';
import { useLayoutEffect } from 'react';
import type { ReactNode } from 'react';

import { InterfaceSizeSetting } from './InterfaceSize';
import { usePlayUiScaleRoot } from './playUiScale';

/* About the width the game menu gives its settings. */
const MENU_WIDTH = '18rem';

/**
 * Draws its children at an interface size, as a mounted table does for the size its viewer chose.
 * A story's size is its arg, so the browser's own remembered size never decides what a story shows.
 */
export function AtInterfaceSize({ size, children }: Readonly<{ size: number; children: ReactNode }>) {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const marked = 'playUi' in root.dataset;
    /* A mounted table may have written its own size first, and gets it back. */
    const before = root.style.getPropertyValue('--play-ui-user-scale');
    root.dataset.playUi = '';
    root.style.setProperty('--play-ui-user-scale', String(size));
    return () => {
      if (before) {
        root.style.setProperty('--play-ui-user-scale', before);
      } else {
        root.style.removeProperty('--play-ui-user-scale');
      }
      /* A mounted table may have marked the document first, and keeps its mark. */
      if (!marked) {
        delete root.dataset.playUi;
      }
    };
  }, [size]);
  return <Box w={MENU_WIDTH}>{children}</Box>;
}

/** The setting wired as the game menu wires it, under a mounted table's mark, so a change reaches this browser's storage and the document. */
export function MountedInterfaceSize() {
  usePlayUiScaleRoot();
  return (
    <Box w={MENU_WIDTH}>
      <InterfaceSizeSetting />
    </Box>
  );
}
