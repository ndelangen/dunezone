import { useEffect, useState } from 'react';
import type { RefObject } from 'react';

/** How far down the window the reading line sits; the line observer's root margin squeezes its root to the same place. */
const LINE = 0.55;

/*
 * Where the reader is in a scroll-driven story: `active` is the last step whose top is at or above a line a little below the middle of the window, or the first step while none is; `inView` is whether any of the story shows.
 * Steps are the elements under `rootRef` that carry `data-step`, numbered from 0 in document order.
 *
 * The step is read from where the steps stand, never from what an observer reports, so a jump (the Home key, a link, a resized window) cannot leave it behind, and the gap between two chapters keeps the step before it.
 * The observers only say when to look again: one squeezed to the line, one on the window's edge for a jump that lands with a gap on the line, plus a resize and the end of a scroll.
 */
export function useActiveStep(rootRef: RefObject<HTMLElement | null>): Readonly<{ active: number; inView: boolean }> {
  const [active, setActive] = useState(0);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') {
      return undefined;
    }
    const steps = [...root.querySelectorAll<HTMLElement>('[data-step]')];
    const read = () => {
      const line = window.innerHeight * LINE;
      const reached = steps.findLast((step) => step.getBoundingClientRect().top <= line);
      setActive(reached ? Number(reached.dataset.step) : 0);
    };

    const atLine = new IntersectionObserver(read, { rootMargin: `-${LINE * 100}% 0px -${100 - LINE * 100}% 0px` });
    const onScreen = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === root) {
          setInView(entry.isIntersecting);
        }
      }
      read();
    });
    onScreen.observe(root);
    for (const step of steps) {
      atLine.observe(step);
      onScreen.observe(step);
    }
    window.addEventListener('resize', read);
    window.addEventListener('scrollend', read);
    read();

    return () => {
      atLine.disconnect();
      onScreen.disconnect();
      window.removeEventListener('resize', read);
      window.removeEventListener('scrollend', read);
    };
  }, [rootRef]);

  return { active, inView };
}
