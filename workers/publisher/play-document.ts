import { PLAY_RESERVED_GAME_ADDRESSES } from '../../src/shared/play/gameNamePolicy';
import { PLAY_GAME_ADDRESS } from '../../src/shared/play/invitePreview';
import { SOCIAL_CARD_HEIGHT, SOCIAL_CARD_WIDTH } from '../../src/shared/socialCard';

/*
 * Link-preview tags for Play's pages (Norbert, 2026-12-07; docs/technical/play-link-previews.md). Play's pages are
 * browser-only and stay out of search, so the Worker adds Open Graph tags to the app shell it serves at /play and
 * /play/<game>. The lobby points at its fixed picture and a game at the card play-link-preview.ts draws for it.
 * This module draws nothing, so the application server's bundle stays free of the renderer.
 */

export const LOBBY_PREVIEW_IMAGE = '/social-preview/lobby.jpg';

type Assets = Pick<Fetcher, 'fetch'>;

/** A game's address from a Play path, or null for the lobby and every page below it that is not a game. */
export function gameAddress(segment: string | undefined): string | null {
  if (!segment) {
    return null;
  }
  let address: string;
  try {
    address = decodeURIComponent(segment).toLowerCase();
  } catch {
    return null;
  }
  return PLAY_GAME_ADDRESS.test(address) && !(PLAY_RESERVED_GAME_ADDRESSES as readonly string[]).includes(address)
    ? address
    : null;
}

/** Whether the path is one of Play's pages, as opposed to a file beside them. */
export function isPlayDocumentPath(pathname: string): boolean {
  return playPage(pathname) !== null;
}

/** The Play pages this adds tags to: the lobby, and one segment below it (a game, or create). */
function playPage(pathname: string): { address: string | null } | null {
  const [root, page, ...below] = pathname.replace(/\/$/, '').split('/').slice(1);
  if (root?.toLowerCase() !== 'play' || below.length > 0) {
    return null;
  }
  /* A file beside the pages, such as a picture, is never a page. */
  try {
    if (page !== undefined && /[./\\]/.test(decodeURIComponent(page))) {
      return null;
    }
  } catch {
    return null;
  }
  return { address: gameAddress(page) };
}

function escapeAttribute(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
}

function playPreviewTags(origin: string, pathname: string, address: string | null): string {
  const invite = address !== null;
  /* Neutral words: the address may name a game that has finished, and the picture says what this one is. */
  const title = invite ? 'A game of Dune on Dune Play' : 'Play Dune online';
  const description = invite
    ? 'Open the table on Dune Play, in your browser: take a seat or watch.'
    : 'Find a game and take a seat: the Dune board game online, in your browser, with every faction and your homebrew.';
  const image = new URL(invite ? `/social/play/${address}.png` : LOBBY_PREVIEW_IMAGE, origin).href;
  const alt = invite ? 'The game, its ruleset, its host and its seats.' : 'Find a game. Take a seat.';
  const tags: [string, string, string][] = [
    ['property', 'og:type', 'website'],
    ['property', 'og:site_name', 'Dune Zone'],
    ['property', 'og:title', title],
    ['property', 'og:description', description],
    ['property', 'og:url', new URL(pathname, origin).href],
    ['property', 'og:image', image],
    ['property', 'og:image:alt', alt],
    /* An invite's picture is a drawn PNG, or the lobby's JPEG when the game is gone, so only the lobby names a type. */
    ...(invite ? [] : [['property', 'og:image:type', 'image/jpeg'] as [string, string, string]]),
    ['property', 'og:image:width', String(SOCIAL_CARD_WIDTH)],
    ['property', 'og:image:height', String(SOCIAL_CARD_HEIGHT)],
    ['name', 'twitter:card', 'summary_large_image'],
    ['name', 'twitter:title', title],
    ['name', 'twitter:description', description],
    ['name', 'twitter:image', image],
    ['name', 'twitter:image:alt', alt],
  ];
  return tags.map(([key, name, content]) => `<meta ${key}="${name}" content="${escapeAttribute(content)}">`).join('');
}

/**
 * The app shell for /play and /play/<game>, with link-preview tags in its head.
 * Null for every other path.
 * The shell's inline scripts are unchanged, so the hashes its security policy names still match.
 */
export async function handlePlayDocumentRequest(
  request: Request,
  assets: Assets | undefined
): Promise<Response | null> {
  if (!assets || !['GET', 'HEAD'].includes(request.method)) {
    return null;
  }
  const url = new URL(request.url);
  const page = playPage(url.pathname);
  if (!page) {
    return null;
  }
  const shell = await assets.fetch(new Request(new URL('/index.html', url), request));
  if (!shell.ok || !shell.headers.get('Content-Type')?.includes('text/html')) {
    return shell;
  }
  const tags = playPreviewTags(url.origin, url.pathname, page.address);
  const response = new HTMLRewriter()
    .on('head', {
      element(head) {
        head.append(tags, { html: true });
      },
    })
    .transform(shell);
  const delivered = new Response(request.method === 'HEAD' ? null : response.body, response);
  /* Play stays out of search (#1094); the tags are for link previews only. */
  delivered.headers.set('X-Robots-Tag', 'noindex');
  delivered.headers.delete('Content-Length');
  return delivered;
}
