import type { FunctionReturnType } from 'convex/server';

import { db } from '@db/core';
import { toLiveQueryResult, useLiveQuery } from '@app/db/core/live';

import { api } from '../../../convex/_generated/api';
import { useVideoMutation } from './videos';

/** A channel to subscribe to: who it is, what it makes about Dune, and whether an admin has looked. */
export type Channel = FunctionReturnType<typeof api.videoChannels.list>[number];

/** The subscribe page's loader, paired with `useVideoChannels`. */
export const loadVideoChannels = async () => await db.query(api.videoChannels.list, {});

/** Every channel to subscribe to, in the order they were added. */
export function useVideoChannels(options?: { initialData?: Channel[] }) {
  return toLiveQueryResult(useLiveQuery(api.videoChannels.list, {}), () => options?.initialData);
}

/** One channel for an admin to correct, with the person it names even before a review; null when it is not listed. */
export function useChannelForEditing(channelId: string) {
  return toLiveQueryResult(useLiveQuery(api.videoChannels.forEditing, { channelId }));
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
