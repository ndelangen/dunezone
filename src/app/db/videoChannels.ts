import type { FunctionReturnType } from 'convex/server';

import { db } from '@db/core';
import { toLiveQueryResult, useLiveQuery } from '@app/db/core/live';

import { api } from '../../../convex/_generated/api';
import { useVideoMutation } from './videos';

/** A channel to subscribe to: who it is, what it makes about Dune, and whether an admin has looked. */
export type Channel = FunctionReturnType<typeof api.videoChannels.list>[number];

/** Every channel to subscribe to, in the order they were added. */
export function useVideoChannels() {
  return toLiveQueryResult(useLiveQuery(api.videoChannels.list, {}));
}

export const useAddChannel = () => useVideoMutation(api.videoChannels.add);
export const useSaveChannel = () => useVideoMutation(api.videoChannels.save);
export const useApproveChannel = () => useVideoMutation(api.videoChannels.approve);
export const useRemoveChannel = () => useVideoMutation(api.videoChannels.remove);
export const useAddStarterChannels = () => useVideoMutation(api.videoChannels.addStarterChannels);

/** A channel's name and its words about itself from its own page, read through the backend; null when they cannot be read. */
export async function lookUpChannel(link: string) {
  return await db.action(api.videoChannelPage.lookUp, { link });
}
