import { BATTLE_DIALING } from '../../../src/shared/rulesets/battleDialingModes';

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
  return value === undefined || typeof value === 'boolean';
}

function named(value: unknown): value is Row {
  return row(value) && text(value.id) && text(value.slug) && text(value.name);
}

function list(value: unknown, valid: (this: void, item: unknown) => boolean) {
  return Array.isArray(value) && value.every((item) => valid(item));
}

function rule(value: unknown) {
  return named(value) && optionalText(value.cover) && optionalFlag(value.ready);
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
    optionalText(value.token) &&
    optionalText(value.emblemObj) &&
    optionalText(value.color) &&
    (value.sheet === false || optionalText(value.sheet))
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
    (value.shading == null ? text(value.front) : text(value.shading) && value.front === undefined)
  );
}

function board(value: unknown) {
  return (
    value == null ||
    (row(value) &&
      optionalText(value.skinFingerprint) &&
      named(value.asset) &&
      (value.skins == null || list(value.skins, skin)))
  );
}

export function validArtwork(value: Row) {
  const files = value.files;
  return (
    optionalFlag(value.draftReady) &&
    (files === undefined || (row(files) && Object.values(files).every((file) => text(file))))
  );
}

function validRules(value: Row, supplement: boolean) {
  const modes: readonly unknown[] = BATTLE_DIALING;
  return (
    rule(value.ruleset) &&
    ((supplement && value.factions === undefined) || list(value.factions, faction)) &&
    list(value.slots, (slot) => row(slot) && text(slot.slot) && asset(slot.asset)) &&
    board(value.board) &&
    (value.defaultStorm == null || asset(value.defaultStorm)) &&
    (value.battleDialing == null || modes.includes(value.battleDialing))
  );
}

/* Validate before the first page installs files, starts the draft or changes the welcome table.
 * Subsequent pages contain artwork only.
 */
export function validSetupResponse(path: string, value: Row, supplement = false) {
  if (path === 'catalogue') {
    return (
      list(value.rulesets, rule) &&
      list(value.phases, (phase) => row(phase) && text(phase.id) && text(phase.label) && optionalText(phase.symbol))
    );
  }
  return !path.startsWith('rulesets/') || validRules(value, supplement);
}
