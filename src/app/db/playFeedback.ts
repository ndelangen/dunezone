import type { FeedbackKind } from '@shared/play/feedback';

import { db } from '@db/core';

import { api } from '../../../convex/_generated/api';

/** Sends feedback from a game to the developer, under the viewer's account, to become public without their name. Apart from the admin's hooks, so stories can mock it alone. */
export async function sendPlayFeedback(feedback: { kind: FeedbackKind; text: string }) {
  await db.mutation(api.playFeedback.send, { ...feedback, public: true });
}
