import type { ImageFiles } from '@ui/content/imageFiles';
import { useEffect, useState } from 'react';

import { holdTableImageFiles, tableImageFiles } from '@app/widgets/tabletop/tableImageFiles';

/** Each visible source updates its own subscribers. A missing file falls back only while the tile is mounted. */
function displayedFiles(): ImageFiles {
  const listeners = new Map<string, Set<() => void>>();
  const waiting = new Set<string>();
  const shown = new Map<string, string>();
  return {
    current: (src) => shown.get(src) ?? tableImageFiles.current(src),
    subscribe(src, listener) {
      const group = listeners.get(src) ?? new Set<() => void>();
      listeners.set(src, group);
      group.add(listener);
      return () => {
        group.delete(listener);
        if (!group.size) {
          listeners.delete(src);
          shown.delete(src);
        }
      };
    },
    onNeed(src) {
      if (waiting.has(src)) {
        return;
      }
      waiting.add(src);
      void tableImageFiles.resolve(src).then((file) => {
        waiting.delete(src);
        const group = listeners.get(src);
        if (group) {
          shown.set(src, file);
          group.forEach((notify) => notify());
        }
      });
    },
    onFailed(src, href) {
      const current = shown.get(src) ?? tableImageFiles.current(src);
      tableImageFiles.failed({ source: src, file: href });
      if (current !== href || href === src) {
        return;
      }
      const group = listeners.get(src);
      if (group) {
        shown.set(src, src);
        group.forEach((notify) => notify());
      }
    },
  };
}

/**
 * Keep the deck's lookups for the whole game so a reveal needs no new request.
 * On the next visit, check mutable publications again and let the browser reuse unchanged files.
 */
export function useTableImageFiles() {
  useEffect(holdTableImageFiles, []);
  const [images] = useState(displayedFiles);
  return images;
}
