import preview from '@sb/preview';
import type { Decorator } from '@storybook/tanstack-react';

import { CameraToggleVariantContext } from '../../../play/table/cameraToggleVariant';
import type { CameraToggleVariant } from '../../../play/table/cameraToggleVariant';
import { gameMeta, install } from './game.stories.fixture';
import { productTransport } from './product.stories.fixture';

/*
 * The camera toggle's looks and places under trial (#3045), each over the real table so it can be judged against its neighbours.
 * Every one is the same toggle: a click or U turns the camera, and the hover text names the key.
 * The table still ships the one in Play/Table's Camera stories until the owner picks.
 */
const meta = preview.meta({
  ...gameMeta,
  title: 'Play/Camera toggle',
});

/* The table with one variant in place of the shipped toggle. */
const shows = (value: CameraToggleVariant) => ({
  beforeEach: install(() => productTransport()),
  decorators: [
    ((Story) => (
      <CameraToggleVariantContext value={value}>
        <Story />
      </CameraToggleVariantContext>
    )) satisfies Decorator,
  ],
});

/** In the header's toolbar, left of the game menu and the same quiet button: a plane drawn receding for the tilt, square for top-down. */
export const InTheToolbar = meta.story(shows('toolbar'));

/** Under the game menu as the toolbar's next button: its size, its right edge and the toolbar's own gap; a box for the tilt, a square for top-down. */
export const UnderTheGameMenu = meta.story(shows('flush'));

/** A cap on the Panel dock, in the dock's glass on the dock's right edge: an orbit for the tilt, a grid for top-down. */
export const OnThePanelDock = meta.story(shows('dock'));

/** Both views named under the game menu, flush with its right edge: "Top" and "Tilt", each with its plane, the one in use pressed. */
export const TopOrTilt = meta.story(shows('segmented'));

/** A pill at the start of the chat bar, the Controls button's height and glass: "Top-down" with a switch. */
export const SwitchInTheChatBar = meta.story(shows('bar-switch'));

/** A round button at the end of the chat bar that reads the view in use: "3D" at the tilt, "2D" from above. */
export const RoundInTheChatBar = meta.story(shows('bar-round'));
