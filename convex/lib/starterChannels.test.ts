import { expect, test } from 'vite-plus/test';

import { channelDetailsSchema, channelKey, parseChannelLink } from '../../src/shared/videos/channels';
import { isChannelPicture } from './channelPage';
import { STARTER_CHANNELS } from './starterChannels';

/* Everything an added channel is checked for, one answer per check. */
function checks(channel: (typeof STARTER_CHANNELS)[number]): boolean[] {
  return [
    parseChannelLink(channel.link) !== null,
    channelDetailsSchema.safeParse(channel).success,
    isChannelPicture(channel.avatar),
    channel.banner === null || isChannelPicture(channel.banner),
  ];
}

test('every starter channel would pass as an added one, with pictures from its own source', () => {
  const broken = STARTER_CHANNELS.filter((channel) => checks(channel).includes(false));
  expect(broken.map((channel) => channel.name)).toEqual([]);
});

test('no starter channel is listed twice', () => {
  const keys = STARTER_CHANNELS.map((channel) => channelKey(parseChannelLink(channel.link)!));
  expect(new Set(keys).size).toBe(keys.length);
});
