import { useEffect, useState } from 'react';
import type { RefObject } from 'react';

/*
 * Which step of a scroll-driven story the reader is on: the last one whose top crossed a line a little below the middle of the window.
 * The observer's root is squeezed to that line, so a step counts from the moment its text reaches it until the next one does, and the gaps between steps keep the step before them.
 * Steps are the elements under `rootRef` that carry `data-step`, numbered from 0.
 */
export function useActiveStep(rootRef: RefObject<HTMLElement | null>): number {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        /* Several steps can cross in one fast scroll; the one furthest down the page is where the reader is. */
        const crossing = entries
          .filter((entry) => entry.isIntersecting)
          .map((entry) => Number((entry.target as HTMLElement).dataset.step));
        if (crossing.length > 0) {
          setActive(Math.max(...crossing));
        }
      },
      { rootMargin: '-55% 0px -45% 0px' }
    );
    root.querySelectorAll('[data-step]').forEach((step) => observer.observe(step));
    return () => observer.disconnect();
  }, [rootRef]);

  return active;
}
