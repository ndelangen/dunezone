import { usesOnly } from '../../../src/shared/ascii';
import { gameAssetColors, rendererColors } from '../../../src/shared/play/assetColors';
import { isFileDigest } from '../../../src/shared/tableFilePath';
import { api, invalidAsset } from './files';
import type { Files } from './files';
import { isMeshPath, vectorMesh } from './meshPaths';
import { tint } from './pieceTint';
import { printUrl, transform } from './prints';
import { vector } from './vector';

// A card is 0.0272 inches thick. Keep ink below cards and Polar Sink above the moving storm.
const board = {
  center: { sand: 0.6, rock: 0.604, stronghold: 0.608, polar: 0.619 },
  sector: 0.66,
  wedge: 0.664,
  lettering: 0.67,
  polarLettering: 0.679,
};
const colors = {
  sand: gameAssetColors.mapSand,
  rock: gameAssetColors.mapRock,
  stronghold: gameAssetColors.mapStronghold,
  polar: rendererColors.white,
};
const hex = '0123456789abcdef';
export type Skin = { front: string; shading?: string } | { shading: string; front?: undefined };
export type Territory = { type: keyof typeof colors; name: string; model: string; x: number; z: number };
type Mesh = { MeshURL: string };

function boardModel(path: string, painted: boolean) {
  const match = path.split('/');
  if (
    match.length !== 3 ||
    match[0] !== 'boards' ||
    !usesOnly(match[1], hex) ||
    !match[2].endsWith('.obj') ||
    !usesOnly(match[2].slice(0, -4), '0123456789-abcdefghijklmnopqrstuvwxyz')
  ) {
    invalidAsset('Invalid board model.');
  }
  return api + (painted ? path.slice(0, -4) + '-skin.obj' : path);
}

/* Clear outdated attachments up to the first match unless the caller keeps the whole set. */
function reuseRelief(base: GObject, path: string, keepAttachments: boolean) {
  for (const old of base.getAttachments() ?? []) {
    if (old.gm_notes === path) {
      return true;
    }
    if (!keepAttachments) {
      base.removeAttachment(old.index).destruct();
    }
  }
  return false;
}

function staged(piece: GObject) {
  return piece.getLock() && Math.abs(piece.getPosition().y + 2) < 0.001;
}

export function createModels(files: Files) {
  const pending: Partial<Record<string, (this: void, piece: GObject) => void>> = {};
  function model(path: string) {
    if (!isMeshPath(path)) {
      invalidAsset('Invalid Dune Zone mesh.');
    }
    return files.url(path);
  }

  function skin(choice: Skin, skinFiles?: Record<string, string>) {
    const path = choice.shading;
    if (path === undefined) {
      return files.resolve(printUrl(choice.front), skinFiles);
    }
    const sections = path.slice('skins/'.length).split('.');
    if (
      !path.startsWith('skins/') ||
      sections.length !== 3 ||
      !isFileDigest(sections[0]) ||
      !['gf9', 'fancy', 'treachery'].includes(sections[1]) ||
      sections[2] !== 'png'
    ) {
      invalidAsset('Invalid board skin.');
    }
    return files.resolve(api + path);
  }

  function landscape(map: { territories: Territory[] }, choice?: Skin, skinFiles?: Record<string, string>) {
    const texture = choice && skin(choice, skinFiles);
    return map.territories.map((part, index) => {
      const mesh = files.resolve(boardModel(part.model, !!choice));
      return {
        Name: 'Custom_Model',
        Nickname: part.name,
        GMNotes: 'dz:terrain:' + (index + 1),
        Hands: false,
        Sticky: false,
        Locked: true,
        DragSelectable: false,
        CustomMesh: {
          MeshURL: mesh,
          DiffuseURL: texture,
          ColliderURL: mesh,
          Convex: false,
          MaterialIndex: 3,
          TypeIndex: 4,
          CastShadows: false,
          CustomShader: { SpecularIntensity: 0, SpecularSharpness: 2, FresnelStrength: 0 },
        },
        Transform: { ...transform(1), posX: part.x, posY: board.center[part.type], posZ: part.z, rotY: 0 },
        ColorDiffuse: !choice || choice.shading ? tint(colors[part.type]) : undefined,
      } satisfies GObjectData;
    });
  }

  /* Reloading loses attachment callbacks. Only remove our locked models at their staging height. */
  function isUnattached(piece: GObject) {
    const tag = piece.getGMNotes() ?? '';
    const decal = tag.startsWith('dz:decal:');
    const readout = tag.startsWith('dz:readout:');
    if (!decal && !readout && !isMeshPath(tag)) {
      return false;
    }
    if (!staged(piece)) {
      return false;
    }
    const mesh: Mesh | undefined = piece.getData().CustomMesh;
    return readout || (mesh && (decal || files.matches(mesh.MeshURL, tag)));
  }

  function clearUnattached() {
    for (const piece of getObjects()) {
      if (isUnattached(piece)) {
        piece.destruct();
      }
    }
  }

  function relief(
    base: GObject,
    symbol: string,
    size: number,
    height: number,
    color: ColorLetters,
    turn = 0,
    keepAttachments = false
  ) {
    const path = vectorMesh(symbol);
    const id = base.getGUID();
    if (!keepAttachments) {
      delete pending[id];
    }
    if (reuseRelief(base, path, keepAttachments)) {
      return;
    }
    const url = model(path);
    function fit(piece: GObject) {
      // The faction on this medallion can change before the mesh arrives.
      if (!keepAttachments) {
        if (pending[id] !== fit) {
          return piece.destruct();
        }
        delete pending[id];
      }
      if (!base || base.isDestroyed()) {
        return piece.destruct();
      }
      const p = base.getPosition();
      const yaw = base.getRotation().y + turn;
      const a = (yaw * Math.PI) / 180;
      const dx = (size * (Math.cos(a) + Math.sin(a))) / 2;
      const dz = (size * (Math.cos(a) - Math.sin(a))) / 2;
      piece.setPosition(vector(p.x - dx, p.y + height, p.z - dz));
      piece.setRotation(vector(0, 180 + yaw, 0));
      base.addAttachment(piece);
      return undefined;
    }
    if (!keepAttachments) {
      pending[id] = fit;
    }
    const p = base.getPosition();
    const part = spawnObjectData({
      data: {
        Name: 'Custom_Model',
        GMNotes: path,
        Locked: true,
        DragSelectable: false,
        Tooltip: false,
        ColorDiffuse: color,
        CustomMesh: { MeshURL: url, TypeIndex: 4, MaterialIndex: 3, Convex: false, CastShadows: false },
        Transform: { ...transform(size / 100), posX: p.x, posY: -2, posZ: p.z, scaleY: 0.0034 },
      },
      callback_function: fit,
    });
    part.interactable = false;
  }
  return { board, model, skin, landscape, relief, clearUnattached };
}
