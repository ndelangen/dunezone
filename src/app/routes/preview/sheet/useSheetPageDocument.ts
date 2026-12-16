import { useEffect } from 'react';

/* Imported here rather than by the route file, whose reference half every page loads: a bare stylesheet import there is a render-blocking stylesheet on every page. */
import '@app/print/sheet/sheet-page.css';

/**
 * Styles the document as a faction sheet while the preview is mounted: its page stylesheet, and the `<html>` flag it keys on.
 * The flag belongs to the route, not to either mode: exactly one of them mounts.
 * Writing `<html>` is outside React's tree, so it stays an effect.
 */
export function useSheetPageDocument() {
  useEffect(() => {
    document.documentElement.dataset.factionSheet = '';
    return () => {
      delete document.documentElement.dataset.factionSheet;
    };
  }, []);
}
