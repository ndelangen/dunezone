import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

import sharp from 'sharp';

import { generatedImagesCurrent, imageInputsDigest } from '../lib/media-store';
import { MODEL_INPUTS } from './modelInputs';
import { tableRasterFiles } from './table-file-manifest';

const repoRoot = path.resolve(import.meta.dirname, '../..');

/* bun.lock pins svgo, svgpath, linkedom and three, so an upgrade of any of them redraws the art too. */
export const VECTOR_INPUTS = ['media/vector', 'src/shared/vectorRules.ts', 'src/shared/vectorNormalize.ts', 'bun.lock'];

/* A directory input reads every file under it. */
const OBJ_INPUTS = MODEL_INPUTS.map((input) => input.replace(/\/\*\*$/u, ''));

function isDirectory(input: string): boolean {
  return existsSync(path.join(repoRoot, input)) && statSync(path.join(repoRoot, input)).isDirectory();
}

/* An input's files by path from the checkout, in a stable order: a directory's every file, or the file itself. */
function filesOf(input: string): string[] {
  if (!isDirectory(input)) {
    return [input];
  }
  return readdirSync(path.join(repoRoot, input), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(repoRoot, path.join(entry.parentPath, entry.name)))
    .sort();
}

export function digestOf(inputs: readonly string[]): string {
  const hash = createHash('sha256');
  for (const input of inputs) {
    for (const file of filesOf(input)) {
      hash
        .update(`${file}\0`)
        .update(readFileSync(path.join(repoRoot, file)))
        .update('\0');
    }
  }
  return hash.digest('hex');
}

export const objStamp = path.join(repoRoot, '.cache/media/obj-stamp');
const models = path.join(repoRoot, 'public/obj');

/** Include the output names so deleting one model also invalidates the stamp. */
export function objDigest() {
  const outputs = readdirSync(models, { recursive: true, encoding: 'utf8' }).sort();
  return createHash('sha256').update(digestOf(OBJ_INPUTS)).update(JSON.stringify(outputs)).digest('hex');
}

export function objectsCurrent() {
  return existsSync(models) && existsSync(objStamp) && readFileSync(objStamp, 'utf8') === objDigest();
}

function tableImagesCurrent() {
  if (!generatedImagesCurrent(repoRoot, imageInputsDigest(repoRoot, sharp.versions))) {
    return false;
  }
  return ['image/texture/004.jpg', ...tableRasterFiles].every((file) =>
    existsSync(path.join(repoRoot, 'public', file))
  );
}

/** Bun builds the starter. Node runs the same package scripts during the assembly tests. */
function generate(script: 'generate:images' | 'generate:objs') {
  const run = process.versions.bun ? 'run' : '--run';
  execFileSync(process.execPath, [run, script], { cwd: repoRoot, stdio: ['ignore', 'ignore', 'inherit'] });
}

/** The CLI writes a save to stdout. Only generator diagnostics may reach stderr. */
export function prepareTableAssets() {
  if (!tableImagesCurrent()) {
    generate('generate:images');
  }
  if (!objectsCurrent()) {
    generate('generate:objs');
  }
}
