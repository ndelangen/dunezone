import { deckMembers } from './hands';
import { home } from './motion';
import { vector } from './vector';
import { createPlacement } from './weatherPlacement';
import type { Blow, PlacementServices, WeatherMap } from './weatherPlacement';
import { loose } from './weatherSpot';
import type { Point } from './weatherSpot';

const spice = 'dz:supply:spice';
const storm = 'dz:supply:storm';
type Supply = {
  asset: { type: string; data?: { sectors?: number; spiceBlow?: Blow } };
  front?: string;
  members?: Supply[];
};
type Services = PlacementServices & {
  pieces: {
    printUrl: (this: void, href: string | undefined) => string;
    cardFaces: (
      this: void,
      card: GObjectData,
      sheet?: NonNullable<GObjectData['CustomDeck']>[string]
    ) => LuaMultiReturn<[string?, string?]>;
  };
};
type Discard = 'used' | 'first' | 'second';
type Well = Discard | 'spice' | 'storm';
type Slot = Well | 'peekA' | 'peekB';
type Slots = Partial<Record<Slot, GObject>> & { conflicts?: Partial<Record<Slot, boolean>> };
type Position = (this: void, key: Well) => VectorTuple;
type Refresh = (this: void) => void;
export type Advance<T> = (this: void, play: T, sectors: number) => boolean;
type Reveal = {
  step: number;
  storm?: boolean;
  move?: number;
  returning?: boolean;
  second?: boolean;
  recycle?: boolean;
  blow?: Blow;
  note?: string;
  guid?: string;
  size?: number;
};
export type WeatherPlay = WeatherMap & {
  phaseStep?: number;
  phases?: { id: string }[];
  weather?: Reveal;
  weatherPending?: Partial<Record<Discard, Reveal>>;
};

function discardKey(s: Reveal): Discard {
  if (s.storm) {
    return 'used';
  }
  return s.second ? 'second' : 'first';
}

/* Only the three discard trays can hold unfinished reveals. Resume each on its original turn and phase. */
function state(play: WeatherPlay, drawing?: Reveal) {
  const step = play.phaseStep ?? 0;
  const old = play.weather;
  if (old?.step === step) {
    return { s: old, resumed: false };
  }
  const pending = play.weatherPending ?? {};
  if (old && (old.move || old.returning || old.blow || drawing === old)) {
    pending[discardKey(old)] = old;
  }
  let resume: Reveal | undefined;
  for (const key of Object.keys(pending) as Discard[]) {
    const entry = pending[key];
    if (entry?.step === step) {
      resume = entry;
      delete pending[key];
      break;
    }
  }
  play.weatherPending = Object.keys(pending).length > 0 ? pending : undefined;
  const phases = play.phases ?? [];
  const s: Reveal = resume ?? {
    step,
    storm: phases[((step % phases.length) + phases.length) % phases.length].id === 'storm',
  };
  play.weather = s;
  return { s, resumed: resume !== undefined };
}

function roleOf(note: string) {
  const end = note.indexOf('|');
  return end < 0 ? note : note.slice(0, end);
}

function matches(pile: GObject, role: string, faceDown: boolean) {
  if (!loose(pile) || pile.is_face_down !== faceDown) {
    return false;
  }
  if (pile.type === 'Card') {
    return roleOf(pile.getGMNotes()) === role;
  }
  const cards: readonly (ObjectData & { GMNotes?: string })[] = deckMembers(pile);
  return (
    !!cards &&
    cards.length >= 2 &&
    cards.length === pile.getQuantity() &&
    cards.every((card) => roleOf(card.gm_notes ?? card.GMNotes ?? '') === role)
  );
}

function quantity(pile?: GObject) {
  return pile ? Math.max(1, pile.getQuantity()) : 0;
}

function unchanged(s: Reveal, discard?: GObject) {
  if (!discard || quantity(discard) !== s.size) {
    return false;
  }
  if (s.note === undefined) {
    return true;
  }
  function same(note: string, guid: string) {
    return note === s.note && (s.guid === undefined || s.guid === guid);
  }
  if (discard.type === 'Card') {
    return same(discard.getGMNotes(), discard.getGUID());
  }
  const cards = deckMembers(discard);
  const last = cards.at(-1)!;
  return same(cards[0].gm_notes, cards[0].guid) || same(last.gm_notes, last.guid);
}

/* Players fill the eyes by hand. Only the chosen eye changes the next draw, but either blocks recycling. */
function spiceSource(s: Reveal, slots: Slots) {
  const side = s.second ? 'B' : 'A';
  const eye = s.second ? 'peekB' : 'peekA';
  const card = slots[eye];
  const conflicts = slots.conflicts ?? {};
  const reserved = slots.peekA || slots.peekB || conflicts.peekA || conflicts.peekB;
  if (s.recycle && reserved) {
    s.recycle = undefined;
    printToAll('Recycling cancelled. Check the cards set aside for prescience.');
    return undefined;
  }
  if (conflicts[eye] || (card && (card.type !== 'Card' || card.resting === false || !matches(card, spice, true)))) {
    printToAll(`Leave one face-down spice card in the eye above pile ${side} or clear the slot.`);
    return undefined;
  }
  if (card) {
    return eye;
  }
  if (!slots.spice && reserved) {
    printToAll('Reveal or move the card set aside for the other pile before recycling.');
    return undefined;
  }
  return 'spice';
}

function drawKey(s: Reveal, slots: Slots): Slot | undefined {
  if (s.storm) {
    return 'storm';
  }
  return s.blow ? 'spice' : spiceSource(s, slots);
}

function checkPiles(s: Reveal, slots: Slots) {
  const key = drawKey(s, slots);
  if (!key) {
    return undefined;
  }
  const role = s.storm ? storm : spice;
  const targetKey = discardKey(s);
  const conflicts = slots.conflicts ?? {};
  const source = slots[key];
  const discard = slots[targetKey];
  if (conflicts[key] || conflicts[targetKey] || (!s.storm && !source && (conflicts.first || conflicts.second))) {
    printToAll('Stack the cards in each slot before flipping again.');
    return undefined;
  }
  if (discard && !matches(discard, role, false)) {
    printToAll('Leave only face-up cards of this deck in the discard slot.');
    return undefined;
  }
  return { source, discard, targetKey, role };
}

function cardEffect(note: string) {
  const separator = note.indexOf('|');
  const raw = separator < 0 ? '' : note.slice(separator + 1);
  try {
    return JSON.decode<{ effect?: number | Blow }>(raw === '' ? '{}' : raw)?.effect;
  } catch {
    return undefined;
  }
}

function isBlow(effect: ReturnType<typeof cardEffect>): effect is Blow {
  return (
    typeof effect === 'object' &&
    effect !== null &&
    typeof effect.amount === 'number' &&
    effect.amount >= 1 &&
    effect.amount <= 30 &&
    typeof effect.territories === 'object' &&
    effect.territories !== null
  );
}

function markerName(kind: string) {
  if (kind === 'discovery') {
    return 'discovery';
  }
  return kind === 'mine' ? 'spice mine' : 'token';
}

export function createWeather(services: Services) {
  const { pieces, terrain } = services;
  const { placement, place } = createPlacement(services);
  let busy = false;
  let drawing: Reveal | undefined;

  /* Match the shuffled cards by their published fronts. GM notes travel with a card between piles. */
  function annotate(piece: GObjectData, supply: Supply, slot: string) {
    if (
      (slot !== 'storm' && slot !== 'spice' && slot !== 'spiceExtras') ||
      (piece.Name !== 'Deck' && piece.Name !== 'CardCustom')
    ) {
      return;
    }
    const role = slot === 'storm' ? storm : spice;
    const hints: Record<string, string> = {};
    const cards = supply.asset.type.startsWith('card-') ? [supply] : (supply.members ?? []);
    for (const member of cards) {
      const data = member.asset.data;
      const effect = role === storm ? (data?.sectors ?? data?.spiceBlow) : data?.spiceBlow;
      if (effect || effect === 0) {
        hints[pieces.printUrl(member.front)] = '|' + JSON.encode({ effect });
      }
    }
    for (const card of piece.ContainedObjects ?? [piece]) {
      const sheet = Object.values(card.CustomDeck ?? {})[0];
      const [front] = pieces.cardFaces(card, sheet);
      card.GMNotes = role + (front === undefined ? '' : (hints[front] ?? ''));
    }
  }

  function turn(play: WeatherPlay) {
    if (busy) {
      return;
    }
    const { s } = state(play, drawing);
    if (s.storm) {
      if (s.move) {
        s.returning = !s.returning;
      }
    } else if (s.recycle) {
      s.recycle = undefined;
    } else {
      if (s.blow) {
        terrain.clearGuides(play);
      }
      s.blow = undefined;
      s.second = !s.second;
    }
  }

  function placementTitle(play: WeatherPlay, blow: Blow, resumed: boolean): LuaMultiReturn<[string, string, string?]> {
    const plan = placement(play, blow, undefined, resumed);
    if (typeof plan === 'string') {
      return $multi('Check placement', plan + '\nTurn to skip');
    }
    const name = (plan.spice ?? plan.markers[0].at).name;
    let hint = name.length <= 19 ? 'Flip for ' + name : 'Flip to place';
    const items: string[] = [];
    const places: string[] = [];
    if (plan.spice) {
      items.push(blow.amount + ' spice');
      places.push(items[0] + ' in ' + name);
    }
    for (const { marker, at } of plan.markers) {
      const item = markerName(marker.kind);
      items.push(item);
      places.push((marker.kind === 'discovery' ? 'a face-down discovery' : 'a ' + item) + ' in ' + at.name);
    }
    const heading = items.length > 2 ? 'Place pieces' : 'Place ' + items.join(' + ');
    let description = 'Flip to place ' + places.join(' and ') + '.';
    if (plan.spice && blow.territories.length > 1) {
      description += '\nDrop on a named territory to choose where the spice goes.';
      hint += '\nDrop to choose';
    } else {
      hint += '\nTurn to skip';
    }
    return $multi(heading, hint, description + '\nTurn to skip placement.');
  }

  function title(play: WeatherPlay): LuaMultiReturn<[string, string, string?]> {
    const { s, resumed } = state(play, drawing);
    if (s.recycle) {
      return $multi('Recycle discards', 'Flip to shuffle both piles\nTurn to cancel');
    }
    if (s.storm) {
      if (s.returning) {
        return $multi('Return storm card', 'Flip to shuffle it back in');
      }
      if (s.move) {
        const unit = s.move === 1 ? ' sector' : ' sectors';
        return $multi('Move ' + s.move + unit, 'Flip to move the storm\nTurn to skip movement');
      }
      return $multi('Storm deck', 'Flip to reveal a card');
    }
    if (!s.blow) {
      return $multi('Spice blow   /   ' + (s.second ? 'B' : 'A'), 'Flip to reveal a card\nTurn to change piles');
    }
    return placementTitle(play, s.blow, resumed);
  }

  function release() {
    Wait.frames(() => {
      busy = false;
    }, 32);
  }

  function shuffle(stacks: GObject[], destination: VectorTuple) {
    for (const stack of stacks) {
      stack.setRotation(vector(0, 180, 180));
    }
    const merged = stacks.length === 1 ? stacks : group(stacks);
    if (merged?.length !== 1) {
      printToAll('Stack the cards by hand and shuffle the deck.');
      return;
    }
    const deck = merged[0];
    busy = true;
    release();
    Wait.frames(() => {
      if (!deck.isDestroyed()) {
        deck.setRotation(vector(0, 180, 180));
        home(deck, destination);
        if (deck.type === 'Deck') {
          deck.shuffle();
        }
      }
    }, 3);
  }

  function revealed(play: WeatherPlay, s: Reveal, note: string, active: boolean) {
    s.note = note;
    const effect = cardEffect(note);
    if (s.storm) {
      if (typeof effect === 'number' && effect >= 1 && effect <= 6) {
        s.move = effect;
      } else {
        s.returning = true;
      }
    } else if (isBlow(effect)) {
      if (!active) {
        s.blow = effect;
        return;
      }
      terrain.clearGuides(play);
      const plan = placement(play, effect, undefined, true);
      if (typeof plan === 'string') {
        terrain.clearGuides(play);
        printToAll(plan + ' Resolve this card by hand.');
      } else {
        s.blow = effect;
      }
    }
  }

  function draw(play: WeatherPlay, s: Reveal, source: GObject, destination: VectorTuple, refresh?: Refresh) {
    busy = true;
    drawing = s;
    function landed(object: GObject) {
      if (drawing !== s) {
        return;
      }
      drawing = undefined;
      const active = play.weather === s && (play.phaseStep ?? 0) === s.step;
      const guid = object.getGUID();
      s.guid = guid !== '' ? guid : undefined;
      /* A player can put the same card back on the draw pile by hand. */
      const pending = play.weatherPending ?? {};
      for (const key of Object.keys(pending) as Discard[]) {
        const previous = pending[key];
        if (previous && previous !== s && (key === discardKey(s) || (s.guid && previous.guid === s.guid))) {
          delete pending[key];
        }
      }
      revealed(play, s, object.getGMNotes(), active);
      if (active) {
        refresh?.();
      }
    }
    if (source.type === 'Deck') {
      source.takeObject({ position: destination, rotation: vector(0, 180, 0), callback_function: landed });
    } else {
      home(source, destination, vector(0, 180, 0));
      landed(source);
    }
    release();
  }

  function recycle(play: WeatherPlay, s: Reveal, slots: Slots, position: Position) {
    if (s.storm || !(slots.first || slots.second)) {
      printToAll('The draw slot is empty.');
      return;
    }
    if (!s.recycle) {
      s.recycle = true;
      return;
    }
    const stacks: GObject[] = [];
    for (const key of ['first', 'second'] as const) {
      const stack = slots[key];
      if (stack) {
        if (!matches(stack, spice, false)) {
          printToAll('Check both spice discard piles.');
          return;
        }
        stacks.push(stack);
      }
    }
    shuffle(stacks, position('spice'));
    if (play.weatherPending) {
      play.weatherPending.first = undefined;
      play.weatherPending.second = undefined;
    }
    s.recycle = undefined;
    s.second = false;
  }

  function returnStormCard(
    play: WeatherPlay,
    s: Reveal,
    discard: GObject,
    source: GObject | undefined,
    position: Position
  ) {
    if (!s.returning) {
      s.size = quantity(discard);
      s.returning = true;
      s.note = undefined;
      s.guid = undefined;
      return;
    }
    shuffle(source ? [discard, source] : [discard], position('storm'));
    if (play.weatherPending) {
      play.weatherPending.used = undefined;
    }
    s.move = undefined;
    s.returning = undefined;
  }

  /* Returning a storm card still needs the draw pile. Other reveals finish here. */
  function resolveReveal<T extends WeatherPlay>(
    play: T,
    s: Reveal,
    discard: GObject | undefined,
    advanceStorm: Advance<T> | undefined,
    drop?: Point
  ) {
    if (!(s.move || s.returning || s.blow)) {
      return false;
    }
    if (!unchanged(s, discard)) {
      terrain.clearGuides(play);
      s.move = undefined;
      s.returning = undefined;
      s.blow = undefined;
      printToAll('The discard changed. Resolve this card by hand.');
      return true;
    }
    if (s.blow) {
      if (place(play, s.blow, drop)) {
        s.blow = undefined;
        s.second = !s.second;
      }
      return true;
    }
    if (!s.returning && s.move) {
      if (advanceStorm?.(play, s.move)) {
        s.move = undefined;
        s.returning = true;
      } else {
        printToAll('Set down the storm marker before moving it.');
      }
      return true;
    }
    return false;
  }

  /* Changing phase alone never spends spice or moves the storm. Each effect takes its own flip. */
  function flip<T extends WeatherPlay>(
    play: T,
    refresh: Refresh | undefined,
    advanceStorm: Advance<T> | undefined,
    slots: Slots,
    position: Position,
    drop?: Point
  ) {
    if (busy) {
      return;
    }
    const { s } = state(play, drawing);
    const piles = checkPiles(s, slots);
    if (!piles) {
      return;
    }
    const { source, discard, targetKey, role } = piles;
    if (resolveReveal(play, s, discard, advanceStorm, drop)) {
      return;
    }
    if (source && !matches(source, role, true)) {
      printToAll('Place the matching draw deck face down in its slot.');
      return;
    }
    if (s.recycle && source) {
      s.recycle = undefined;
      printToAll('The draw deck is back. Flip again to reveal a card.');
    } else if (s.storm && discard) {
      returnStormCard(play, s, discard, source, position);
    } else if (!source) {
      recycle(play, s, slots, position);
    } else {
      s.recycle = undefined;
      s.size = quantity(discard) + 1;
      const p = position(targetKey);
      p[1] += s.size * 0.015;
      draw(play, s, source, p, refresh);
    }
  }

  return { annotate, title, turn, flip };
}
