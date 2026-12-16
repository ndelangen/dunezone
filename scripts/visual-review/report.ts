/*
 * Joins the shard results into one self-contained HTML page and, with --publish, attaches it to the pull request's Artifacts tab.
 * `bun scripts/visual-review/report.ts --results <dir> --out <file> [--pr <n> --commit <sha> --branch-storybook <url> --run-url <url> --publish]`
 *
 * Images are embedded as data URIs, so the page needs no server and keeps working after the run's own files expire.
 * Only the first EMBED_LIMIT stories of each kind carry images; the rest are listed with their Storybook links.
 */
import { appendFile, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

import type { ShardSummary, StoryResult, StoryStatus } from './shard';

const MAIN_STORYBOOK = 'https://storybook.dune.zone';
const ARTIFACT_NAME = 'Visual changes';
const EMBED_LIMIT = 40;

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

async function readShards(directory: string): Promise<ShardSummary[]> {
  const names = (await readdir(directory)).filter((name) => /^results-\d+\.json$/.test(name));
  return Promise.all(
    names.map(async (name) => JSON.parse(await readFile(join(directory, name), 'utf8')) as ShardSummary)
  );
}

/* The workflow downloads every shard's files into one directory, so each image path is relative to it. */
async function imageData(directory: string, relative: string | undefined): Promise<string | null> {
  if (!relative) {
    return null;
  }
  const file = Bun.file(join(directory, relative));
  if (!(await file.exists())) {
    return null;
  }
  const type = relative.endsWith('.png') ? 'image/png' : 'image/jpeg';
  return `data:${type};base64,${Buffer.from(await file.arrayBuffer()).toString('base64')}`;
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);
}

function storyLink(base: string, id: string): string {
  return `${base}/?path=/story/${encodeURIComponent(id)}`;
}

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
  failed: { title: 'Failed to capture', help: 'Did not finish rendering within a minute, twice.' },
};
const ORDER: StoryStatus[] = ['changed', 'added', 'unstable', 'failed', 'removed'];

async function storyCard(result: StoryResult, embed: boolean, branchStorybook: string | undefined): Promise<string> {
  const [before, after, diff] = embed
    ? await Promise.all(
        [result.images.before, result.images.after, result.images.diff].map((image) => imageData(values.results, image))
      )
    : [null, null, null];
  const links = [
    branchStorybook && result.status !== 'removed'
      ? `<a href="${escapeHtml(storyLink(branchStorybook, result.id))}">This branch</a>`
      : '',
    result.status !== 'added' ? `<a href="${escapeHtml(storyLink(MAIN_STORYBOOK, result.id))}">main</a>` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const pixels = result.changedPixels
    ? `<span class="muted">${result.changedPixels.toLocaleString('en')} pixels</span>`
    : '';
  const message = result.message ? `<p class="message">${escapeHtml(result.message)}</p>` : '';
  let images = '';
  if (before && after) {
    images = `<div class="compare" data-mode="side">
  <div class="modes"><button data-mode="side">Side by side</button><button data-mode="slider">Slider</button><button data-mode="diff">Highlight</button></div>
  <div class="side"><figure><figcaption>main</figcaption><img src="${before}" alt="main"></figure><figure><figcaption>This branch</figcaption><img src="${after}" alt="This branch"></figure></div>
  <div class="slider"><div class="stack"><img src="${before}" alt="main"><div class="top"><img src="${after}" alt="This branch"></div></div><input type="range" min="0" max="100" value="50" aria-label="Reveal this branch"></div>
  <div class="diff"><div class="stack"><img src="${after}" alt="This branch">${diff ? `<img class="mask" src="${diff}" alt="Changed pixels">` : ''}</div></div>
</div>`;
  } else if (after || before) {
    images = `<figure><img src="${after ?? before}" alt="${after ? 'This branch' : 'main'}"></figure>`;
  }
  return `<article><header><h3>${escapeHtml(result.title)} / ${escapeHtml(result.name)}</h3><span class="links">${links}</span>${pixels}</header>${message}${images}</article>`;
}

export async function renderReport(
  shards: ShardSummary[],
  branchStorybook: string | undefined,
  runUrl: string | undefined
): Promise<{ html: string; markdown: string }> {
  const results = shards.flatMap((shard) => shard.results).sort((left, right) => (left.id < right.id ? -1 : 1));
  const compared = shards.reduce((total, shard) => total + shard.compared, 0);
  const unchanged = shards.reduce((total, shard) => total + shard.unchanged, 0);
  const byStatus = new Map(ORDER.map((status) => [status, results.filter((result) => result.status === status)]));
  const counts = ORDER.filter((status) => byStatus.get(status)!.length > 0)
    .map((status) => `${byStatus.get(status)!.length} ${HEADINGS[status].title.toLowerCase()}`)
    .join(', ');
  const summary =
    results.length === 0
      ? `No visual changes in ${compared} stories.`
      : `${counts}; ${unchanged} of ${compared} stories unchanged.`;

  const sections: string[] = [];
  for (const status of ORDER) {
    const list = byStatus.get(status)!;
    if (list.length === 0) {
      continue;
    }
    const cards = await Promise.all(
      list.map((result, position) => storyCard(result, position < EMBED_LIMIT, branchStorybook))
    );
    const more =
      list.length > EMBED_LIMIT
        ? `<p class="muted">Images are shown for the first ${EMBED_LIMIT}; open the rest in Storybook.</p>`
        : '';
    sections.push(
      `<section><h2>${HEADINGS[status].title} <span class="count">${list.length}</span></h2><p class="muted">${HEADINGS[status].help}</p>${more}${cards.join('\n')}</section>`
    );
  }
  const storybookLinks = [
    branchStorybook ? `<a href="${escapeHtml(branchStorybook)}">Storybook for this branch</a>` : '',
    `<a href="${MAIN_STORYBOOK}">Storybook for main</a>`,
    runUrl ? `<a href="${escapeHtml(runUrl)}">Workflow run</a>` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${ARTIFACT_NAME}</title>
<style>
  :root { color-scheme: dark; --ground: #1b1712; --panel: #26201a; --line: #3d342a; --text: #efe6d8; --muted: #b3a593; --accent: #e0a84a; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 24px; background: var(--ground); color: var(--text); font: 14px/1.5 system-ui, sans-serif; }
  a { color: var(--accent); }
  h1 { margin: 0 0 4px; font-size: 22px; }
  h2 { margin: 32px 0 4px; font-size: 18px; }
  h3 { margin: 0; font-size: 14px; font-weight: 600; }
  .count { color: var(--muted); font-weight: 400; }
  .muted { color: var(--muted); }
  article { margin: 16px 0; padding: 16px; background: var(--panel); border: 1px solid var(--line); border-radius: 8px; }
  article header { display: flex; flex-wrap: wrap; gap: 12px; align-items: baseline; margin-bottom: 12px; }
  .message { color: #f0a090; font-family: ui-monospace, monospace; font-size: 12px; }
  img { display: block; max-width: 100%; height: auto; }
  figure { margin: 0; }
  figcaption { color: var(--muted); font-size: 12px; margin-bottom: 4px; }
  .modes { display: flex; gap: 8px; margin-bottom: 12px; }
  .modes button { background: var(--ground); color: var(--text); border: 1px solid var(--line); border-radius: 6px; padding: 4px 10px; cursor: pointer; font: inherit; }
  .side { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .stack { position: relative; }
  .stack .top { position: absolute; inset: 0; overflow: hidden; clip-path: inset(0 0 0 var(--reveal, 50%)); }
  .stack .mask { position: absolute; inset: 0; width: 100%; opacity: 0.85; }
  .slider input { width: 100%; }
  .compare > .side, .compare > .slider, .compare > .diff { display: none; }
  .compare[data-mode="side"] > .side, .compare[data-mode="slider"] > .slider, .compare[data-mode="diff"] > .diff { display: block; }
  .compare[data-mode="side"] > .side { display: grid; }
  .compare[data-mode="side"] button[data-mode="side"], .compare[data-mode="slider"] button[data-mode="slider"], .compare[data-mode="diff"] button[data-mode="diff"] { border-color: var(--accent); }
</style>
</head>
<body>
<h1>${ARTIFACT_NAME}</h1>
<p>${escapeHtml(summary)}</p>
<p>${storybookLinks}</p>
${sections.join('\n')}
<script>
  for (const compare of document.querySelectorAll('.compare')) {
    for (const button of compare.querySelectorAll('.modes button')) {
      button.addEventListener('click', () => { compare.dataset.mode = button.dataset.mode; });
    }
    const range = compare.querySelector('input[type="range"]');
    const top = compare.querySelector('.slider .top');
    range.addEventListener('input', () => { top.style.setProperty('--reveal', range.value + '%'); });
  }
</script>
</body>
</html>
`;

  const lines = [
    `### ${ARTIFACT_NAME}`,
    '',
    summary,
    '',
    storybookLinks.replace(/<a href="([^"]+)">([^<]+)<\/a>/g, '[$2]($1)'),
  ];
  for (const status of ORDER) {
    const list = byStatus.get(status)!;
    if (list.length === 0) {
      continue;
    }
    lines.push('', `**${HEADINGS[status].title}**`, '');
    for (const result of list) {
      lines.push(`- ${result.title} / ${result.name}${result.message ? `: ${result.message}` : ''}`);
    }
  }
  return { html, markdown: `${lines.join('\n')}\n` };
}

async function publish(html: string) {
  const token = process.env.GITHUB_TOKEN;
  const repository = process.env.GITHUB_REPOSITORY;
  if (!token || !repository || !values.pr || !values.commit) {
    throw new Error('Publishing needs GITHUB_TOKEN, GITHUB_REPOSITORY, --pr and --commit.');
  }
  const response = await fetch(
    `https://api.github.com/repos/${repository}/pulls/${values.pr}/artifacts/${encodeURIComponent(ARTIFACT_NAME)}`,
    {
      method: 'PUT',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      body: JSON.stringify({ type: 'embedded_html', commit_oid: values.commit, body: html }),
    }
  );
  if (!response.ok) {
    throw new Error(`Publishing the artifact failed: ${response.status} ${await response.text()}`);
  }
  console.log(
    `Published "${ARTIFACT_NAME}" to pull request #${values.pr} (${(html.length / 1_048_576).toFixed(1)} MB).`
  );
}

if (import.meta.main) {
  const { html, markdown } = await renderReport(
    await readShards(values.results),
    values['branch-storybook'],
    values['run-url']
  );
  await writeFile(values.out, html);
  console.log(markdown);
  if (process.env.GITHUB_STEP_SUMMARY) {
    await appendFile(process.env.GITHUB_STEP_SUMMARY, markdown);
  }
  if (values.publish) {
    await publish(html);
  }
}
