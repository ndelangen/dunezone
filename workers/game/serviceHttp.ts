import type { BugReportSecrets } from './bugReportGithub';
import { bugReportDownload } from './bugReportHttp';
import { handleFeedbackIssue } from './feedbackIssues';

/** Service responses do not open a room or invoke its authenticated callbacks. */
export async function gameServiceResponse(
  request: Request,
  env: GameEnv & BugReportSecrets
): Promise<Response | undefined> {
  const { pathname } = new URL(request.url);
  if (pathname === '/__play/health' && request.method === 'GET') {
    return Response.json(
      {
        ok: true,
        identity: {
          gitSha: env.GIT_SHA,
          workerVersionId: env.CF_VERSION_METADATA.id,
          workerVersionTag: env.CF_VERSION_METADATA.tag,
        },
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }
  return (await handleFeedbackIssue(request, pathname, env)) ?? (await bugReportDownload(request, env));
}
