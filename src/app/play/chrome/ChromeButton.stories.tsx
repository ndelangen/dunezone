import preview from '@sb/preview';
import { finishTransitions } from '@sb/storyWaits';
import type { Decorator } from '@storybook/tanstack-react';
import { DarkSchemeIsland } from '@ui/surface/DarkSchemeIsland';
import { Keyboard } from 'lucide-react';
import { expect } from 'storybook/test';

import compass from '../compass/CompassControls.module.css';
import { ChromeButton } from './ChromeButton';
import '../table/dune-play.css';

/*
 * Play's chrome button in its three shapes, side by side on the table's dark ground.
 * How it answers the pointer is its own state, so its stories are where the pointer is put on it:
 * nothing may move or change size, and every shape with a well must take the same edge.
 */

const ground: Decorator = (Story) => (
  <DarkSchemeIsland>
    <div className="dune-play-shell" style={{ height: '100vh' }}>
      <div className={compass.root} style={{ display: 'grid', placeItems: 'center' }}>
        <Story />
      </div>
    </div>
  </DarkSchemeIsland>
);

/* Where a button is and how large, which the pointer must not change. */
function box(button: Element) {
  const { x, y, width, height } = button.getBoundingClientRect();
  return { x, y, width, height };
}

/*
 * The real pointer goes over every button in turn, so the stylesheet's own hover rules answer.
 * The whole row is measured before and after, so a button that pushed a neighbour would show as well as one that moved itself.
 */
async function pointerMovesNothing(canvasElement: HTMLElement) {
  const { userEvent } = await import('vite-plus/test/browser/context');
  const buttons = [...canvasElement.querySelectorAll<HTMLElement>('button')];
  await expect(buttons.length).toBeGreaterThan(1);
  const rest = buttons.map(box);
  const edges = new Set<string>();
  for (const button of buttons) {
    await userEvent.hover(button);
    await expect(button.matches(':hover')).toBe(true);
    /* The edge turns over 120 ms; finishing it reads where it ends without waiting on the clock. */
    finishTransitions(button);
    await expect(buttons.map(box)).toEqual(rest);
    const style = getComputedStyle(button);
    await expect([style.transform, style.scale, style.translate, style.rotate]).toEqual([
      'none',
      'none',
      'none',
      'none',
    ]);
    if (button.dataset.chromeButton !== 'token') {
      edges.add(style.borderTopColor);
    }
  }
  await userEvent.unhover(buttons.at(-1)!);
  await expect([...edges]).toHaveLength(1);
}

const meta = preview.meta({
  title: 'Play/Chrome button',
  component: ChromeButton,
  decorators: [ground],
  parameters: { layout: 'fullscreen' },
  globals: { motion: 'on' },
  args: { shape: 'round' },
  play: async ({ canvasElement }) => {
    await pointerMovesNothing(canvasElement);
  },
});

const Row = ({ pressed }: Readonly<{ pressed?: boolean }>) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
    <ChromeButton shape="round" aria-label="Round" open={pressed}>
      <Keyboard size={20} aria-hidden />
    </ChromeButton>
    <ChromeButton shape="pill" open={pressed}>
      Controls
    </ChromeButton>
    <ChromeButton shape="token" aria-label="Token" open={pressed}>
      <Keyboard size={20} aria-hidden />
    </ChromeButton>
  </div>
);

/** The three shapes at rest: a round well, a pill, and a token that stands in a group's well. Put the pointer on each: the edge turns, and nothing moves. */
export const Shapes = meta.story({
  render: () => <Row />,
});

/** The three shapes while their Panel is open: the wells keep the brand edge and their ink turns sand. */
export const Open = meta.story({
  render: () => <Row pressed />,
});
