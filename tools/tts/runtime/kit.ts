import type { TroopFace } from './forceDial';
import type { PlanServices } from './layoutPlan';
import type { createLeaders } from './leaders';
import type { Planets, PlacedStack } from './planets';
import type { Unplaced } from './stationModel';

type Id = string | number;
type Troop = {
  troopId: Id;
  name: string;
  count: number;
  hasBack?: boolean;
  faces?: TroopFace[];
  planet?: string;
  vector?: string;
  star?: string;
  hue?: string;
};
type Portrait = { memberId: Id; front?: string };
export type Definition = {
  token?: string;
  tokenBack?: string;
  alliance?: string;
  leaders?: Portrait[];
  traitors?: Portrait[];
  cardbacks: { traitor?: string; alliance?: string };
  troops?: { troopId: Id; front?: string; back?: string }[];
  data: {
    name?: string;
    themeColor?: string;
    troops: Troop[];
    leaders: { memberId: Id; name: string; strength?: string | number }[];
    rules: { spiceCount: number; startText?: string };
    planets?: { name: string; image?: string; description?: string }[];
  };
};
export type Printed = ReturnType<PlanServices['kit']>[2];
type Print = Printed[number];
type Placed = Print & PlacedStack;
type Contents = { object: Unplaced; x: number; z: number }[];
type Place = (this: void, piece: Unplaced, x: number, z: number) => void;
type Warn = (this: void, warning: string) => void;
type Spice = { front: string };
type Card = { front: string; back: string };
export type Tile = (
  this: void,
  name: string,
  front: string,
  back: string | undefined,
  diameter: number,
  stackable: boolean,
  color?: string
) => GObjectData;
type Services = {
  table: Pick<PlanServices['table'], 'caseX' | 'leaderRail'>;
  pieces: Pick<PlanServices['pieces'], 'items'> & {
    tile: Tile;
    deck: (this: void, name: string, cards: Card[]) => GObjectData;
  };
  leaders: Pick<ReturnType<typeof createLeaders>, 'slot'>;
  planets: Planets;
  medal: { reserve: (this: void, troop: Troop, diameter: number) => Unplaced };
  alliance: { place: (this: void, place: Place, seat: number, definition: Definition, warn: Warn) => void };
  payments: {
    place: (
      this: void,
      place: Place,
      seat: number,
      name: string,
      definition: Definition,
      spice: Spice,
      warn: Warn
    ) => void;
  };
};

const hint = 'Type a number to set troops aside on the left. Drop them on your faction token to send them home.';

function hasFront(art?: Partial<Print['art']>): art is Print['art'] {
  return !!art?.front;
}

export function prints(definition: Definition, warn: Warn) {
  const printed: Print[] = [];
  let total = 0;
  definition.data.troops.forEach((troop, i) => {
    if (troop.count > 0) {
      const art = definition.troops?.find((row) => row.troopId === troop.troopId);
      if (!hasFront(art) || (troop.hasBack && !art.back)) {
        warn('Missing troop artwork for ' + troop.name);
      } else if (total + troop.count > 500) {
        warn('Skipped ' + troop.name + ' because this seat would exceed 500 troops.');
      } else {
        total += troop.count;
        printed.push({ index: i + 1, art });
      }
    }
  });
  return printed;
}

export function createKit(services: Services) {
  const { table, pieces, medal, alliance, payments, leaders } = services;

  function reserves(definition: Definition, warn: Warn, seat: number, place: Place) {
    const printed = prints(definition, warn);
    const { data } = definition;
    services.planets.place(data, printed, seat, place);
    for (const group of printed) {
      const troop = data.troops[group.index - 1];
      const key = seat + ':' + group.index;
      if (group.plate !== undefined) {
        const plate = medal.reserve(troop, group.plate);
        plate.GMNotes = 'dz:reserve:' + key;
        plate.Nickname = troop.name + ' reserves';
        plate.Locked = true;
        plate.DragSelectable = false;
        plate.Description = hint;
        place(plate, group.x, group.z);
      }
      const pile = pieces.tile(troop.name, group.art.front, group.art.back, group.width, true, data.themeColor);
      if (troop.count > 1) {
        pile.Name = 'Custom_Tile_Stack';
        pile.Number = troop.count;
      }
      pile.GMNotes = 'dz:troop:' + key;
      pile.Description = group.planet !== undefined && group.planet !== '' ? group.planet + '\n' + hint : hint;
      pile.Hands = false;
      pile.Snap = false;
      pile.Grid = false;
      pile.HideWhenFaceDown = false;
      place(pile, group.x, group.z);
    }
    return printed;
  }

  function printRoster(definition: Definition, warn: Warn, seat: number) {
    const tiles: GObjectData[] = [];
    const cards: Card[] = [];
    for (const leader of definition.data.leaders) {
      const front = definition.leaders?.find((face) => face.memberId === leader.memberId)?.front;
      if (front && definition.token) {
        const tile = pieces.tile(leader.name, front, definition.token, 1.95, false, definition.data.themeColor);
        tile.GMNotes = 'dz:leader:' + seat;
        tiles.push(tile);
      } else {
        warn('Missing leader artwork for ' + leader.name);
      }
      const traitor = definition.traitors?.find((face) => face.memberId === leader.memberId)?.front;
      if (traitor && definition.cardbacks.traitor) {
        cards.push({ front: traitor, back: definition.cardbacks.traitor });
      } else {
        warn('Missing traitor artwork for ' + leader.name);
      }
    }
    return { tiles, cards };
  }

  function roster(definition: Definition, warn: Warn, seat: number, place: Place) {
    const { tiles, cards } = printRoster(definition, warn, seat);
    tiles.forEach((tile, i) => {
      const [x, z, radius] = leaders.slot(i + 1, tiles.length);
      tile.Transform.scaleX = radius;
      tile.Transform.scaleZ = radius;
      tile.Hands = false;
      tile.Snap = false;
      tile.Grid = false;
      place(tile, x, z);
    });
    if (cards.length > 0) {
      const deck = pieces.deck('Traitors', cards);
      deck.GMNotes = 'dz:traitors';
      deck.Nickname = 'Traitors';
      deck.Transform.rotZ = 180;
      place(deck, -5.04, -1.07);
    }
  }

  return function kit(
    definition: Definition,
    variant: { name: string; variantName?: string },
    extras: GObjectData[],
    spice: Spice,
    seat: number
  ): LuaMultiReturn<[Contents, string[], Placed[]]> {
    const objects: Contents = [];
    const warnings: string[] = [];
    function warn(message: string) {
      warnings.push(message);
    }
    function place(object: Unplaced, x: number, z: number) {
      objects.push({ object, x, z });
    }
    const printed = reserves(definition, warn, seat, place);
    roster(definition, warn, seat, place);
    alliance.place(place, seat, definition, warn);
    payments.place(place, seat, variant.name + ' / ' + (variant.variantName ?? 'Original'), definition, spice, warn);
    place(pieces.items(seat, extras), -table.caseX, table.leaderRail);
    return $multi(objects, warnings, printed);
  };
}
