import { testingPreview } from '@sb/preview';
import { expect, userEvent, waitFor } from 'storybook/test';

import { MountedInterfaceSize } from './InterfaceSize.stories.fixture';
import { setPlayUiSize } from './playUiScale';

const STORED = 'dunezone-play-ui-size';

const meta = testingPreview.meta({
  title: 'Play/Game menu/Interface size',
  component: MountedInterfaceSize,
  parameters: { layout: 'padded' },
  beforeEach: () => {
    const previous = localStorage.getItem(STORED);
    setPlayUiSize(1);
    return () => {
      setPlayUiSize(1);
      if (previous === null) {
        localStorage.removeItem(STORED);
      } else {
        localStorage.setItem(STORED, previous);
      }
    };
  },
});

/** A step on the slider is kept in this browser and sizes the document at once, on top of the screen's own step. */
export const StepsTheInterfaceSize = meta.story({
  play: async ({ canvas, canvasElement }) => {
    const root = canvasElement.ownerDocument.documentElement;
    const slider = canvas.getByRole('slider', { name: 'Interface size' });
    const base = Number.parseFloat(getComputedStyle(root).fontSize);
    slider.focus();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    await waitFor(() => expect(slider).toHaveAttribute('aria-valuetext', '120%'));
    await expect(localStorage.getItem(STORED)).toBe('1.2');
    await expect(root.style.getPropertyValue('--play-ui-user-scale')).toBe('1.2');
    await expect(Number.parseFloat(getComputedStyle(root).fontSize)).toBeCloseTo(base * 1.2, 1);
    await userEvent.keyboard('{Home}');
    await waitFor(() => expect(localStorage.getItem(STORED)).toBe('0.8'));
    await expect(Number.parseFloat(getComputedStyle(root).fontSize)).toBeCloseTo(base * 0.8, 1);
  },
});
