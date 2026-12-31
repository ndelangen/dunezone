import type { CAPTURE_TYPES } from '../../../src/shared/play/captureTypes';
import { size } from './caseCover';
import type { Inspection } from './caseTransfers';
import { hasHolder } from './hands';
import { fate, halfCard, skills as skill, traitors as traitor } from './openingState';
import type { Opening } from './openingState';
import type { createSharedCase } from './sharedCase';
import { dealSpot } from './supplyLayout';
import type { Shared } from './supplyLayout';
import { vector } from './vector';

type Supply = {
  asset: { id?: string; slug: string; type: string };
  membersTruncated?: boolean;
  members?: { asset: { type: string } }[];
};
type Sheets = NonNullable<GObjectData['CustomDeck']>;
export type Pieces = {
  cardFaces: (this: void, card: GObjectData, sheet?: Sheets[string]) => LuaMultiReturn<[string?, string?]>;
  jpgPath: (this: void, url?: string) => LuaMultiReturn<[string, string]>;
};

const skillType = 'card-leaderability' satisfies (typeof CAPTURE_TYPES)[number];
const titles = { [traitor]: 'Traitors', [skill]: 'Leader Skills', [fate]: 'Fate' };

/* Custom decks can have any title. Identify skills by their published types and pack each catalogue ID once. */
function collect(shared: Shared, piece: GObjectData, supply: Supply, slot: string) {
  if (slot !== 'custom' || supply.asset.type !== 'deck' || supply.membersTruncated || !supply.members?.[0]) {
    return false;
  }
  if (supply.members.some((member) => member.asset.type !== skillType)) {
    return false;
  }
  const id = supply.asset.id ?? supply.asset.slug;
  shared.skills ??= {};
  if (!shared.skills[id]) {
    shared.skills[id] = true;
    piece.GMNotes = skill;
    for (const card of piece.ContainedObjects ?? []) {
      card.GMNotes = skill;
    }
    shared.push(piece);
  }
  return true;
}

export function sheetById(card: GObjectData, id: number, parent?: Sheets) {
  const key = Math.floor(id / 100);
  return card.CustomDeck?.[String(key)] ?? card.CustomDeck?.[key] ?? parent?.[String(key)] ?? parent?.[key];
}

/* A split card can keep every sheet from the old deck. Only infer its face without an ID if there is one sheet. */
function sheetFor(card: GObjectData, parent?: Sheets) {
  const raw: unknown = card.CardID;
  const id = typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : raw;
  if (typeof id === 'number' && Number.isFinite(id)) {
    return sheetById(card, id, parent);
  }
  let choices = Object.values(card.CustomDeck ?? {});
  if (choices.length === 0 && parent) {
    choices = Object.values(parent);
  }
  return choices.length === 1 ? choices[0] : undefined;
}

function skillPath(path: string) {
  const parts = path.split('/');
  const n = parts.length;
  if (n < 4 || parts[n - 3] !== 'leader-skill-cards' || parts[n - 1] !== 'card.jpg') {
    return false;
  }
  const id = parts[n - 2];
  for (const character of id) {
    if (!'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_.-'.includes(character)) {
      return false;
    }
  }
  return id !== '';
}

export function createExtras(bag: Pick<ReturnType<typeof createSharedCase>, 'find' | 'withdraw'>, pieces: Pieces) {
  let pending: Opening | undefined;

  function skillCard(card: GObjectData, parent?: Sheets) {
    if (card.Name !== 'CardCustom' && card.Name !== 'Card') {
      return false;
    }
    const tag = card.GMNotes ?? '';
    if (tag === skill) {
      return true;
    }
    if (tag !== '' && tag !== 'dz:supply:custom') {
      return false;
    }
    const [front] = pieces.cardFaces(card, sheetFor(card, parent));
    const [path] = pieces.jpgPath(front);
    return skillPath(path);
  }

  function isSkill(data?: GObjectData, inCase?: boolean) {
    if (!data) {
      return false;
    }
    if (data.Name !== 'Deck' && data.Name !== 'DeckCustom') {
      return skillCard(data);
    }
    /* A mixed stack can inherit the old deck's notes. Check every real card. */
    const cards = data.ContainedObjects;
    if (!cards?.[0]) {
      return false;
    }
    const count = inCase ? size(data) : cards.length;
    for (let i = 0; i < count; i++) {
      if (!skillCard(cards[i], data.CustomDeck)) {
        return false;
      }
    }
    return true;
  }

  function setupRole(card: GObjectData, parent?: Sheets): keyof typeof titles | undefined {
    const tag = card.GMNotes;
    if (tag === traitor || tag === fate) {
      return tag;
    }
    return skillCard(card, parent) ? skill : undefined;
  }

  /* Only setup combines piles. Players can store any other decks together. */
  function deposit(data: GObjectData): Inspection {
    let role: keyof typeof titles | undefined;
    let n = 0;
    const cards = data.ContainedObjects ?? [data];
    for (const card of cards) {
      const kind = setupRole(card, data.CustomDeck);
      if (kind) {
        if (role && kind !== role) {
          return $multi(false);
        }
        role = kind;
        n++;
      }
    }
    if (!role) {
      return $multi(true);
    }
    if (n !== cards.length) {
      return $multi(false);
    }
    return $multi(true, role, titles[role]);
  }

  function matches(data: GObjectData, role: string) {
    return role === skill ? isSkill(data, true) : data.GMNotes === role;
  }

  function stackPiles(piles: GObject[], role: typeof fate | typeof skill, x: number, z: number) {
    if (!piles.every((piece) => matches(piece.getData(), role))) {
      return;
    }
    const grouped = piles.length === 1 ? piles : group(piles);
    if (grouped?.length !== 1) {
      printToAll('Stack the cards face down and shuffle them.');
      return;
    }
    const deck = grouped[0];
    deck.setRotation(vector(0, 180, 180));
    deck.setPosition(vector(x, 0.57 + halfCard * Math.max(1, deck.getQuantity()), z));
    if (piles.length > 1) {
      deck.setGMNotes(role);
      deck.setName(titles[role]);
      deck.shuffle();
    }
  }

  function reveal(play: { opening: Opening }, isFate?: boolean) {
    const s = play.opening;
    const shown = isFate ? 'fateShown' : 'skillsShown';
    const role = isFate ? fate : skill;
    if (pending === s || (s[shown] && !s.skillsJoining)) {
      return;
    }
    const container = bag.find();
    if (!container || hasHolder(container.held_by_color)) {
      return;
    }
    s[shown] = true;
    const x = isFate && s.treachery === 0 ? 0 : 1.38;
    const z = dealSpot(s, x)[2];
    function arrange(piles?: GObject[]) {
      if (pending !== s) {
        return;
      }
      pending = undefined;
      s.skillsJoining = undefined;
      const phase = isFate ? 'treachery' : 'traitors';
      if (!piles || piles.length === 0 || (s.steps && s.steps[s.index - 1]?.kind !== phase)) {
        return;
      }
      stackPiles(piles, role, x, z);
    }
    const resume = s.skillsJoining;
    pending = s;
    s.skillsJoining = true;
    const marker = isFate ? 'dz:joining-fate' : 'dz:joining-skills';
    if (
      bag.withdraw(container, (data) => matches(data, role), vector(x, 0.57, z), arrange, marker, resume) &&
      !isFate
    ) {
      s.skillBeside = true;
    }
  }

  return { collect, isSkill, titles, deposit, matches, reveal };
}
