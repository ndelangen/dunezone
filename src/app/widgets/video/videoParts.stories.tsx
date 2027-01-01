import preview from '@sb/preview';

import { VideoRow, VideoTile } from './videoParts';

const VIDEO = {
  id: 'video' as never,
  source: 'youtube' as const,
  sourceId: 'Js_WINTqtjo',
  title: 'MCDM Plays Dune - Round 1',
  channel: 'MCDM',
  category: 'play' as const,
  language: 'English',
  recordedOn: '2019-10-08',
  minutes: 239,
  summary: 'The first round of a game played on camera.',
  thumbnailUrl: 'https://i.ytimg.com/vi/Js_WINTqtjo/hqdefault.jpg',
  rulesetTags: [],
  factionTags: ['Atreides', 'Fremen'].map((name) => ({ id: name, name, token: null })),
  rulesets: [],
  factions: ['Atreides', 'Fremen'],
  addedAt: Date.parse('2026-12-26T12:00:00Z'),
  review: 'reviewed' as const,
};

const meta = preview.meta({
  title: 'Parts',
  component: VideoTile,
  parameters: { layout: 'padded' },
  globals: { backgrounds: { value: 'dark', grid: false } },
  decorators: [(Story) => <div style={{ maxWidth: '24rem' }}>{Story()}</div>],
  args: { video: VIDEO, tokens: true },
});

/** A video in a grid or on a shelf: the whole tile opens it. */
export const Tile = meta.story({});

/** A video in a list inside a pane: no pane of its own, so its picture lines up with the heading above. */
export const Row = meta.story({ render: () => <VideoRow video={VIDEO} /> });
