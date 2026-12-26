import { useSyncExternalStore } from 'react';

const noSubscription = () => () => {};

/** True once the page runs in a browser, false while it is rendered ahead of time and while that markup is taken over. */
export function useScriptsRun() {
  return useSyncExternalStore(
    noSubscription,
    () => true,
    () => false
  );
}
