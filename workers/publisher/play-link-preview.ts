import { publishedR2Key } from '../../src/shared/asset-publishing/publicationTargets';
import { PLAY_RESERVED_GAME_ADDRESSES } from '../../src/shared/play/gameNamePolicy';
import {
  PLAY_GAME_ADDRESS,
  PLAY_INVITE_PREVIEW_QUERY,
  playInvitePreviewSchema,
} from '../../src/shared/play/invitePreview';
import type { PlayInvitePreview } from '../../src/shared/play/invitePreview';
import { SOCIAL_CARD_HEIGHT, SOCIAL_CARD_WIDTH } from '../../src/shared/socialCard';
import { readBoundedJson, runWithDeadline } from './http';
import { jpegProfile } from './image-inspection';
import type { InviteArtwork } from './play-invite-card';
import { publicCachedResponse } from './public-cache';
import type { PublicCache } from './public-cache';

/*
 * Link previews for Play (Norbert, 2026-12-07). Play's pages are browser-only and stay out of search, so the Worker
 * adds Open Graph tags to the app shell it serves at /play and /play/<game>: the lobby points at its fixed picture,
 * a game at a card the Worker draws for it, the boarding pass while seats are open and the seat ring once the table
 * is full. Signed-in browsers get the same shell with the tags, which they ignore.
 */

export const LOBBY_PREVIEW_IMAGE = '/social-preview/lobby.jpg';
const INVITE_IMAGE = /^\/social\/play\/([^/]+)\.png$/;
/* Seats change as players join, so a drawn invite is kept for minutes, not the catalogue card's day. */
const INVITE_CACHE_SECONDS = 300;
const QUERY_DEADLINE_MS = 5000;
const MAX_QUERY_BYTES = 64_000;
const MAX_TOKEN_BYTES = 2_000_000;
const MAX_TOKEN_SIDE = 2048;
const MAX_ACTIVE_RENDERS = 2;
let activeRenders = 0;

type Assets = Pick<Fetcher, 'fetch'>;
type InviteEnv = {
  CONVEX_CLOUD_BASE_URL: string;
  ASSET_BUCKET: Pick<R2Bucket, 'get'>;
  ASSETS?: Assets;
  SOCIAL_RENDER_RATE_LIMIT?: Pick<RateLimit, 'limit'>;
};

/** A game's address from a Play path, or null for the lobby and every page below it that is not a game. */
function gameAddress(segment: string | undefined): string | null {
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

/** The Play pages this adds tags to: the lobby, and one segment below it (a game, or create). */
function playPage(pathname: string): { address: string | null } | null {
  const segments = pathname.replace(/\/$/, '').split('/').slice(1);
  if (segments[0] !== 'play' || segments.length > 2 || segments[1]?.includes('.')) {
    return null;
  }
  return { address: gameAddress(segments[1]) };
}

function escapeAttribute(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
}

export function playPreviewTags(origin: string, pathname: string, address: string | null): string {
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
  const shell = await assets.fetch(request);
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

async function invitePreview(env: InviteEnv, address: string): Promise<PlayInvitePreview | null> {
  return runWithDeadline(Date.now() + QUERY_DEADLINE_MS, async (signal) => {
    const response = await fetch(new URL('/api/query', env.CONVEX_CLOUD_BASE_URL), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: PLAY_INVITE_PREVIEW_QUERY, args: { address }, format: 'json' }),
      signal,
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error('Invite preview query failed');
    }
    const envelope = (await readBoundedJson(response, MAX_QUERY_BYTES, signal)) as {
      status?: unknown;
      value?: unknown;
    };
    if (envelope.status !== 'success') {
      throw new Error('Invite preview query failed');
    }
    return playInvitePreviewSchema.parse(envelope.value);
  });
}

/** A faction's published token picture, bounded like any card artwork; a faction without one is drawn in its colour. */
async function tokenPicture(bucket: InviteEnv['ASSET_BUCKET'], factionId: string): Promise<ArrayBuffer | null> {
  try {
    const object = await bucket.get(publishedR2Key('faction-token', factionId), {
      range: { offset: 0, length: MAX_TOKEN_BYTES + 1 },
    });
    if (!object) {
      return null;
    }
    if (object.size > MAX_TOKEN_BYTES) {
      await object.body.cancel();
      return null;
    }
    const buffer = await object.arrayBuffer();
    const { widthPx, heightPx } = jpegProfile(new Uint8Array(buffer));
    return widthPx > 0 && heightPx > 0 && widthPx <= MAX_TOKEN_SIDE && heightPx <= MAX_TOKEN_SIDE ? buffer : null;
  } catch {
    return null;
  }
}

async function staticBytes(assets: Assets | undefined, origin: string, path: string): Promise<ArrayBuffer | null> {
  if (!assets) {
    return null;
  }
  try {
    const response = await assets.fetch(new Request(new URL(path, origin)));
    return response.ok ? await response.arrayBuffer() : (await response.body?.cancel(), null);
  } catch {
    return null;
  }
}

function base64(bytes: ArrayBuffer): string {
  let binary = '';
  for (const byte of new Uint8Array(bytes)) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

type RenderInvite = (preview: PlayInvitePreview, artwork: InviteArtwork) => Promise<Uint8Array>;

async function render(...args: Parameters<RenderInvite>) {
  const { renderPlayInvite } = await import('./play-invite-renderer');
  return renderPlayInvite(...args);
}

/**
 * `/social/play/<game>.png`: the game's invite card, drawn from what the invite link may show (convex/playInvites.ts).
 * An address that names no inviting game sends the reader to the lobby's picture instead.
 */
export async function handlePlayInviteImageRequest(
  request: Request,
  env: InviteEnv,
  cache?: PublicCache,
  renderer: RenderInvite = render
): Promise<Response | null> {
  const url = new URL(request.url);
  const match = INVITE_IMAGE.exec(url.pathname);
  if (!match) {
    return null;
  }
  const headers = { 'X-Robots-Tag': 'noindex', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method not allowed', { status: 405, headers: { ...headers, Allow: 'GET, HEAD' } });
  }
  const address = gameAddress(match[1]);
  const lobby = () => Response.redirect(new URL(LOBBY_PREVIEW_IMAGE, url.origin).href, 302);
  if (!address) {
    return lobby();
  }
  const response = await publicCachedResponse(
    cache,
    new URL(`/social/play/${address}.png`, url.origin),
    'png',
    async () => {
      /* The lookup comes first, so an address that names no game spends no render slot and no render budget. */
      let preview: PlayInvitePreview | null;
      try {
        preview = await invitePreview(env, address);
      } catch {
        console.error(JSON.stringify({ event: 'play_invite_preview_failed' }));
        return new Response('Invite image temporarily unavailable', { status: 503, headers });
      }
      if (!preview) {
        /* Not stored: the next reader asks again, in case the game has only just been made. */
        return new Response(null, { status: 404, headers });
      }
      if (activeRenders >= MAX_ACTIVE_RENDERS) {
        return new Response('Invite image renderer is busy', {
          status: 503,
          headers: { ...headers, 'Retry-After': '10' },
        });
      }
      activeRenders += 1;
      try {
        /* Its own budget, so invite links shared in a busy chat cannot starve the catalogue's cards. */
        if (
          env.SOCIAL_RENDER_RATE_LIMIT &&
          !(await env.SOCIAL_RENDER_RATE_LIMIT.limit({ key: 'play-invite-render' })).success
        ) {
          return new Response('Too many social image renders', {
            status: 429,
            headers: { ...headers, 'Retry-After': '10' },
          });
        }
        const factionIds = [...new Set(preview.seats.flatMap(({ faction }) => (faction ? [faction.id] : [])))];
        const [desert, board, ...pictures] = await Promise.all([
          staticBytes(env.ASSETS, url.origin, '/video/band-poster.jpg'),
          staticBytes(env.ASSETS, url.origin, '/page/map.svg'),
          ...factionIds.map((id) => tokenPicture(env.ASSET_BUCKET, id)),
        ]);
        const tokens = new Map<string, ArrayBuffer>();
        factionIds.forEach((id, index) => {
          const picture = pictures[index];
          if (picture) {
            tokens.set(id, picture);
          }
        });
        const png = await renderer(preview, {
          desert: desert ?? null,
          board: board ? `data:image/svg+xml;base64,${base64(board)}` : null,
          tokens,
        });
        return new Response(png, {
          headers: {
            ...headers,
            'Cache-Control': 'public',
            'Content-Type': 'image/png',
            'Content-Length': String(png.byteLength),
          },
        });
      } catch {
        /* Errors can carry the game's words; only the bounded event name is logged. */
        console.error(JSON.stringify({ event: 'play_invite_image_failed' }));
        return new Response('Invite image temporarily unavailable', { status: 503, headers });
      } finally {
        activeRenders -= 1;
      }
    },
    () => INVITE_CACHE_SECONDS
  );
  if (response.status === 404) {
    await response.body?.cancel();
    return lobby();
  }
  if (request.method === 'HEAD') {
    await response.body?.cancel();
    return new Response(null, response);
  }
  return response;
}
