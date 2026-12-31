import type { PlanServices } from './layoutPlan';
import type { StationModel } from './stationModel';

type Art = { path: string; aspect: number };
type Planet = { image?: string; name?: string; description?: string };
type Data = { planets?: Planet[]; troops: { planet?: string }[] };
type Stack = { index: number; x?: number; z?: number; width?: number; plate?: number; planet?: string };
export type PlacedStack = Required<Pick<Stack, 'x' | 'z' | 'width'>> & Pick<Stack, 'plate' | 'planet'>;
export type Planets = {
  place: <T extends Stack>(
    this: void,
    data: Data,
    printed: T[],
    seat: number,
    put: Place
  ) => asserts printed is (T & PlacedStack)[];
};
type World = { planet: Planet; art: Art; groups: Stack[] };
type Size = { width: number; length: number };
type Services = {
  depth: number;
  art: Partial<Record<string, Art>>;
  fallback: Art;
  pieces: Pick<PlanServices['pieces'], 'model' | 'tint'>;
  url: (this: void, path: string) => string;
};
type Place = (this: void, piece: StationModel, x: number, z: number) => void;

function wells(groups: Stack[], depth: number) {
  const pitch = Math.min(1.68, 5.2 / Math.max(1, groups.length));
  groups.forEach((group, i) => {
    group.x = (i - (groups.length - 1) / 2) * pitch;
    group.z = depth;
    group.plate = Math.min(1.34, pitch * 0.93);
    group.width = Math.min(1, pitch * 0.75);
  });
}

function arrange({ groups, planet }: World, x: number, depth: number, { width, length }: Size) {
  const n = groups.length;
  if (n === 0) {
    return;
  }
  const columns = Math.min(n, Math.ceil(Math.sqrt((n * width) / length)));
  const rows = Math.ceil(n / columns);
  // Keep the outermost tile, including its radius, inside the elliptical support.
  const corner = Math.sqrt(((columns - 1) / width) ** 2 + ((rows - 1) / length) ** 2);
  const pitch = Math.min(1.19, 0.9 / (corner + 0.87 / Math.min(width, length)));
  groups.forEach((group, i) => {
    const row = Math.floor(i / columns);
    const count = Math.min(columns, n - row * columns);
    group.x = x + (i - row * columns - (count - 1) / 2) * pitch;
    group.z = depth + ((rows - 1) / 2 - row) * pitch;
    group.width = Math.min(1, pitch * 0.87);
    group.planet = planet.name;
  });
}

export function createPlanets({ depth, art, fallback, pieces, url }: Services): Planets {
  function world(entry: World, seat: number, index: number, { width, length }: Size) {
    return {
      Name: 'Custom_Model',
      GMNotes: 'dz:planet:' + seat + ':' + index,
      Nickname: entry.planet.name,
      Description: entry.planet.description,
      Locked: true,
      Hands: false,
      Tooltip: false,
      DragSelectable: false,
      Grid: false,
      Snap: false,
      Sticky: false,
      ColorDiffuse: pieces.tint('#EEEEEE'),
      Transform: {
        rotX: 0,
        rotY: 180,
        rotZ: 0,
        scaleX: width / 100,
        scaleY: 0.0012,
        scaleZ: length / 100,
      },
      CustomMesh: {
        MeshURL: pieces.model('/obj/planet/world.obj'),
        DiffuseURL: url(entry.art.path),
        ColliderURL: pieces.model('/obj/planet/support.obj'),
        MaterialIndex: 3,
        TypeIndex: 4,
        CastShadows: false,
        Convex: false,
        CustomShader: { SpecularIntensity: 0, SpecularSharpness: 2, FresnelStrength: 0 },
      },
    } satisfies StationModel;
  }

  function place<T extends Stack>(
    data: Data,
    printed: T[],
    seat: number,
    put: Place
  ): asserts printed is (T & PlacedStack)[] {
    const worlds: World[] = [];
    let span = 0;
    for (const planet of data.planets ?? []) {
      // Keep the position and name even when an older faction used external artwork.
      const image = (planet.image === undefined ? undefined : art[planet.image]) ?? fallback;
      worlds.push({ planet, art: image, groups: [] });
      span += image.aspect;
    }
    if (worlds.length === 0) {
      wells(printed, depth);
      return;
    }
    for (const group of printed) {
      const name = data.troops[group.index - 1].planet;
      const home = name !== undefined && name !== '' ? worlds.find((entry) => entry.planet.name === name) : undefined;
      (home ?? worlds[0]).groups.push(group);
    }
    // Leave room for rings in wide illustrations and the payment area on the right.
    const gap = Math.min(0.16, 0.4 / worlds.length);
    const gaps = gap * (worlds.length - 1);
    const length = Math.min(3.28, (5.2 - gaps) / span);
    let left = -(span * length + gaps) / 2;
    worlds.forEach((entry, i) => {
      const width = length * entry.art.aspect;
      const x = left + width / 2;
      const size = { width, length };
      put(world(entry, seat, i + 1, size), x, depth);
      arrange(entry, x, depth, size);
      left = left + width + gap;
    });
  }

  return { place };
}
