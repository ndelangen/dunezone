import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const repoRoot = path.resolve(import.meta.dirname, '../..');

/* bun.lock pins svgo, svgpath, linkedom and three, so an upgrade of any of them redraws the art too. */
export const VECTOR_INPUTS = ['media/vector', 'src/shared/vectorRules.ts', 'src/shared/vectorNormalize.ts', 'bun.lock'];

export const OBJ_INPUTS = [
  ...VECTOR_INPUTS,
  'scripts/generate-vectors.ts',
  'scripts/generate-objs.ts',
  'scripts/tts/obj.ts',
  'src/shared/svgToObj.ts',
  'scripts/tts/bidDial.ts',
  'scripts/tts/bidType.ts',
  'scripts/tts/letters.ts',
  'scripts/tts/prediction.ts',
  'public/font/advokat-modern.woff',
  'src/shared/play/assetColors.ts',
  'scripts/tts/outlines.ts',
  'scripts/tts/planets.ts',
  'scripts/tts/cases.ts',
  'scripts/tts/tech.ts',
  'src/shared/assets/tokenOutline.ts',
  'scripts/tts/deckCase.ts',
  'scripts/tts/vats.ts',
  'src/shared/play/tanksShelf.ts',
  'src/shared/play/tableFurnitureLayout.ts',
  'src/app/widgets/tabletop/assets/desdemona-black-regular.woff',
  'scripts/tts/medals.ts',
  'scripts/tts/rulesetTokens.ts',
  'scripts/tts/battleCallout.ts',
  'scripts/tts/table.ts',
  'scripts/tts/rim.ts',
  'scripts/tts/storm.ts',
  'src/app/widgets/tabletop/assets/storm-marker.webp',
  'src/shared/play/stormSector.ts',
  'src/shared/play/tableGeometry.ts',
  'src/shared/uiPalette.ts',
  'scripts/tts/dreamrules-compass.obj',
  'src/shared/play/tableSettings.ts',
  'scripts/tts/wells.ts',
  'scripts/tts/wheel.ts',
  'scripts/tts/dialMount.ts',
  'scripts/tts/emptyLeader.ts',
  'src/game/assets/generic/BattleWheelFace.svg',
  'public/image/texture/004.jpg',
  'scripts/tts/books.ts',
  'scripts/tts/guide.ts',
  'scripts/tts/guide-pages.ts',
  'public/web/logo.svg',
  'public/font/trebuchet.woff',
  'public/font/copperplategothic-bold.woff',
];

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
