import { publishedThumbnailSrc } from '@shared/asset-publishing/publishedThumbnail';
import { Link } from '@tanstack/react-router';
import type { CSSProperties } from 'react';

import { EntityLink } from './EntityLink';
import { NameDisc } from './NameDisc';

/* The smallest resized copy covers the link's 24px disc on any screen, so a list of factions never downloads full captures. */
const DISC_DEVICE_PX = 72;

export interface FactionLinkProps {
  slug: string;
  name: string;
  /** The faction's published token. Absent, null or not captured yet falls back to its initial. */
  image?: string | null;
  className?: string;
  style?: CSSProperties;
}

/**
 * A faction, as a link: its token and its name, leading to its page.
 *
 * Content, `ProfileLink`'s sibling for the faction kind.
 * Callers hand it the fields;
 * this owns how a faction is cited inline anywhere in the app, so every mention looks and navigates identically.
 * The destination is hardcoded because it is the component's name.
 */
export const FactionLink = ({ slug, name, image, className, style }: FactionLinkProps) => (
  <EntityLink
    name={name}
    disc={
      <NameDisc
        name={name}
        src={image ? publishedThumbnailSrc(image, DISC_DEVICE_PX) : null}
        size="var(--entity-link-media-size)"
      />
    }
    className={className}
    style={style}
    renderRoot={(props) => <Link to="/factions/$factionId" params={{ factionId: slug }} {...props} />}
  />
);
