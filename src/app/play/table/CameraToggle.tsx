import { IconAction } from '@ui/control/IconAction';

import type { CameraProjection } from '../../widgets/tabletop/playView';
import { SHORTCUTS } from '../compass/shortcuts';

/* The table as a plane with its two centre lines: square seen from above, receding seen at the tilt. */
function PlaneGlyph({ flat }: Readonly<{ flat: boolean }>) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={20}
      height={20}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {flat ? (
        <>
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <path d="M4 12h16M12 4v16" />
        </>
      ) : (
        <>
          <path d="M7.5 7h9L21 18H3z" />
          <path d="M5.1 13h13.8M12 7v11" />
        </>
      )}
    </svg>
  );
}

/*
 * The camera's one control, in the header's toolbar beside the game menu and as quiet as its button.
 * On, it looks straight down on the table; off, it looks at the approved tilted angle.
 * It changes the angle alone, so the camera stays over the spot it was over, and U does the same from the keyboard.
 */
export function CameraToggle({
  projection,
  onToggle,
}: Readonly<{ projection: CameraProjection; onToggle: () => void }>) {
  const topDown = projection === 'top-down';
  return (
    <span className="seated-toolbar__camera" role="group" aria-label="Table view">
      <IconAction
        label="Top-down camera"
        tooltip={
          topDown
            ? `Camera: top-down. Switch to perspective (${SHORTCUTS.faceUp})`
            : `Camera: perspective. Switch to top-down (${SHORTCUTS.faceUp})`
        }
        intent="neutral"
        emphasis="quiet"
        size="lg"
        pressed={topDown}
        /* A toggle that is off still announces as one. */
        aria-pressed={topDown}
        icon={<PlaneGlyph flat={topDown} />}
        onClick={onToggle}
      />
    </span>
  );
}
