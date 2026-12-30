import { createContext, useCallback, useContext, useEffect, useSyncExternalStore } from 'react';

/**
 * A page may supply a different file for each image its children draw.
 * A tile reports the size it needs and reads only that rendition.
 */
export type ImageFiles = Readonly<{
  current: (src: string) => string | undefined;
  subscribe: (src: string, listener: () => void) => () => void;
  onNeed: (src: string) => void;
  onFailed: (src: string, href: string) => void;
}>;

export const ImageFilesContext = createContext<ImageFiles | null>(null);

/** Wait for the page's file before setting an image's src, so the browser never downloads both versions. */
export function useImageFile(src: string | null | undefined) {
  const files = useContext(ImageFilesContext);
  const subscribe = useCallback(
    (listener: () => void) => (files && src ? files.subscribe(src, listener) : () => {}),
    [files, src]
  );
  const read = () => (files && src ? files.current(src) : src);
  const href = useSyncExternalStore(subscribe, read, read);
  useEffect(() => {
    if (src && !href) {
      files?.onNeed(src);
    }
  }, [files, href, src]);
  return href;
}

/** Native images can retry the original publication when a resolved download fails. */
export function useImageDownload(src: string | null | undefined) {
  const files = useContext(ImageFilesContext);
  const href = useImageFile(src);
  function onError() {
    if (src && href) {
      files?.onFailed(src, href);
    }
  }
  return { href, onError };
}
