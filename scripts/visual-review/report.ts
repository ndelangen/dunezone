/*
 * Joins the shard results into one self-contained HTML page and, with --publish, attaches it to the pull request's Artifacts tab.
 * `bun scripts/visual-review/report.ts --results <dir> --out <file> [--pr <n> --commit <sha> --branch-storybook <url> --run-url <url> --publish]`
 *
 * Images are embedded once each as data URIs, so the page needs no server and keeps working after the run's own files expire.
 * Stories are embedded largest change first until the page reaches its byte budget; the rest are listed with their Storybook links.
 * When GitHub refuses the page, it is published again with a smaller budget, and finally with no images.
 */
import { appendFile, readdir, readFile, realpath, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

import { insideDirectory, workspacePath } from './stories';
import type { ShardSummary, StoryResult, StoryStatus } from './types';

const MAIN_STORYBOOK = 'https://storybook.dune.zone';
const ARTIFACT_NAME = 'Visual changes';
/* GitHub does not document a size limit for an artifact yet; these are the budgets tried in turn. */
const IMAGE_BUDGETS = [12_000_000, 3_000_000, 0];

const HEADINGS: Record<StoryStatus, { title: string; help: string }> = {
  changed: {
    title: 'Changed',
    help: 'Renders differently on this branch than on main, the same way on every capture.',
  },
  added: { title: 'New', help: 'Stories this branch adds.' },
  removed: { title: 'Removed', help: 'Stories main has and this branch does not.' },
  unstable: {
    title: 'Unstable',
    help: 'Differs from main, but also from its own earlier capture, so part of it moves or loads late. Look for the change you meant; the rest is noise.',
  },
  failed: {
    title: 'Failed to capture',
    help: 'Threw while rendering or in its play, or did not finish within a minute, twice.',
  },
};
const ORDER: StoryStatus[] = ['changed', 'added', 'unstable', 'failed', 'removed'];

export type ReportInput = {
  shards: ShardSummary[];
  /* Data URIs by the image paths the shards recorded. */
  images: Map<string, string>;
  branchStorybook?: string;
  runUrl?: string;
  imageBudget: number;
};

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);
}

function storyLink(base: string, id: string): string {
  return `${base}/?path=/story/${encodeURIComponent(id)}`;
}

/* Largest change first, so a change that touches many stories shows its clearest examples within the budget. */
function byImpact(left: StoryResult, right: StoryResult): number {
  return (right.changedPixels ?? 0) - (left.changedPixels ?? 0) || (left.id < right.id ? -1 : 1);
}

function storyImageBytes(result: StoryResult, images: Map<string, string>): number {
  return [result.images.before, result.images.after, result.images.diff].reduce(
    (total, path) => total + ((path && images.get(path)?.length) || 0),
    0
  );
}

function storyLinks(result: StoryResult, branchStorybook: string | undefined): string {
  const links: string[] = [];
  if (branchStorybook && result.status !== 'removed') {
    links.push(`<a href="${escapeHtml(storyLink(branchStorybook, result.id))}">This branch</a>`);
  }
  if (result.status !== 'added') {
    links.push(`<a href="${escapeHtml(storyLink(MAIN_STORYBOOK, result.id))}">main</a>`);
  }
  return links.join(' · ');
}

/* One copy of each image; the mode buttons only change how CSS lays the two figures out. */
function compareView(before: string, after: string, diff: string | null): string {
  const mask = diff ? `<img class="mask" src="${diff}" alt="Changed pixels">` : '';
  return `<div class="compare" data-mode="side">
  <div class="modes"><button data-mode="side">Side by side</button><button data-mode="slider">Slider</button><button data-mode="diff">Highlight</button></div>
  <div class="frames">
    <figure class="before"><figcaption>main</figcaption><img src="${before}" alt="main"></figure>
    <figure class="after"><figcaption>This branch</figcaption><div class="layer"><img src="${after}" alt="This branch">${mask}</div></figure>
  </div>
  <input type="range" min="0" max="100" value="50" aria-label="Reveal this branch">
</div>`;
}

function storyBody(result: StoryResult, images: Map<string, string> | null): string {
  const image = (path: string | undefined) => (path && images?.get(path)) || null;
  const [before, after, diff] = [image(result.images.before), image(result.images.after), image(result.images.diff)];
  if (before && after) {
    return compareView(before, after, diff);
  }
  const only = after ?? before;
  return only ? `<figure><img src="${only}" alt="${after ? 'This branch' : 'main'}"></figure>` : '';
}

function storyCard(
  result: StoryResult,
  images: Map<string, string> | null,
  branchStorybook: string | undefined
): string {
  const pixels = result.changedPixels
    ? `<span class="muted">${result.changedPixels.toLocaleString('en')} pixels</span>`
    : '';
  const message = result.message ? `<p class="message">${escapeHtml(result.message)}</p>` : '';
  return `<article><header><h3>${escapeHtml(result.title)} / ${escapeHtml(result.name)}</h3><span class="links">${storyLinks(result, branchStorybook)}</span>${pixels}</header>${message}${storyBody(result, images)}</article>`;
}

type Tally = {
  byStatus: Map<StoryStatus, StoryResult[]>;
  summary: string;
  missingNote: string;
  commits: ShardSummary | undefined;
};

function tally(shards: ShardSummary[]): Tally {
  const results = shards.flatMap((shard) => shard.results);
  const compared = shards.reduce((total, shard) => total + shard.compared, 0);
  const unchanged = shards.reduce((total, shard) => total + shard.unchanged, 0);
  const expected = Math.max(0, ...shards.map((shard) => shard.count));
  const present = new Set(shards.map((shard) => shard.index));
  const missing = Array.from({ length: expected }, (_, position) => position + 1).filter(
    (index) => !present.has(index)
  );
  const byStatus = new Map(
    ORDER.map((status) => [status, results.filter((result) => result.status === status).sort(byImpact)])
  );
  const counts = ORDER.filter((status) => byStatus.get(status)!.length > 0)
    .map((status) => `${byStatus.get(status)!.length} ${HEADINGS[status].title.toLowerCase()}`)
    .join(', ');
  return {
    byStatus,
    summary:
      results.length === 0
        ? `No visual changes in ${compared} stories.`
        : `${counts}; ${unchanged} of ${compared} stories unchanged.`,
    missingNote:
      missing.length === 0
        ? ''
        : `Capture shard${missing.length > 1 ? 's' : ''} ${missing.join(', ')} of ${expected} did not finish, so their stories are not compared.`,
    commits: shards.find((shard) => shard.baseSha && shard.headSha),
  };
}

/* Embeds stories in the given order until the byte budget runs out; later stories keep their links but lose their images. */
function renderSections(
  byStatus: Tally['byStatus'],
  images: Map<string, string>,
  imageBudget: number,
  branchStorybook: string | undefined
): { sections: string[]; omitted: number } {
  let budget = imageBudget;
  let omitted = 0;
  const sections = ORDER.filter((status) => byStatus.get(status)!.length > 0).map((status) => {
    const cards = byStatus.get(status)!.map((result) => {
      const size = storyImageBytes(result, images);
      const embed = size > 0 && size <= budget;
      budget -= embed ? size : 0;
      omitted += !embed && size > 0 ? 1 : 0;
      return storyCard(result, embed ? images : null, branchStorybook);
    });
    return `<section><h2>${HEADINGS[status].title} <span class="count">${byStatus.get(status)!.length}</span></h2><p class="muted">${HEADINGS[status].help}</p>${cards.join('\n')}</section>`;
  });
  return { sections, omitted };
}

function paragraph(text: string, className?: string): string {
  if (!text) {
    return '';
  }
  return className ? `<p class="${className}">${text}</p>` : `<p>${text}</p>`;
}

const STYLE = `
  :root { color-scheme: dark; --ground: #1b1712; --panel: #26201a; --line: #3d342a; --text: #efe6d8; --muted: #b3a593; --accent: #e0a84a; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 24px; background: var(--ground); color: var(--text); font: 14px/1.5 system-ui, sans-serif; }
  a { color: var(--accent); }
  code { font-family: ui-monospace, monospace; }
  h1 { margin: 0 0 4px; font-size: 22px; }
  h2 { margin: 32px 0 4px; font-size: 18px; }
  h3 { margin: 0; font-size: 14px; font-weight: 600; }
  .count, .muted { color: var(--muted); }
  .count { font-weight: 400; }
  .warning { color: #f0a090; }
  article { margin: 16px 0; padding: 16px; background: var(--panel); border: 1px solid var(--line); border-radius: 8px; }
  article header { display: flex; flex-wrap: wrap; gap: 12px; align-items: baseline; margin-bottom: 12px; }
  .message { color: #f0a090; font-family: ui-monospace, monospace; font-size: 12px; }
  img { display: block; max-width: 100%; height: auto; }
  figure { margin: 0; }
  figcaption { color: var(--muted); font-size: 12px; margin-bottom: 4px; }
  .modes { display: flex; gap: 8px; margin-bottom: 12px; }
  .modes button { background: var(--ground); color: var(--text); border: 1px solid var(--line); border-radius: 6px; padding: 4px 10px; cursor: pointer; font: inherit; }
  .compare[data-mode="side"] button[data-mode="side"], .compare[data-mode="slider"] button[data-mode="slider"], .compare[data-mode="diff"] button[data-mode="diff"] { border-color: var(--accent); }
  /* Boxes shrink to the screenshot, so the mask and the slider's clip line up with its pixels on a wide window. */
  .layer { position: relative; width: fit-content; max-width: 100%; }
  .mask { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0.85; display: none; }
  .compare input { display: none; width: 100%; margin-top: 8px; }
  .compare[data-mode="side"] .frames { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; align-items: start; }
  .compare[data-mode="slider"] .frames { display: grid; width: fit-content; max-width: 100%; }
  .compare[data-mode="slider"] .frames > figure { grid-area: 1 / 1; }
  .compare[data-mode="slider"] .after { clip-path: inset(0 0 0 var(--reveal, 50%)); }
  .compare[data-mode="slider"] figcaption { visibility: hidden; }
  .compare[data-mode="slider"] input { display: block; }
  .compare[data-mode="diff"] .before { display: none; }
  .compare[data-mode="diff"] .mask { display: block; }
`;

const SCRIPT = `
  for (const compare of document.querySelectorAll('.compare')) {
    for (const button of compare.querySelectorAll('.modes button')) {
      button.addEventListener('click', () => { compare.dataset.mode = button.dataset.mode; });
    }
    const range = compare.querySelector('input[type="range"]');
    range.addEventListener('input', () => { compare.style.setProperty('--reveal', range.value + '%'); });
  }
`;

function renderMarkdown(tallied: Tally, storybookLinks: string): string {
  const markdownText = (text: string) => text.replace(/[\\`*_[\]<>|]/g, '\\$&');
  const lines = [`### ${ARTIFACT_NAME}`, '', tallied.summary];
  if (tallied.missingNote) {
    lines.push('', tallied.missingNote);
  }
  lines.push('', storybookLinks.replace(/<a href="([^"]+)">([^<]+)<\/a>/g, '[$2]($1)'));
  for (const status of ORDER.filter((candidate) => tallied.byStatus.get(candidate)!.length > 0)) {
    lines.push('', `**${HEADINGS[status].title}**`, '');
    for (const result of tallied.byStatus.get(status)!) {
      lines.push(`- ${markdownText(`${result.title} / ${result.name}${result.message ? `: ${result.message}` : ''}`)}`);
    }
  }
  return `${lines.join('\n')}\n`;
}

export function renderReport({ shards, images, branchStorybook, runUrl, imageBudget }: ReportInput): {
  html: string;
  markdown: string;
} {
  const tallied = tally(shards);
  const { sections, omitted } = renderSections(tallied.byStatus, images, imageBudget, branchStorybook);
  const omittedNote =
    omitted === 0
      ? ''
      : `${omitted === 1 ? '1 story is' : `${omitted} stories are`} listed without images to keep this page small; open them in Storybook.`;
  const storybookLinks = [
    branchStorybook ? `<a href="${escapeHtml(branchStorybook)}">Storybook for this branch</a>` : '',
    `<a href="${MAIN_STORYBOOK}">Storybook for main</a>`,
    runUrl ? `<a href="${escapeHtml(runUrl)}">Workflow run</a>` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const { commits } = tallied;
  const commitLine = commits
    ? `main at <code>${escapeHtml(commits.baseSha!.slice(0, 7))}</code>, this branch merged at <code>${escapeHtml(commits.headSha!.slice(0, 7))}</code>`
    : '';
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${ARTIFACT_NAME}</title>
<style>${STYLE}</style>
</head>
<body>
<h1>${ARTIFACT_NAME}</h1>
${paragraph(escapeHtml(tallied.summary))}
${paragraph(escapeHtml(tallied.missingNote), 'warning')}
${paragraph(escapeHtml(omittedNote), 'muted')}
${paragraph(storybookLinks)}
${paragraph(commitLine, 'muted')}
${sections.join('\n')}
<script>${SCRIPT}</script>
</body>
</html>
`;
  return { html, markdown: renderMarkdown(tallied, storybookLinks) };
}

async function readShards(directory: string): Promise<ShardSummary[]> {
  const names = (await readdir(directory)).filter((name) => /^results-\d+\.json$/.test(name));
  return Promise.all(
    names.map(async (name) => JSON.parse(await readFile(join(directory, name), 'utf8')) as ShardSummary)
  );
}

/* The workflow downloads every shard's files into one directory, so each image path is relative to it. */
async function readImages(directory: string, shards: ShardSummary[]): Promise<Map<string, string>> {
  const images = new Map<string, string>();
  const root = await realpath(directory);
  for (const result of shards.flatMap((shard) => shard.results)) {
    for (const path of [result.images.before, result.images.after, result.images.diff].filter(Boolean) as string[]) {
      /* The results come from the pull request's own run: an image path that leads out of the directory is not read. */
      const target = await realpath(join(root, path)).catch(() => null);
      if (target === null || !insideDirectory(root, target)) {
        continue;
      }
      const file = Bun.file(target);
      if (await file.exists()) {
        const type = path.endsWith('.png') ? 'image/png' : 'image/jpeg';
        images.set(path, `data:${type};base64,${Buffer.from(await file.arrayBuffer()).toString('base64')}`);
      }
    }
  }
  return images;
}

type Publication = { repository: string; token: string; pr: string; commit: string };

async function github(publication: Publication, path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`https://api.github.com/repos/${publication.repository}${path}`, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${publication.token}`,
      'Content-Type': 'application/json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });
}

/* A report for a commit the pull request has moved past would replace the newer one, so it is dropped. */
async function stillCurrent(publication: Publication): Promise<boolean> {
  const response = await github(publication, `/pulls/${publication.pr}`);
  if (!response.ok) {
    throw new Error(`Reading pull request #${publication.pr} failed: ${response.status} ${await response.text()}`);
  }
  const pull = (await response.json()) as { state: string; head: { sha: string } };
  return pull.state === 'open' && pull.head.sha === publication.commit;
}

async function put(publication: Publication, html: string): Promise<Response> {
  const path = `/pulls/${publication.pr}/artifacts/${encodeURIComponent(ARTIFACT_NAME)}`;
  const body = JSON.stringify({ type: 'embedded_html', commit_oid: publication.commit, body: html });
  for (let attempt = 1; ; attempt += 1) {
    const response = await github(publication, path, { method: 'PUT', body });
    const retryable = response.status === 429 || response.status >= 500;
    if (!retryable || attempt === 3) {
      return response;
    }
    await Bun.sleep(attempt * 5000);
  }
}

if (import.meta.main) {
  const { values } = parseArgs({
    options: {
      results: { type: 'string', default: 'visual-results' },
      out: { type: 'string', default: 'visual-report.html' },
      pr: { type: 'string' },
      commit: { type: 'string' },
      'branch-storybook': { type: 'string' },
      'run-url': { type: 'string' },
      publish: { type: 'boolean', default: false },
    },
  });
  const resultsDirectory = workspacePath(values.results);
  const outFile = workspacePath(values.out);
  const shards = await readShards(resultsDirectory);
  if (shards.length === 0) {
    throw new Error(`No results-<n>.json in ${values.results}: no capture shard finished.`);
  }
  const images = await readImages(resultsDirectory, shards);
  const render = (imageBudget: number) =>
    renderReport({
      shards,
      images,
      branchStorybook: values['branch-storybook'],
      runUrl: values['run-url'],
      imageBudget,
    });

  const first = render(IMAGE_BUDGETS[0]);
  await writeFile(outFile, first.html);
  console.log(first.markdown);
  if (process.env.GITHUB_STEP_SUMMARY) {
    await appendFile(process.env.GITHUB_STEP_SUMMARY, first.markdown);
  }
  if (values.publish) {
    const publication = {
      repository: process.env.GITHUB_REPOSITORY ?? '',
      token: process.env.GITHUB_TOKEN ?? '',
      pr: values.pr ?? '',
      commit: values.commit ?? '',
    };
    if (Object.values(publication).some((value) => value === '')) {
      throw new Error('Publishing needs GITHUB_TOKEN, GITHUB_REPOSITORY, --pr and --commit.');
    }
    if (!(await stillCurrent(publication))) {
      console.log(
        `Pull request #${publication.pr} is closed or has moved past ${publication.commit}; nothing published.`
      );
    } else {
      for (const [attempt, budget] of IMAGE_BUDGETS.entries()) {
        const { html } = attempt === 0 ? first : render(budget);
        const response = await put(publication, html);
        if (response.ok) {
          console.log(
            `Published "${ARTIFACT_NAME}" to #${publication.pr} (${(html.length / 1_048_576).toFixed(1)} MB).`
          );
          break;
        }
        const reason = `${response.status} ${await response.text()}`;
        if (attempt === IMAGE_BUDGETS.length - 1 || response.status < 400 || response.status >= 500) {
          throw new Error(`Publishing the artifact failed: ${reason}`);
        }
        console.log(
          `GitHub refused the ${(html.length / 1_048_576).toFixed(1)} MB page (${reason}); trying with fewer images.`
        );
      }
    }
  }
}
