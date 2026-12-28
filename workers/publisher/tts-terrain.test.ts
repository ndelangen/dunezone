import { Mesh, Vector3 } from 'three';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { expect, test } from 'vite-plus/test';

import { arrakisBoard } from '../../src/shared/boards/geometry';
import { BOARD_FRAME_SIZE } from '../../src/shared/boards/markup';
import { boardTerritories } from '../../src/shared/boards/territories';
import { terrainObj, terrainPlacement } from './tts-terrain';

const board = arrakisBoard();
const territories = boardTerritories(board);

test('each Arrakis territory loads as a closed solid with the same area as its board face', () => {
  const loader = new OBJLoader();
  for (const { rings, area } of territories) {
    const obj = terrainObj(rings);
    const [mesh] = loader.parse(obj).children;
    if (!(mesh instanceof Mesh)) {
      throw new Error('Missing territory mesh');
    }

    const { position, normal, uv } = mesh.geometry.attributes;
    const center = terrainPlacement(rings);
    const edges = new Map<string, number>();
    let topArea = 0,
      bottomArea = 0,
      alignment = 1,
      imageError = 0;
    for (let i = 0; i < position.count; i += 3) {
      const points = [0, 1, 2].map((j) => new Vector3().fromBufferAttribute(position, i + j));
      const [a, b, c] = points;
      const cross = b.clone().sub(a).cross(c.clone().sub(a));
      const faceNormal = new Vector3().fromBufferAttribute(normal, i);
      if (faceNormal.y === 1) {
        topArea += cross.length() / 2;
      } else if (faceNormal.y === -1) {
        bottomArea += cross.length() / 2;
      }
      alignment = Math.min(alignment, cross.normalize().dot(faceNormal));
      for (const [j, point] of points.entries()) {
        /* OBJ import flips X. Every projected vertex should point at the same pixel on the full map. */
        imageError = Math.max(
          imageError,
          Math.abs((center.x - point.x) / 30 + 0.5 - uv.getX(i + j)),
          Math.abs((center.z + point.z) / 30 + 0.5 - uv.getY(i + j))
        );
        const key = [point.toArray().join(','), points[(j + 1) % 3].toArray().join(',')].sort().join('/');
        edges.set(key, (edges.get(key) ?? 0) + 1);
      }
    }
    expect(new Set(edges.values())).toEqual(new Set([2]));
    expect(alignment).toBeGreaterThan(0.99999);
    expect(imageError).toBeLessThan(1e-6);
    expect(topArea).toBeCloseTo(area * (30 / BOARD_FRAME_SIZE) ** 2, 5);
    expect(bottomArea).toBeCloseTo(topArea, 5);
  }
});

test('caps and walls share positions and UVs but have independent vertices when TTS recalculates normals', () => {
  for (const { rings } of territories) {
    const lines = terrainObj(rings).split('\n');
    const positions = lines.filter((line) => line.startsWith('v '));
    const uv = lines.filter((line) => line.startsWith('vt '));
    const wallStart = positions.length / 2;
    expect(new Set(positions).size).toBe(wallStart);
    expect(positions.slice(wallStart)).toEqual(positions.slice(0, wallStart));
    expect(uv.slice(wallStart)).toEqual(uv.slice(0, wallStart));
    const faces = lines.filter((line) => line.startsWith('f '));
    const separate = faces.every((face) =>
      face
        .split(' ')
        .slice(1)
        .every((corner) => {
          const [vertex, texture, normal] = corner.split('/').map(Number);
          const cap = normal === 1 || normal === 2;
          return vertex === texture && cap === vertex <= wallStart;
        })
    );
    expect(separate).toBe(true);
  }
});

test('the origin is the centre of the bounding box and the caps lie equally far above and below it', () => {
  const arrakeen = territories.find((face) => board.properties[face.key].name === 'Arrakeen')!;
  const { x, z } = terrainPlacement(arrakeen.rings);
  expect(x).toBeCloseTo(4.643, 3);
  expect(z).toBeCloseTo(10.582, 3);
  const vertices = terrainObj(arrakeen.rings)
    .split('\n')
    .filter((row) => row.startsWith('v '))
    .map((row) => row.split(' ').slice(1).map(Number));
  for (const axis of [0, 2]) {
    const values = vertices.map((vertex) => vertex[axis]);
    expect(Math.max(...values)).toBeCloseTo(-Math.min(...values), 6);
  }
  expect(new Set(vertices.map((p) => p[1]))).toEqual(new Set([-0.05, 0.05]));
});

test('a collapsed territory cannot produce a model', () => {
  expect(() =>
    terrainObj([
      [
        [0, 0],
        [1, 0],
        [2, 0],
        [0, 0],
      ],
    ])
  ).toThrow('no area');
});

test('a custom skin uses the rim as its texture boundary without moving the terrain', () => {
  const { rings } = territories.find((face) => board.properties[face.key].name === 'South mesa')!;
  const standard = terrainObj(rings).split('\n');
  const skin = terrainObj(rings, true).split('\n');
  const geometry = (line: string) => !line.startsWith('vt ');
  expect(skin.filter(geometry)).toEqual(standard.filter(geometry));
  const uv = skin.filter((line) => line.startsWith('vt '));
  const points = rings.flatMap((ring) => ring.slice(0, -1));
  const layer = points.map(([x, y]) => `vt ${((x - 1.03) / 485).toFixed(8)} ${(1 - (y - 1.03) / 485).toFixed(8)}`);
  expect(uv).toEqual([...layer, ...layer, ...layer, ...layer]);
});
