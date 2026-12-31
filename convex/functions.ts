/* oxlint-disable no-restricted-imports -- This is the mutation and guarded-query function-builder boundary. */
import { customCtx, customMutation, customQuery } from 'convex-helpers/server/customFunctions';

import {
  internalMutation as rawInternalMutation,
  mutation as rawMutation,
  query as rawQuery,
} from './_generated/server';
import { requireNotBanned } from './lib/accountLifecycle';
import { applicationTriggers } from './lib/applicationTriggers';
import { requireAdminUserId } from './lib/policy';
import { withAudience } from './queryAudience';

export const mutation = customMutation(
  rawMutation,
  customCtx(async (ctx) => {
    await requireNotBanned(ctx);
    return applicationTriggers.wrapDB(ctx);
  })
);
export const internalMutation = customMutation(rawInternalMutation, customCtx(applicationTriggers.wrapDB));

export { QUERY_AUDIENCE, publicQuery, viewerQuery, lifecycleQuery } from './queryAudience';
export type { QueryAudience } from './queryAudience';

/** A query only admins may run. The builder performs the check, so a handler cannot forget it. */
export const adminQuery = withAudience(
  'admin',
  customQuery(
    rawQuery,
    customCtx(async (ctx) => ({ adminUserId: await requireAdminUserId(ctx) }))
  )
);
