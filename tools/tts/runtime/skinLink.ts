import { usesOnly } from '../../../src/shared/ascii';
import { isFileDigest, tableFileAddress } from '../../../src/shared/tableFilePath';
import { site } from './files';
import { printUrl } from './prints';
import type { Get, SetupState } from './sessionCatalogue';
import type { SessionModules } from './sessionModules';
import { idChars } from './sheetUrls';

type SkinImage = { skinFingerprint: string; skin: { id: string; name: string; front: string } };
type SkinLookup = SkinImage & { files: Record<string, string> };
export type SavedSkinLink = SkinImage & { slug: string };
export type SkinCandidate = SkinLookup & { slug: string; url: string };
type Pieces = Pick<SessionModules['kit']['pieces'], 'skin'>;
type OnPreview = (this: void, result: SkinCandidate | string) => void;

const linkPrefix = site + '/assets/skin/';
const imagePrefix = '/published/custom-board-skins/';
const imageSuffix = '/skin.jpg';
const slugChars = idChars + '-';

function validSlug(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 160 && usesOnly(value, slugChars);
}

function validSkinSlug(slug: unknown): slug is string {
  return validSlug(slug) && !slug.startsWith('-') && !slug.endsWith('-') && !slug.includes('--') && slug !== 'create';
}

/**
 * Only a catalogue slug enters the request.
 * Never send the pasted URL or its query string.
 */
export function skinSlug(link: string) {
  const path = link.trim().split('?')[0].split('#')[0];
  if (!path.startsWith(linkPrefix)) {
    return undefined;
  }
  const slug = path.slice(linkPrefix.length, path.endsWith('/') ? -1 : path.length);
  return validSkinSlug(slug) ? slug : undefined;
}

function row(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function validSkinId(id: unknown) {
  return typeof id === 'string' && id.length === 32 && usesOnly(id, idChars);
}

function validFront(front: unknown) {
  return (
    typeof front === 'string' &&
    front.startsWith(imagePrefix) &&
    front.endsWith(imageSuffix) &&
    isFileDigest(front.slice(imagePrefix.length, -imageSuffix.length))
  );
}

function validCustomSkin(skin: unknown) {
  if (!row(skin) || 'shading' in skin) {
    return false;
  }
  return validSkinId(skin.id) && typeof skin.name === 'string' && skin.name.length > 0 && validFront(skin.front);
}

function validImage(value: unknown): value is SkinImage {
  return row(value) && isFileDigest(value.skinFingerprint) && validCustomSkin(value.skin);
}

function imageKey(image: SkinImage) {
  return printUrl(image.skin.front).slice(site.length);
}

/* A skin can install only the PNG for this exact board and look, never unrelated file mappings. */
export function validSkinLookup(value: Record<string, unknown>) {
  const files = value.files;
  if (value.nextFilePage != null || !validImage(value)) {
    return false;
  }
  if (!row(files) || Object.keys(files).length !== 1) {
    return false;
  }
  const path = files[imageKey(value)];
  return typeof path === 'string' && tableFileAddress(path)?.extension === 'png';
}

function checkPreview(candidate: SkinCandidate, done: OnPreview) {
  WebRequest.head(candidate.url, (request) => {
    if (request.is_error || request.response_code !== 200) {
      done('Could not load the skin image. Try again.');
      return;
    }
    done(candidate);
  });
}

export function loadSkinLink(
  get: Get,
  pieces: Pieces,
  { boardSlug, skinFingerprint, link }: { boardSlug: string; skinFingerprint?: string; link: string },
  done: OnPreview
) {
  const slug = skinSlug(link);
  if (!slug) {
    done('Paste a skin link from dune.zone/assets/skin.');
    return;
  }
  if (!validSlug(boardSlug) || !isFileDigest(skinFingerprint)) {
    done('This board does not support custom skins.');
    return;
  }
  get<SkinLookup>(`custom-skins/${boardSlug}/${slug}`, (image, code) => {
    if (!image) {
      done(code === 404 ? 'Skin not found. Check the link.' : 'Could not load the skin. Try again.');
      return;
    }
    if (image.skinFingerprint !== skinFingerprint) {
      done('This skin does not match the current board.');
      return;
    }
    const { skin, files } = image;
    const url = pieces.skin(skin, files);
    checkPreview({ skin, skinFingerprint, files, slug, url }, done);
  });
}

export function validSavedLink(value: unknown): value is SavedSkinLink {
  return validImage(value) && 'slug' in value && validSkinSlug(value.slug);
}

function skinsForSelection(state: SetupState, skin: SkinImage['skin']) {
  const source = state.rules?.board ?? state.supplement?.board;
  const skins = source
    ? (source.skins ?? []).slice()
    : (state.skins ?? []).filter((entry) => entry.id !== state.customSkin?.skin.id);
  const index = skins.findIndex((entry) => entry.id === skin.id);
  skins[index < 0 ? skins.length : index] = skin;
  return skins;
}

/** Recheck the board at confirmation and on reload. A borrowed board can change during the lookup. */
export function selectSkinLink(state: SetupState, link: SavedSkinLink | SkinCandidate) {
  if (!validSavedLink(link) || link.skinFingerprint !== state.skinFingerprint) {
    return false;
  }
  const { skin, skinFingerprint, slug } = link;
  const preview = state.preview?.source === state.board ? state.preview : undefined;
  if (preview?.model && preview.model.skinFingerprint !== skinFingerprint) {
    return false;
  }
  state.skins = skinsForSelection(state, skin);
  state.skin = skin;
  state.customSkin = { skin, skinFingerprint, slug };
  if ('url' in link) {
    preview?.ready.set(skin, link.url);
  }
  return true;
}

/**
 * Standalone skins may never have a public unversioned image.
 * Keep the one pinned file with the draft.
 */
export function savedSkinLink(link: SavedSkinLink | undefined, id: string | undefined, files: Record<string, string>) {
  if (!link || link.skin.id !== id) {
    return undefined;
  }
  const key = imageKey(link);
  return { customSkin: link, files: { [key]: files[key] } };
}
