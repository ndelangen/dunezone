import type { Request } from './github-actions';
import { GitHubRepository } from './github-actions';

export type Call = { route: string; query: Record<string, string>; body: unknown };

export const ACTIONS_ENV = {
  GITHUB_REPOSITORY: 'owner/repo',
  GITHUB_TOKEN: 'secret',
  GITHUB_SERVER_URL: 'https://github.com',
  GITHUB_RUN_ID: '7',
  GITHUB_SHA: 'a'.repeat(40),
};

/** A GitHub that answers the named routes of owner/repo, such as `GET /issues`, and records what it was asked. */
export function fakeGitHub(answers: Record<string, (call: Call) => unknown>) {
  const calls: Call[] = [];
  const request: Request = async (address, init) => {
    const url = new URL(address);
    const call = {
      route: `${init.method} ${url.pathname.replace('/repos/owner/repo', '')}`,
      query: Object.fromEntries(url.searchParams),
      body: typeof init.body === 'string' ? JSON.parse(init.body) : undefined,
    };
    calls.push(call);
    const answer = answers[call.route];
    if (!answer) {
      return Response.json({ message: `No answer for ${call.route}` }, { status: 404 });
    }
    const result = await answer(call);
    return result instanceof Response ? result : Response.json(result);
  };
  return { repository: new GitHubRepository(ACTIONS_ENV, request, [0, 0]), calls };
}
