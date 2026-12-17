import { viewerChoice } from '../../widgets/tabletop/viewerPreference';

/*
 * Whether the table shows the Panel dock by its right edge (#3050).
 * On until the viewer turns it off in the game menu; it stays in this browser and never reaches the game.
 * The compass, its letters and the chat bar open every Panel without it.
 */
const dock = viewerChoice<boolean>('dunezone-panel-dock', {
  parse: (stored) => stored !== 'off',
  serialize: (on) => (on ? 'on' : 'off'),
  fallback: true,
});

export const setPanelDock = dock.set;
/** Whether this viewer keeps the Panel dock on the table. */
export const usePanelDock = dock.use;
