/* Each row carries the module, function, arguments and TypeScript result for the compiled save. */
import * as battle from '../../../src/shared/play/battleDialing';
import * as turn from '../../../src/shared/play/turnOrder';
import * as animation from '../runtime/animation';
import * as label from '../runtime/label';
import * as order from '../runtime/orderRows';
import * as setup from '../runtime/setupResponse';

function probe<Args extends unknown[]>(module: string, fn: (...args: Args) => unknown) {
  return (...args: Args) => console.log(JSON.stringify([module, fn.name, args, fn(...structuredClone(args))]));
}

const storm = probe('src.shared.play.turnOrder', turn.stormDistance);
const shortest = probe('tools.tts.runtime.animation', animation.shortestTurn);
const sweep = probe('tools.tts.runtime.animation', animation.sweep);
const dial = probe('src.shared.play.battleDialing', battle.flatDial);
const spends = probe('src.shared.play.battleDialing', battle.supportSpends);

for (let i = 0; i < 18; i++) {
  for (let j = 0; j < 18; j++) {
    storm(i, j);
  }
}
for (let start = -720; start <= 720; start += 15) {
  for (let delta = -180; delta <= 360; delta += 45) {
    shortest(start, delta);
    sweep(start, delta, 0.375);
  }
}

function battleCases(a: number, b: number) {
  const troops = [
    { faceId: 'x', dialed: a, undialed: 0 },
    { faceId: 'y', dialed: b, undialed: 0 },
  ];
  for (const supportCost of [0, 1]) {
    const faces = [
      { id: 'x', supportedStrength: 1, supportCost },
      { id: 'y', supportedStrength: 2, supportCost: 2 },
    ];
    for (const mode of ['basic', 'gf92', 'kiss'] as const) {
      dial(mode, troops, faces, a % 5, true);
      dial(mode, troops, faces, a % 5, false);
    }
  }
}

for (let a = 0; a <= 20; a++) {
  for (let b = 0; b <= 5; b++) {
    battleCases(a, b);
  }
}
for (let x = 0; x < 8; x++) {
  for (let y = 0; y < 8; y++) {
    for (let limit = 0; limit < 16; limit++) {
      spends(
        [
          { supportCost: 1, count: x },
          { supportCost: 2, count: y },
        ],
        limit
      );
    }
  }
}

const clean = probe('tools.tts.runtime.label', label.cleanName);
const words = probe('tools.tts.runtime.label', label.asciiWords);
const territories = probe('tools.tts.runtime.orderRows', order.territories);
for (const name of [
  'Arrakeen',
  'Arrakéen',
  'Café',
  'Imperial Basin',
  'Wind Pass North',
  'Færø',
  'Muad’Dib',
  '<a>  [abc]',
  'يوسف',
  'قمر',
  'Æ',
  '青',
  '😀',
  '[ff]Spice\nPayment',
  '\r\n\t',
  'a\u0000b',
  'Ølø',
  'Élan Ａ',
  'שלום',
  'Σύνταγμα',
]) {
  clean(name, 'collapse');
  words(name);
  territories('Place 10 troops in ' + name + '.', [{ name: 'Basin' }, { name: 'Wind Pass' }, { name }]);
}

const response = probe('tools.tts.runtime.setupResponse', setup.validSetupResponse);
const artwork = probe('tools.tts.runtime.setupResponse', setup.validArtwork);
const ruleset = { id: 'r', name: 'Rules', slug: 'r' };
for (const value of [[], {}, null, false, 'x', [1], { bad: 1 }, [ruleset]]) {
  response('rulesets/test', { ruleset, slots: [], factions: value });
  response('catalogue', { rulesets: value, phases: [] });
  artwork({ files: value });
  artwork({ fileSnapshot: value });
  artwork({ draftReady: value });
}

const primary = { ruleset, factions: [ruleset], slots: [] };
response('catalogue', { rulesets: [ruleset], phases: {} });
response('rulesets/test', { ...primary, slots: {} });
response('rulesets/test', { ...primary, factions: {} }, true);
response('rulesets/test', { ...primary, board: { asset: ruleset, skins: {} } });
response('rulesets/test', {
  ...primary,
  board: { asset: ruleset, skins: [{ id: 'original', shading: 'color', front: null }] },
});
