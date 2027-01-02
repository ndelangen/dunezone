import { taggedSeat } from './ring';
import type { Face, Mark, Play, Services } from './terrain';
import { vector } from './vector';

export type Decal = { model: string; center: Mark; rotation: number; size: number; outline?: boolean };

function hullExtent(hull: Mark[], dx: number, dz: number, d: number, c: number, s: number) {
  const nx = (dx * c - dz * s) / d;
  const nz = (dx * s + dz * c) / d;
  let extent = 0;
  for (const p of hull) {
    extent = Math.max(extent, nx * p[0] + nz * p[1]);
  }
  return extent;
}

/* Keep the printed centre. Each inset edge limits the nearest side of the symbol,
 * even where a gap in the dashed stroke exposes the brown band. */
export function fittedSize(face: Face, decal: Decal, footprints: Services['footprints']) {
  const hull = footprints[decal.model];
  if (!decal.outline || !face.band || !hull) {
    return decal.size;
  }
  const [x, z] = decal.center;
  const margin = 0.04 + (face.inset?.width ?? 0.07) / 2;
  const angle = decal.rotation * (Math.PI / 180);
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  let size = decal.size;
  for (const track of face.band.tracks) {
    for (let i = 1; i < track.length; i++) {
      const a = track[i - 1];
      const b = track[i];
      const u = b[0] - a[0];
      const v = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((x - a[0]) * u + (z - a[1]) * v) / Math.max(1e-10, u * u + v * v)));
      const dx = a[0] + t * u - x;
      const dz = a[1] + t * v - z;
      const d = Math.sqrt(dx * dx + dz * dz);
      /* No positive scale can clear a line through the authored centre. */
      if (d <= margin) {
        return 0;
      }
      if (d < size + margin) {
        const extent = hullExtent(hull, dx, dz, d, c, s);
        if (extent > 0) {
          size = Math.min(size, ((d - margin) * 100_000) / extent);
        }
      }
    }
  }
  return size;
}

function outlineModel(model: string) {
  const end = model.indexOf('/', 5);
  if (!model.startsWith('/obj/') || end <= 5) {
    return model;
  }
  for (let i = 5; i < end; i++) {
    const n = model.charCodeAt(i);
    if (!(n >= 65 && n <= 90) && !(n >= 97 && n <= 122) && n !== 95) {
      return model;
    }
  }
  return '/obj/outline/' + model.slice(5, end) + '-' + model.slice(end + 1);
}

function attachments(object: GObject) {
  const attached: Partial<Record<string, number>> = {};
  for (const piece of object.getAttachments() ?? []) {
    if (piece.gm_notes !== undefined) {
      attached[piece.gm_notes] = piece.index;
    }
  }
  return attached;
}

function markObsolete(attached: ReturnType<typeof attachments>, obsolete: number[], key: string, ink: string) {
  /* Old saves glued a larger copy behind the symbol. Keep the ink where it fits. */
  const rim = attached[key + ':rim'];
  const old = attached[key];
  if (rim !== undefined) {
    obsolete.push(rim);
  }
  if (ink !== key && old !== undefined) {
    obsolete.push(old);
  }
}

function createMount(pieces: Services['pieces']) {
  const pending: Partial<Record<string, GObject>> = {};

  /* Exported vectors share a 100-unit square and an origin at its corner. */
  return function mount(base: GObject, decal: Decal, key: string, size: number, outline: boolean) {
    if (pending[key] === base) {
      return;
    }
    pending[key] = base;
    const model = outline ? outlineModel(decal.model) : decal.model;
    const a = decal.rotation * (Math.PI / 180);
    const x = decal.center[0] - (size * (Math.cos(a) + Math.sin(a))) / 2;
    const z = decal.center[1] - (size * (Math.cos(a) - Math.sin(a))) / 2;
    function fit(piece: GObject) {
      /* A skin change can replace the tile and reuse its decal tag before this download finishes. */
      if (pending[key] === base) {
        delete pending[key];
      }
      if (!base || base.isDestroyed()) {
        piece.destruct();
        return;
      }
      const p = base.getPosition();
      piece.setPosition(vector(p.x + x, p.y + (outline ? 0.051 : 0.059), p.z + z));
      base.addAttachment(piece);
    }
    const piece = spawnObjectData({
      data: {
        Name: 'Custom_Model',
        GMNotes: key,
        Locked: true,
        Hands: false,
        Tooltip: false,
        Sticky: false,
        DragSelectable: false,
        ColorDiffuse: pieces.tint(outline ? '#FFFED8' : '#1A0B00'),
        /* Recess the decal collider so troops rest on the terrain. */
        CustomMesh: {
          MeshURL: pieces.model(model),
          TypeIndex: 4,
          ColliderURL: pieces.model('/obj/copperplate/collider.obj'),
          MaterialIndex: 3,
          Convex: false,
          CastShadows: false,
        },
        Transform: {
          posX: 0,
          posY: -2,
          posZ: 0,
          rotX: 0,
          rotY: 180 + decal.rotation,
          rotZ: 0,
          scaleX: size / 100,
          scaleY: outline ? 0.0008 : 0.0014,
          scaleZ: size / 100,
        },
      },
      callback_function: fit,
    });
    piece.interactable = false;
  };
}

export function createDecals({ pieces, footprints }: Services) {
  const mount = createMount(pieces);

  function prepareDecal(
    object: GObject,
    face: Face,
    decal: Decal,
    key: string,
    attached: ReturnType<typeof attachments>,
    obsolete: number[]
  ) {
    const size = fittedSize(face, decal, footprints);
    const ink = size < decal.size ? key + ':fit' : key;
    markObsolete(attached, obsolete, key, ink);
    if (size > 0) {
      if (decal.outline && attached[key + ':stroke'] === undefined) {
        mount(object, decal, key + ':stroke', size, true);
      }
      if (attached[ink] === undefined) {
        mount(object, decal, ink, size, false);
      }
    }
  }

  /* A save can include borders while reliefs are still downloading. Check attachments separately. */
  return (object: GObject, play: Play) => {
    const index = taggedSeat(object.getGMNotes(), 'dz:terrain:');
    const face = index !== undefined ? play.details?.[index - 1] : undefined;
    if (!face || face.decals.length === 0) {
      return;
    }
    const attached = attachments(object);
    const obsolete: number[] = [];
    for (let i = 0; i < face.decals.length; i++) {
      const decal = face.decals[i];
      const key = `dz:decal:${index}:${i + 1}`;
      prepareDecal(object, face, decal, key, attached, obsolete);
    }
    obsolete.sort((a, b) => b - a);
    for (const id of obsolete) {
      object.removeAttachment(id).destruct();
    }
  };
}
