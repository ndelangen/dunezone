/** Build the meshes and textures used by Tabletop Simulator under public/obj. */
/* Install first: the model files a Mac builds must match the ones the Linux deploy publishes. */
import './tts/installPortableMath';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { DOMParser } from 'linkedom';
import { ShapeGeometry } from 'three';
import type { Shape } from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';

import { svgToObj } from '../src/shared/svgToObj';
import type { ObjExportOptions } from '../src/shared/svgToObj';
import { normalizeSvg } from '../src/shared/vectorNormalize';
import { VECTOR_CATEGORY_RULES, VECTOR_VIEWBOX_SIZE } from '../src/shared/vectorRules';
import { linkedomDom } from './generate-vectors';
import { generateBattleCallout } from './tts/battleCallout';
import { generateBidDial } from './tts/bidDial';
import { bidType } from './tts/bidType';
import { generateBooks } from './tts/books';
import { caseSymbol, generateCases } from './tts/cases';
import { generateDeckCase } from './tts/deckCase';
import { copperplate } from './tts/letters';
import { generateMedals } from './tts/medals';
import { objDigest, objStamp } from './tts/media';
import { outlineShapes } from './tts/outlines';
import { generatePlanets } from './tts/planets';
import { predictionDigits, predictionEmblem } from './tts/prediction';
import { generateCrestDecal, generateRim } from './tts/rim';
import { generateRulesetTokens } from './tts/rulesetTokens';
import { generateStorm } from './tts/storm';
import { generateTables } from './tts/table';
import { generateTech } from './tts/tech';
import { generateVats } from './tts/vats';
import { generateWells } from './tts/wells';
import { wheel } from './tts/wheel';

/* SVGLoader reads DOMParser from the global scope. */
(globalThis as { DOMParser?: unknown }).DOMParser = DOMParser;

const repoRoot = path.resolve(import.meta.dirname, '..');
const mediaRoot = path.join(repoRoot, 'media/vector');
const objRoot = path.join(repoRoot, 'public/obj');

/* TTS computes the normals when it imports these flat pieces. */
const PIECE_OPTIONS: ObjExportOptions = {
  depth: 10,
  curveSegments: 6,
  precision: 3,
  weld: true,
  includeNormals: false,
};

/*
 * Decals sit on the terrain, which supplies the collider.
 * The top face alone keeps even the largest artwork within 16-bit vertex indices.
 * Use the same height and axes as svgToObj so a decal can share the placement of a solid symbol.
 */
function decalFace(shapes: Shape[], segments = 2) {
  const geometry = new ShapeGeometry(shapes, segments);
  const positions = geometry.getAttribute('position');
  const index = geometry.getIndex()!;
  const precision = 10 ** PIECE_OPTIONS.precision;
  const vertices = Array.from({ length: positions.count }, (_, i) => ({
    x: Math.round(positions.getX(i) * precision),
    z: Math.round((positions.getY(i) - VECTOR_VIEWBOX_SIZE) * precision),
  }));
  const lines = vertices.map(({ x, z }) => `v ${x / precision} ${PIECE_OPTIONS.depth} ${z / precision}`);
  /* Quantizing a thin triangle can collapse it or reverse its winding. Check the coordinates we write. */
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i);
    const b = index.getX(i + 1);
    const c = index.getX(i + 2);
    const p = vertices[a]!;
    const q = vertices[b]!;
    const r = vertices[c]!;
    const area = (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x);
    if (area !== 0) {
      lines.push(`f ${a + 1} ${area < 0 ? b + 1 : c + 1} ${area < 0 ? c + 1 : b + 1}`);
    }
  }
  geometry.dispose();
  if (lines.length === vertices.length || vertices.length > 65_535) {
    throw new Error('A decal needs a visible face and at most 65,535 vertices.');
  }
  return lines.join('\n') + '\n';
}

/* Pairs of corners cover the diagonals a viewer adds when it splits a larger polygon into triangles. */
function widestPair(corners: number[][]) {
  let widest = 0;
  for (const [i, a] of corners.entries()) {
    for (const b of corners.slice(i + 1)) {
      widest = Math.max(widest, Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!));
    }
  }
  return widest;
}

function longestSide(obj: string) {
  const vertices: number[][] = [];
  let longest = 0;
  for (const line of obj.split('\n')) {
    const [kind, ...fields] = line.trim().split(/\s+/);
    if (kind === 'v') {
      vertices.push(fields.map(Number));
    } else if (kind === 'f') {
      longest = Math.max(longest, widestPair(fields.map((field) => vertices[Number(field.split('/')[0]) - 1]!)));
    }
  }
  return longest;
}

/**
 * PhysX logs a warning whenever TTS loads a mesh with a triangle side over 500 model units.
 * List each model that has one.
 */
function largeTriangles(root: string) {
  const found: string[] = [];
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.obj')) {
      continue;
    }
    const file = path.join(entry.parentPath, entry.name);
    const longest = longestSide(readFileSync(file, 'utf8'));
    if (longest > 500) {
      found.push(
        `${path.relative(root, file)}: a triangle side spans ${Math.round(longest)} units. TTS warns above 500.`
      );
    }
  }
  return found;
}

if (import.meta.main) {
  rmSync(objStamp, { force: true });
  rmSync(objRoot, { recursive: true, force: true });
  const letters = path.join(objRoot, 'copperplate');
  await copperplate(letters);
  let generated = readdirSync(letters).length + generateCases(objRoot);
  generated += generateDeckCase(objRoot);
  generated += generateMedals(objRoot);
  generated += generatePlanets(objRoot);
  generated += generateRulesetTokens(objRoot);
  generated += generateBattleCallout(objRoot);
  generated += await generateTables(objRoot);
  generated += generateRim(objRoot);
  generated += await generateCrestDecal(objRoot);
  generated += await generateBidDial(objRoot);
  generated += await generateStorm(objRoot);
  generated += generateTech(objRoot);
  generated += await generateVats(objRoot);
  generated += await generateWells(objRoot);
  const type = await bidType(path.join(objRoot, 'bidtype'));
  generated += Object.values(type).reduce((count, set) => count + Object.keys(set).length, 0);
  generated += await generateBooks(objRoot);
  generated += await wheel(path.join(objRoot, 'wheel'));
  const failures: string[] = [];
  const outlines = path.join(objRoot, 'outline');
  mkdirSync(outlines, { recursive: true });
  const prediction = path.join(objRoot, 'prediction');
  generated += await predictionDigits(prediction);

  for (const [category, rule] of Object.entries(VECTOR_CATEGORY_RULES)) {
    if (!rule.obj) {
      continue;
    }
    const categoryDirectory = path.join(mediaRoot, category);
    for (const file of readdirSync(categoryDirectory).filter((name) => name.endsWith('.svg'))) {
      try {
        const source = readFileSync(path.join(categoryDirectory, file), 'utf8');
        const normalized = normalizeSvg(source, linkedomDom);
        /**
         * The narrow groove in Sun Gear consists of semicircles.
         * At the terrain budget of two segments per curve it becomes an octagon.
         */
        const decalSegments = file === 'sun-gear.svg' ? 24 : 2;
        const obj =
          category === 'decal'
            ? decalFace(
                new SVGLoader().parse(normalized).paths.flatMap((part) => part.toShapes()),
                decalSegments
              )
            : svgToObj(normalized, PIECE_OPTIONS);
        const destination = path.join(objRoot, category, file.replace(/\.svg$/, '.obj'));
        mkdirSync(path.dirname(destination), { recursive: true });
        writeFileSync(destination, obj);
        generated += 1;
        if (category === 'icon' && (file === 'worthless.svg' || file === 'spice.svg')) {
          const symbol = path.basename(file, '.svg');
          writeFileSync(path.join(objRoot, 'cases', symbol + '-symbol.obj'), caseSymbol(obj, PIECE_OPTIONS.depth));
          generated += 1;
        }
        /* A retired blank emblem still has an empty legacy OBJ. */
        if (!obj.trim()) {
          continue;
        }
        if (category === 'emblem' || category === 'generic') {
          generated += await predictionEmblem(prediction, category + '-' + path.basename(file, '.svg'), normalized);
        }
        const shapes = outlineShapes(normalized, category === 'decal' ? decalSegments : PIECE_OPTIONS.curveSegments);
        writeFileSync(path.join(outlines, category + '-' + path.basename(destination)), decalFace(shapes));
        generated += 1;
      } catch (error) {
        failures.push(`${category}/${file}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  }

  failures.push(...largeTriangles(objRoot));
  if (failures.length > 0) {
    console.error(failures.join('\n'));
    console.error(`\n${failures.length} obj generation failure(s)`);
    process.exit(1);
  }
  mkdirSync(path.dirname(objStamp), { recursive: true });
  writeFileSync(objStamp, objDigest());
  console.log(JSON.stringify({ ok: true, generated }));
}
