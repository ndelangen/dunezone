import { shortestTurn, wrap } from './animation';

export type TableSize = { radius: number; scale: number; width: number; privateRear: number };
export type Transform = GObjectData['Transform'];
export type TableGeometry = ReturnType<typeof createTableGeometry>;

const privateFront = 5.7;

export function covers(zone: GObject, spot: { x: number; z: number }, inset: number) {
  const centre = zone.getPosition();
  const size = zone.getScale();
  const angle = zone.getRotation().y * (Math.PI / 180);
  const dx = spot.x - centre.x;
  const dz = spot.z - centre.z;
  return (
    Math.abs(dx * Math.cos(angle) - dz * Math.sin(angle)) + inset < size.x / 2 &&
    Math.abs(dx * Math.sin(angle) + dz * Math.cos(angle)) + inset < size.z / 2
  );
}

export function seatYaw(count: number, seat: number) {
  return wrap((-(seat - 1) * 360) / count);
}

export function transform(
  posX: number,
  posY: number,
  posZ: number,
  rotY: number,
  scaleX: number,
  scaleY: number,
  scaleZ: number
): Transform {
  return { posX, posY, posZ, rotX: 0, rotY, rotZ: 0, scaleX, scaleY, scaleZ };
}

/* A host may have edited any dimension. Upgrade only stock zones. */
export function matches(saved: Transform, expected: Transform) {
  for (const key of Object.keys(expected) as (keyof Transform)[]) {
    const value = saved[key] ?? 0;
    const delta = key.startsWith('rot') ? shortestTurn(expected[key], value) : value - expected[key];
    if (Math.abs(delta) > 0.02) {
      return false;
    }
  }
  return true;
}

/* The first mesh seats two players. Seat numbers in saves start at one. */
export function createTableGeometry(sizes: readonly TableSize[]) {
  function radius(count: number) {
    return sizes[count - 2].radius;
  }

  function scale(count: number) {
    return sizes[count - 2].scale;
  }

  function privateWidth(count: number) {
    const size = sizes[count - 2];
    // The mesh stores half the wing width. Stop the fog just inside the bronze trim.
    return 2 * (size.width / size.scale - 0.1);
  }

  function publicRadius(count: number) {
    return radius(count) - privateFront * scale(count);
  }

  function wheelX(count: number) {
    return privateWidth(count) / 2 - 2.8;
  }

  /* Measure across and depth on the full-size mat, from the player's side. */
  function station(count: number, seat: number, across: number, depth: number) {
    const angle = ((seat - 1) * 2 * Math.PI) / count;
    const x = across * scale(count);
    const z = depth * scale(count) - radius(count);
    return { x: x * Math.cos(angle) - z * Math.sin(angle), z: z * Math.cos(angle) + x * Math.sin(angle) };
  }

  function zone(count: number, seat: number, offset: number, width: number, depth: number, y: number, height: number) {
    const factor = scale(count);
    const distance = radius(count) + offset * factor;
    const yaw = seatYaw(count, seat);
    const angle = yaw * (Math.PI / 180);
    return transform(
      -distance * Math.sin(angle),
      y,
      -distance * Math.cos(angle),
      yaw,
      width * factor,
      height,
      depth * factor
    );
  }

  function privatePose(count: number, seat: number, width = privateWidth(count)) {
    const rear = sizes[count - 2].privateRear;
    return zone(count, seat, (rear - privateFront) / 2, width, rear + privateFront, 5.75, 10.48);
  }

  return { radius, scale, privateWidth, publicRadius, wheelX, station, zone, privatePose };
}
