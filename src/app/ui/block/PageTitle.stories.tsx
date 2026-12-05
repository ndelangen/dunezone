import preview from '@sb/preview';
import { unionProps } from '@sb/storyArgs';
import type { FlatUnionProps } from '@sb/storyArgs';

import { Breadcrumb } from '../content/Breadcrumb';
import { PageLayout } from '../layout/PageLayout';
import type { PageHeaderSize } from '../layout/PageLayout';
import { PageTitle } from './PageTitle';
import type { PageTitleProps } from './PageTitle';

/**
 * The treatment is not an argument, so a story cannot set it with one.
 * A page declares what kind of header it has and this reads it back, so each story mounts the real
 * `PageLayout` and declares the header the same way a route does.
 */
function InHeader({ size, ...props }: FlatUnionProps<PageTitleProps> & { size?: PageHeaderSize }) {
  return (
    <PageLayout>
      <PageLayout.Header size={size}>
        <PageTitle {...(props as PageTitleProps)} />
      </PageLayout.Header>
      <PageLayout.Content>
        <span />
      </PageLayout.Content>
    </PageLayout>
  );
}

const meta = preview.meta({
  component: unionProps(PageTitle),
  parameters: { layout: 'padded' },
  render: (args: FlatUnionProps<PageTitleProps> & { size?: PageHeaderSize }) => <InHeader {...args} />,
  args: {
    title: 'Faction catalogue',
    eyebrow: 'Explore the collection',
  },
});

/** The app's heading face, which is what a page gets unless it declares otherwise. */
export const Default = meta.story({});

/** A catalogue under another names its parent above the title, where the eyebrow would sit, as the way back up. */
export const WithBreadcrumb = meta.story({
  args: {
    title: 'Treachery cards',
    eyebrow: undefined,
    breadcrumb: <Breadcrumb to="/assets">Assets</Breadcrumb>,
    lede: 'Every treachery card the community has made.',
  },
});

/** A page that declares a hero header: the shields' Desdemona face, uppercase, fluid against the viewport. */
export const Hero = meta.story({
  args: { size: 'hero', title: 'Make Dune your own', eyebrow: 'A game of conquest, diplomacy & betrayal' },
});

/** A hero with a welcome line framed under the name, as the Play lobby uses it. */
export const HeroWithSubtitle = meta.story({
  args: { size: 'hero', title: 'Play Dune!', eyebrow: undefined, subtitle: 'Welcome to the lobby' },
});

/** The framed subtitle under the app's heading face, for a page that is not a hero. */
export const WithSubtitle = meta.story({
  args: { eyebrow: undefined, subtitle: 'Every faction, every edition' },
});

/** Long names wrap balanced rather than leaving a one-word last line. */
export const LongTitleWraps = meta.story({
  args: { size: 'hero', title: 'A game of conquest, diplomacy and betrayal on Arrakis', eyebrow: undefined },
});

/** One sentence under the name that says what the page is for, as the catalogue and learn pages use it. */
export const WithLede = meta.story({
  args: { lede: 'Custom factions for the Dune board game, made and shared by the community.' },
});

/** A hero with its subtitle and a lede, as Learn to play has it. */
export const HeroWithLede = meta.story({
  args: {
    size: 'hero',
    title: 'Learn to play',
    eyebrow: undefined,
    subtitle: 'How Dune Zone Play works',
    lede: 'Pick what you want to learn, or follow the chapters in order. Every chapter is a table you can play with.',
  },
});
