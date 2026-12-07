import { publishedR2Key } from '../../src/shared/asset-publishing/publicationTargets';
import { PLAY_INVITE_PREVIEW_QUERY, playInvitePreviewSchema } from '../../src/shared/play/invitePreview';
import type { PlayInvitePreview } from '../../src/shared/play/invitePreview';
import { readBoundedJson, runWithDeadline } from './http';
import { jpegProfile } from './image-inspection';
import { gameAddress, LOBBY_PREVIEW_IMAGE } from './play-document';
import type { InviteArtwork } from './play-invite-card';
import { publicCachedResponse } from './public-cache';
import type { PublicCache } from './public-cache';
import { releaseRenderSlot, takeRenderSlot } from './render-slots';

/*
 * A game invite's link-preview picture (Norbert, 2026-12-07; docs/technical/play-link-previews.md): the boarding pass
 * while seats are open, the seat ring once the table is full. play-document.ts points the game's page at it.
 */

const INVITE_IMAGE = /^\/social\/play\/([^/]+)\.png$/;
/* Seats change as players join, so a drawn invite is kept for minutes, not the catalogue card's day. */
const INVITE_CACHE_SECONDS = 300;
const QUERY_DEADLINE_MS = 5000;
const MAX_QUERY_BYTES = 64_000;
const MAX_TOKEN_BYTES = 2_000_000;
const MAX_TOKEN_SIDE = 2048;
/* Artwork that does not arrive in time is drawn from its fallback instead. */
const ARTWORK_DEADLINE_MS = 3000;

type Assets = Pick<Fetcher, 'fetch'>;
type InviteEnv = {
  CONVEX_CLOUD_BASE_URL: string;
  ASSET_BUCKET: Pick<R2Bucket, 'get'>;
  ASSETS?: Assets;
  SOCIAL_RENDER_RATE_LIMIT?: Pick<RateLimit, 'limit'>;
};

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

/** Artwork that has not arrived by the deadline counts as missing, so a stalled read cannot hold the card. */
function inTime(picture: Promise<ArrayBuffer | null>): Promise<ArrayBuffer | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), ARTWORK_DEADLINE_MS);
  });
  return Promise.race([picture, late]).finally(() => clearTimeout(timer));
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
      if (!takeRenderSlot()) {
        return new Response('Invite image renderer is busy', {
          status: 503,
          headers: { ...headers, 'Retry-After': '10' },
        });
      }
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
          inTime(staticBytes(env.ASSETS, url.origin, '/video/band-poster.jpg')),
          inTime(staticBytes(env.ASSETS, url.origin, '/page/map.svg')),
          ...factionIds.map((id) => inTime(tokenPicture(env.ASSET_BUCKET, id))),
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
        releaseRenderSlot();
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
