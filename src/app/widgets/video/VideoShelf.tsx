import { fadingItemClass, ScrollLane } from '@ui/list/ScrollLane';

import type { Video } from '@db/videos';

import { VideoTile } from './videoParts';
import styles from './VideoShelf.module.css';

/** One line of videos that scrolls sideways: a category on the videos page, the teachings on a Ruleset's page. */
export function VideoShelf({ label, videos }: Readonly<{ label: string; videos: readonly Video[] }>) {
  return (
    <div className={styles.shelf}>
      <ScrollLane as="ul" aria-label={label} focusable fade="items">
        {videos.map((video) => (
          <li key={video.id} className={styles.cell}>
            <VideoTile video={video} tokens className={fadingItemClass} />
          </li>
        ))}
      </ScrollLane>
    </div>
  );
}
