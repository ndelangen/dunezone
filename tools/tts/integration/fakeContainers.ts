import type { Data, FakeObject } from './fakeTable';

type Spawn = (options: { data: Data; callback_function?: (o: FakeObject) => void }) => FakeObject;
function copy<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function pose(piece: FakeObject) {
  return { ...piece.data.Transform };
}

function isCardOrDeck(piece: FakeObject) {
  return piece.type === 'Card' || piece.type === 'Deck';
}

export function addCards(deck: Data, piece: FakeObject, first?: boolean) {
  if (!isCardOrDeck(piece) || piece.isDestroyed()) {
    throw new Error('Only a live card or deck can join a deck.');
  }
  const data = piece.data;
  deck.CustomDeck ??= {};
  if (!deck.DeckIDs) {
    deck.DeckIDs = deck.ContainedObjects.map((card: Data) => card.CardID ?? 0);
  }
  Object.assign(deck.CustomDeck, data.CustomDeck ?? {});
  const cards: Data[] = data.ContainedObjects ?? [data];
  cards.forEach((card, i) => {
    const at = first ? i : deck.ContainedObjects.length;
    deck.ContainedObjects.splice(at, 0, card);
    deck.DeckIDs.splice(at, 0, card.CardID ?? 0);
  });
  piece.destruct();
}

export function newDeck(base: FakeObject): Data {
  return { Name: 'Deck', Transform: pose(base), ContainedObjects: [], DeckIDs: [], CustomDeck: {} };
}

function splitTile(d: Data) {
  if (!(d.Number > 1)) {
    throw new Error('A tile stack holds at least two tiles.');
  }
  const data: Data = { ...d, Tags: d.Tags ? [...d.Tags] : undefined };
  data.Name = 'Custom_Tile';
  data.Number = undefined;
  data.Transform = { ...d.Transform };
  d.Number -= 1;
  if (d.Number === 1) {
    d.Name = 'Custom_Tile';
    d.Number = undefined;
  }
  return data;
}

function template(bag: Data, params: Data) {
  if (params.index !== undefined || params.guid !== undefined) {
    throw new Error('An infinite bag only hands out its template.');
  }
  const member = bag.ContainedObjects[0];
  if (!member) {
    throw new Error(`Missing piece in ${bag.Nickname}`);
  }
  return copy(member) as Data;
}

function memberIndex(members: Data[], params: Data) {
  return members.findIndex((member, index) => {
    if (params.index !== undefined && params.index !== index) {
      return false;
    }
    return params.guid === undefined || member.GUID === params.guid;
  });
}

function removeDeckCard(deck: FakeObject, members: Data[], index: number, respawn: Spawn) {
  deck.data.DeckIDs?.splice(index, 1);
  if (members.length === 1) {
    const last = members.pop()!;
    last.Transform = pose(deck);
    deck.remainder = respawn({ data: last });
    deck.destruct();
  }
}

function takeMember(o: FakeObject, params: Data, respawn: Spawn) {
  if (o.type === 'Infinite') {
    return template(o.data, params);
  }
  const members: Data[] = o.data.ContainedObjects;
  const i = memberIndex(members, params);
  if (i < 0) {
    throw new Error(`Missing piece in ${o.data.Nickname}`);
  }
  const data = members.splice(i, 1)[0]!;
  if (o.type === 'Deck') {
    removeDeckCard(o, members, i, respawn);
  }
  return data;
}

function stackCards(o: FakeObject, piece: FakeObject, respawn: Spawn) {
  const d: Data = o.data;
  /* In a face-down deck the card slipped underneath has the last index. */
  const above = (piece.getPosition().y ?? 0) > (o.getPosition().y ?? 0);
  const first = above === o.is_face_down;
  if (o.type === 'Card') {
    const data = newDeck(o);
    addCards(data, o);
    addCards(data, piece, first);
    return respawn({ data });
  }
  addCards(d, piece, first);
  return o;
}

function stackTiles(o: FakeObject, piece: FakeObject, remove: (id: string) => void) {
  const d: Data = o.data;
  if (d.GMNotes !== piece.getGMNotes() || piece.isDestroyed()) {
    throw new Error('Only a matching live tile can join a stack.');
  }
  const tags: string[] = o.getTags();
  if (tags.length !== piece.getTags().length || !tags.every((tag) => piece.hasTag(tag))) {
    return undefined;
  }
  d.Number = Math.max(1, o.getQuantity()) + Math.max(1, piece.getQuantity());
  o.type = 'Tile';
  d.Name = 'Custom_Tile_Stack';
  remove(piece.getGUID());
  return o;
}

export function containerActions(o: FakeObject, nextGUID: () => string, respawn: Spawn, remove: (id: string) => void) {
  const d: Data = o.data;
  const infinite = o.type === 'Infinite';
  return {
    getQuantity: () => {
      if (infinite) {
        return 99;
      }
      if (d.Name === 'Custom_Tile_Stack') {
        return d.Number as number;
      }
      return d.ContainedObjects ? (d.ContainedObjects.length as number) : -1;
    },
    getObjects: () => {
      if (o.type === 'Hand' || o.type === 'HandTrigger') {
        return o.cards ?? [];
      }
      if (infinite) {
        return undefined;
      }
      return (d.ContainedObjects as Data[]).map((member, index) => {
        member.GUID ??= nextGUID();
        return { guid: member.GUID, index, gm_notes: member.GMNotes };
      });
    },

    takeObject: (params: Data = {}) => {
      const data = d.Name === 'Custom_Tile_Stack' ? splitTile(d) : takeMember(o, params, respawn);
      const piece = respawn({ data, callback_function: params.callback_function });
      if (params.position) {
        piece.setPosition(params.position);
      }
      if (params.rotation) {
        piece.setRotation(params.rotation);
      }
      return piece;
    },
    putObject: (piece: FakeObject) => {
      if (isCardOrDeck(o)) {
        return stackCards(o, piece, respawn);
      }
      if (d.Name === 'Custom_Tile' || d.Name === 'Custom_Tile_Stack') {
        return stackTiles(o, piece, remove);
      }
      if (infinite) {
        if (piece.isDestroyed()) {
          throw new Error('A destroyed piece cannot enter a bag.');
        }
        o.deposits! += 1;
        piece.destruct();
        return o;
      }
      piece.data.GUID = piece.getGUID();
      d.ContainedObjects.push(piece.data);
      remove(piece.getGUID());
      return o;
    },
  } satisfies Partial<Record<keyof GObject, unknown>>;
}
