import { BATTLE_DIALING } from '../../../src/shared/rulesets/battleDialingModes';
import { isFileDigest } from '../../../src/shared/tableFilePath';
import { validSkinLookup } from './skinLink';

type Row = Record<string, unknown>;

function row(value: unknown): value is Row {
  return typeof value === 'object' && value !== null;
}

function text(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function optionalText(value: unknown) {
  return value == null || typeof value === 'string';
}

function optionalFlag(value: unknown) {
  return value == null || typeof value === 'boolean';
}

function named(value: unknown): value is Row {
  return row(value) && text(value.id) && text(value.slug) && text(value.name);
}

/*
 * TTS decodes [] and {} as the same empty table.
 * In JavaScript, give downstream array methods a real list when the field may be empty.
 */
function readList(parent: Row, key: string, valid: (this: void, item: unknown) => boolean, minimum = 0) {
  const value = parent[key];
  if (Array.isArray(value)) {
    return value.length >= minimum && value.every((item) => valid(item));
  }
  if (minimum === 0 && row(value) && Object.keys(value).length === 0) {
    parent[key] = [];
    return true;
  }
  return false;
}

function rule(value: unknown) {
  return named(value) && optionalText(value.cover) && optionalFlag(value.ready);
}

function factionArt(value: Row) {
  return (
    optionalText(value.token) &&
    optionalText(value.emblemObj) &&
    optionalText(value.color) &&
    (value.sheet === false || optionalText(value.sheet))
  );
}

function faction(value: unknown) {
  if (!named(value)) {
    return false;
  }
  return (
    optionalFlag(value.linked) &&
    optionalFlag(value.published) &&
    optionalText(value.familyId) &&
    optionalText(value.variantName) &&
    factionArt(value)
  );
}

function asset(value: unknown) {
  return row(value) && text(value.type) && text(value.slug) && optionalText(value.name);
}

function skin(value: unknown) {
  return (
    row(value) &&
    text(value.id) &&
    optionalText(value.name) &&
    (value.shading == null ? text(value.front) : text(value.shading) && value.front == null)
  );
}

function board(value: unknown) {
  return (
    value == null ||
    (row(value) &&
      optionalText(value.skinFingerprint) &&
      named(value.asset) &&
      (value.skins == null || readList(value, 'skins', skin)))
  );
}

/* Lua array keys are numbers even though TypeScript types a for-in key as a string. */
function artworkEntry(path: unknown, url: unknown) {
  return typeof path === 'string' && path.startsWith('/') && text(url);
}

function manifest(files: unknown) {
  if (!row(files)) {
    return false;
  }
  for (const path in files) {
    if (!artworkEntry(path, files[path])) {
      return false;
    }
  }
  return true;
}

export function validArtwork(value: Row) {
  return (
    optionalFlag(value.draftReady) &&
    (value.fileSnapshot == null || isFileDigest(value.fileSnapshot)) &&
    (value.files == null || manifest(value.files))
  );
}

function slot(value: unknown) {
  return row(value) && text(value.slot) && asset(value.asset);
}

function phase(value: unknown) {
  return row(value) && text(value.id) && text(value.label) && optionalText(value.symbol);
}

function rulesOptions(value: Row) {
  const modes: readonly unknown[] = BATTLE_DIALING;
  return (
    (value.defaultStorm == null || asset(value.defaultStorm)) &&
    (value.battleDialing == null || modes.includes(value.battleDialing))
  );
}

function validRules(value: Row, supplement: boolean) {
  const factions = supplement
    ? value.factions == null || readList(value, 'factions', faction)
    : readList(value, 'factions', faction, 1);
  return factions && rule(value.ruleset) && readList(value, 'slots', slot) && board(value.board) && rulesOptions(value);
}

/* Validate before the first page installs files, starts the draft or changes the welcome table.
 * Subsequent pages contain artwork only.
 */
export function validSetupResponse(path: string, value: Row, supplement = false) {
  if (path.startsWith('custom-skins/')) {
    return validSkinLookup(value);
  }
  if (path === 'catalogue') {
    return readList(value, 'rulesets', rule, 1) && readList(value, 'phases', phase);
  }
  return !path.startsWith('rulesets/') || validRules(value, supplement);
}
