import { EntityLink } from './EntityLink';
import { NameDisc } from './NameDisc';

export interface ChannelLinkProps {
  name: string;
  /** The channel's own page on YouTube or Twitch. */
  href: string;
  /** The channel's picture; its initial stands in where there is none. */
  picture?: string | null;
}

/**
 * A video channel elsewhere, cited by its picture and name.
 * It opens in a new tab, as the reader is leaving Dune Zone.
 * Anyone signed in can add a channel, so the link asks search engines to give its target no credit.
 */
export function ChannelLink({ name, href, picture }: ChannelLinkProps) {
  return (
    <EntityLink
      name={name}
      disc={<NameDisc name={name} src={picture} size="fill" />}
      renderRoot={({ children, ...props }) => (
        <a {...props} href={href} target="_blank" rel="noreferrer nofollow ugc">
          {children}
        </a>
      )}
    />
  );
}
