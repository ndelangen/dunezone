import { expect, test } from 'vite-plus/test';

import { PLANET, TROOP, TROOP_MODIFIER } from '../../src/shared/assetIds';
import { assetPublishingFaction } from '../../src/shared/factions/fixtures/assetPublishingFaction';
import { ttsFaction } from './tts-data';

const first = { id: 'a', name: 'First', slug: 'first' };
const faction = {
  faction: first,
  data: assetPublishingFaction,
  token: null,
  tokenBack: null,
  cardbacks: { traitor: null, alliance: null },
  leaders: [],
  troops: [],
  traitors: [],
  alliance: null,
};

async function factionKit(data: unknown) {
  const result = await ttsFaction(async () => ({ ...faction, data }), first.id);
  if (!result?.data) {
    throw new Error('Expected a faction kit.');
  }
  return { ...result, data: result.data };
}

test('a troop with an unpublished back stays distinguishable from a one-sided troop', async () => {
  const [troop] = faction.data.troops;
  const back = { name: 'Reverse', description: 'Flipped', image: troop!.image };
  const data = {
    ...faction.data,
    troops: [{ ...troop, combat: undefined, back }],
    extras: [{ type: 'deck', slug: 'supplies' }],
  };
  const result = await factionKit(data);
  expect(result.data.troops).toEqual([
    {
      troopId: troop!.troopId,
      name: troop!.name,
      count: troop!.count,
      vector: '/obj/troop/atreides.obj',
      star: null,
      hasBack: true,
      faces: [],
    },
  ]);
  expect(result.data.extras).toEqual(data.extras);
  expect(result.data.preferredColors).toEqual(data.colors);
  expect(result.data).not.toHaveProperty('colors');
  expect(result.data.extraPhases).toEqual([]);
  expect(result.data.planets).toEqual([]);
  expect(result.data.leaders[0]).not.toHaveProperty('image');
  expect(result.data.rules).not.toHaveProperty('advantages');
  expect(result.emblemObj).toBe('/obj/emblem/atreides.obj');
});

test('faction planets stay in authored order and match troop references after trimming', async () => {
  const [troop] = faction.data.troops;
  const planet = [
    {
      name: ' Meridian ',
      image: '/image/planet/engineered-legacies/meridian-foundry.png',
      description: 'First',
      private: 'omit',
    },
    { name: 'Second', image: '/image/planet/01.png', description: '**Home**' },
  ];
  const troops = [
    { ...troop, planet: 'Meridian ' },
    { ...troop, planet: 'Second' },
    { ...troop, planet: ' ' },
  ];
  const result = await factionKit({ ...faction.data, planet, troops });
  expect(result.data.planets).toEqual([
    { name: 'Meridian', image: '/image/planet/engineered-legacies/meridian-foundry.png', description: 'First' },
    { name: 'Second', image: '/image/planet/01.png', description: '**Home**' },
  ]);
  expect(result.data).not.toHaveProperty('planet');
  expect(result.data.troops.map((row) => row.planet)).toEqual(['Meridian', 'Second', undefined]);
});

test('an unnamed planet keeps its curated artwork but a missing name field or empty placeholder is skipped', async () => {
  const unnamed = { name: '', image: '/image/planet/03.png', description: '' };
  const planet = [
    { image: unnamed.image },
    { name: null, image: unnamed.image },
    unnamed,
    { name: '   ', image: 'https://example.org/world.png' },
    { name: '', description: 'No artwork' },
  ];
  const result = await factionKit({ ...faction.data, planet });
  expect(result.data.planets).toEqual([unnamed]);
});

test('named legacy planets keep their text but cannot direct TTS to external or unknown media', async () => {
  const images = [
    'https://example.org/world.png',
    '/image/planet/../other.png',
    '/image/planet/unlisted.png',
    undefined,
  ];
  const planet = images.map((image, i) => ({ name: 'Planet ' + i, image, description: 'Lore' }));
  const result = await factionKit({ ...faction.data, planet });
  expect(result.data.planets).toEqual(planet.map((row) => ({ ...row, image: null })));
});

test('the full curated planet catalogue is available to homebrew factions', async () => {
  const planet = PLANET.options.map((image, i) => ({ name: 'Planet ' + i, image, description: '' }));
  const result = await factionKit({ ...faction.data, planet });
  expect(result.data.planets).toEqual(planet);
});

test('reserve plates use each published troop front even when it differs from the emblem and reverse', async () => {
  const [troop] = faction.data.troops;
  const back = { name: 'Reverse', description: '', image: troop!.image };
  const troops = TROOP.options.map((image) => ({ ...troop, image, back }));
  const result = await factionKit({ ...faction.data, troops });
  expect(result.data.troops.map(({ vector }) => vector)).toEqual(
    TROOP.options.map((path) => path.replace('/vector/', '/obj/').replace('.svg', '.obj'))
  );
});

test('a missing or unknown troop vector leaves the reserve playable without a relief', async () => {
  const images = [
    undefined,
    '/vector/troop/unknown.svg',
    '/vector/troop/../icon/eye.svg',
    '/vector/emblem/atreides.svg',
  ];
  const troops = images.map((image) => ({ ...faction.data.troops[0], image, vector: '/obj/troop/injected.obj' }));
  const result = await factionKit({ ...faction.data, troops });
  expect(result.data.troops.map(({ vector }) => vector)).toEqual([null, null, null, null]);
});

test('reserve plates distinguish elite troops sharing the regular silhouette by their front star and hue', async () => {
  const [troop] = faction.data.troops;
  const image = '/vector/troop/fremen.svg';
  const hue = '#cC121a';
  const back = { name: 'Reverse', description: '', image, star: '/vector/troop_modifier/star-left.svg', hue };
  const troops = [
    { ...troop, image, back, hue },
    ...TROOP_MODIFIER.options.map((star) => ({ ...troop, image, star, hue })),
    { ...troop, image, star: '/vector/troop_modifier/star-right.svg', hue: 'invalid' },
    { ...troop, image, star: '/vector/troop_modifier/../../icon/eye.svg', hue },
  ];
  const result = await factionKit({ ...faction.data, troops });
  expect(result.data.troops.map(({ vector, star, hue }) => [vector, star, hue])).toEqual([
    ['/obj/troop/fremen.obj', null, undefined],
    ['/obj/troop/fremen.obj', '/obj/troop_modifier/star-left-red.obj', hue],
    ['/obj/troop/fremen.obj', '/obj/troop_modifier/star-left.obj', hue],
    ['/obj/troop/fremen.obj', '/obj/troop_modifier/star-right-red.obj', hue],
    ['/obj/troop/fremen.obj', '/obj/troop_modifier/star-right.obj', hue],
    ['/obj/troop/fremen.obj', '/obj/troop_modifier/star-right.obj', undefined],
    ['/obj/troop/fremen.obj', null, undefined],
  ]);
});

test('the battle wheel uses each capable side and preserves explicit free support', async () => {
  const [troop] = faction.data.troops;
  const combat = { strength: 0.5, supportedStrength: 1 };
  const back = { name: 'Elite', image: troop!.image, description: '', combat: { ...combat, supportCost: 0 } };
  const data = {
    ...faction.data,
    troops: [
      { ...troop, combat, capable: true, back },
      { ...troop, combat, capable: false },
    ],
  };
  const result = await factionKit(data);
  expect(result.data.troops.map(({ faces }) => faces)).toEqual([
    [
      { side: 'front', name: troop!.name, ...combat, supportCost: 1 },
      { side: 'back', name: 'Elite', ...combat, supportCost: 0 },
    ],
    [],
  ]);
});

test('the kit carries the opening treachery deal, hand limit and tracker permission', async () => {
  const deal = { treacheryCount: 0, handLimit: 7, treacheryTracker: true };
  const rules = { ...faction.data.rules, ...deal };
  const result = await factionKit({ ...faction.data, rules });
  expect(result.data.rules).toEqual({
    spiceCount: rules.spiceCount,
    startText: rules.startText,
    revivalText: rules.revivalText,
    ...deal,
  });
});

test('valid setup and turn phases survive an invalid declaration and a duplicate ID', async () => {
  const setup = {
    id: 'prediction',
    type: 'prediction',
    title: 'Predict a winner',
    before: 'traitors',
    symbol: '/vector/icon/fate.svg',
  };
  const turn = {
    ...setup,
    id: 'trade',
    type: 'instruction',
    before: 'bidding',
    title: 'Trade',
    priority: -3,
    symbol: '/vector/icon/arrakis-city.svg',
  };
  const extraPhases = [
    setup,
    { ...turn, symbol: 'https://example.org/foreign.svg' },
    { ...turn, instructions: 'Trade with a neighbour.' },
    { ...turn, title: 'Repeat' },
  ];
  const data = { ...faction.data, extraPhases };
  const result = await factionKit(data);
  expect(result.data.extraPhases).toEqual([
    {
      id: setup.id,
      type: setup.type,
      allPlayersMustBeReady: false,
      label: setup.title,
      before: setup.before,
      priority: 10,
      symbol: setup.symbol,
    },
    {
      id: turn.id,
      type: turn.type,
      allPlayersMustBeReady: false,
      label: turn.title,
      before: turn.before,
      priority: turn.priority,
      symbol: '/vector/icon/city.svg',
      instructions: 'Trade with a neighbour.',
    },
  ]);
});

test.each(['/vector/emblem/choam.svg', '/vector/generic/choam.svg', '/vector/generic/chaom.svg'])(
  'the CHOAM symbol supplies a mesh for %s',
  async (emblem) => {
    const data = { ...faction.data, emblem };
    const result = await factionKit(data);
    expect(result.data.emblem).toBe('/vector/generic/choam.svg');
    expect(result.emblemObj).toBe('/obj/generic/choam.obj');
    expect(result.data.troops[0]?.hasBack).toBe(false);
    expect(result.data.extras).toEqual([]);
  }
);

test.each([
  ['guildeyes', 'guild-eyes'],
  ['matres', 'honored-matres'],
  ['mortal', 'draconis-combine'],
  ['flauqre', 'great-house-emblem'],
  ['orbsword', 'sword-and-atom'],
  ['8472', 'species-8472'],
  ['bluks', 'united-earth-federation'],
])('the legacy %s emblem and its OBJ use the same artwork', async (legacy, current) => {
  const data = { ...faction.data, emblem: `/vector/generic/${legacy}.svg` };
  const result = await factionKit(data);
  expect(result.data.emblem).toBe(`/vector/generic/${current}.svg`);
  expect(result.emblemObj).toBe(`/obj/generic/${current}.obj`);
});

test('a missing faction definition cannot supply a kit', async () => {
  expect(await ttsFaction(async () => ({ ...faction, data: null }), first.id)).toBeNull();
});
