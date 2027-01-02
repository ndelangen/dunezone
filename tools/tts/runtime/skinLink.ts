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

// Only a catalogue slug enters the request. Never send the pasted URL or its query string.
export function skinSlug(link: string) {
  const path = link.trim().split('?')[0].split('#')[0];
  if (!path.startsWith(linkPrefix)) {
    return undefined;
  }
  const slug = path.slice(linkPrefix.length, path.endsWith('/') ? -1 : path.length);
  return validSkinSlug(slug) ? slug : undefined;
}

function validImage(value: unknown): value is SkinImage {
  if (!value || typeof value !== 'object' || !('skinFingerprint' in value) || !isFileDigest(value.skinFingerprint)) {
    return false;
  }
  const skin = 'skin' in value ? value.skin : undefined;
  if (!skin || typeof skin !== 'object' || !('front' in skin) || typeof skin.front !== 'string' || 'shading' in skin) {
    return false;
  }
  return (
    'id' in skin &&
    typeof skin.id === 'string' &&
    skin.id.length === 32 &&
    usesOnly(skin.id, idChars) &&
    'name' in skin &&
    typeof skin.name === 'string' &&
    skin.name.length > 0 &&
    skin.front.startsWith(imagePrefix) &&
    skin.front.endsWith(imageSuffix) &&
    isFileDigest(skin.front.slice(imagePrefix.length, -imageSuffix.length))
  );
}

function imageKey(image: SkinImage) {
  return printUrl(image.skin.front).slice(site.length);
}

// A skin can install only the PNG for this exact board and look, never unrelated file mappings.
export function validSkinLookup(value: Record<string, unknown>) {
  const files = value.files;
  if (value.nextFilePage != null || !validImage(value) || !files || typeof files !== 'object') {
    return false;
  }
  const path = (files as Record<string, unknown>)[imageKey(value)];
  return Object.keys(files).length === 1 && typeof path === 'string' && tableFileAddress(path)?.extension === 'png';
}

export function loadSkinLink(
  get: Get,
  pieces: Pieces,
  boardSlug: string,
  fingerprint: string | undefined,
  link: string,
  done: (this: void, result: SkinCandidate | string) => void
) {
  const slug = skinSlug(link);
  if (!slug) {
    done('Paste a skin link from dune.zone/assets/skin.');
    return;
  }
  if (!validSlug(boardSlug) || !isFileDigest(fingerprint)) {
    done('This board does not support custom skins.');
    return;
  }
  get<SkinLookup>(`custom-skins/${boardSlug}/${slug}`, (image, code) => {
    if (!image) {
      done(code === 404 ? 'Skin not found. Check the link.' : 'Could not load the skin. Try again.');
      return;
    }
    if (image.skinFingerprint !== fingerprint) {
      done('This skin does not match the current board.');
      return;
    }
    const url = pieces.skin(image.skin, image.files);
    WebRequest.head(url, (request) => {
      if (request.is_error || request.response_code !== 200) {
        done('Could not load the skin image. Try again.');
        return;
      }
      done({ skin: image.skin, skinFingerprint: fingerprint, files: image.files, slug, url });
    });
  });
}

export function validSavedLink(value: unknown): value is SavedSkinLink {
  return validImage(value) && 'slug' in value && validSkinSlug(value.slug);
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
  const source = state.rules?.board ?? state.supplement?.board;
  const skins = source
    ? (source.skins ?? []).slice()
    : (state.skins ?? []).filter((entry) => entry.id !== state.customSkin?.skin.id);
  const index = skins.findIndex((entry) => entry.id === skin.id);
  skins[index < 0 ? skins.length : index] = skin;
  state.skins = skins;
  state.skin = skin;
  state.customSkin = { skin, skinFingerprint, slug };
  if ('url' in link) {
    preview?.ready.set(skin, link.url);
  }
  return true;
}

// Standalone skins may never have a public unversioned image. Keep the one pinned file with the draft.
export function savedSkinLink(link: SavedSkinLink | undefined, id: string | undefined, files: Record<string, string>) {
  if (!link || link.skin.id !== id) {
    return undefined;
  }
  const key = imageKey(link);
  return { customSkin: link, files: { [key]: files[key] } };
}
