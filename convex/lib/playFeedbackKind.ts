import { v } from 'convex/values';

import { FEEDBACK_KINDS } from '../../src/shared/play/feedback';

export const feedbackKindValidator = v.union(...FEEDBACK_KINDS.map((kind) => v.literal(kind)));
