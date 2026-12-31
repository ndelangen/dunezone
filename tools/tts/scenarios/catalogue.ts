const phases = {
  storm: 'icon/storrm_standalone',
  'spice-blow': 'icon/spice-blow_standalone',
  'choam-charity': 'generic/choam',
  bidding: 'icon/bidding_standalone',
  revival: 'icon/revival_standalone',
  'shipment-and-movement': 'icon/shipment_disc',
  battle: 'icon/combat',
  'spice-collection': 'icon/collection_standalone',
  'mentat-pause': 'icon/mentat',
};

const back = '/published/cards/test/back.jpg';

function faction(name: string) {
  const slug = name.toLowerCase();
  return {
    id: slug.charAt(0).repeat(32),
    slug,
    familyId: name,
    name,
    variantName: 'Gold',
    published: true,
    linked: true,
    token: `/published/faction-tokens/${name}/token.jpg`,
  };
}

function definition({ name, token }: ReturnType<typeof faction>, seats: 2 | 6) {
  // Five leaders per seat leave six traitors in the deck after the opening deal.
  const leaders = Array.from({ length: seats === 6 ? 5 : 0 }, (_, i) => ({ memberId: name + i, name: name + i }));
  const prints = (role: 'leaders' | 'traitors') =>
    leaders.map(({ memberId }) => ({ memberId, front: `/published/${role}/${name}/${memberId}.jpg` }));
  const extraPhases =
    seats === 2 && name === 'Amber'
      ? [
          { id: 'guess', label: 'Forecast', type: 'prediction', before: 'forces', symbol: '/vector/icon/mentat.svg' },
          {
            id: 'vote',
            label: 'Vote',
            symbol: '/vector/icon/balance.svg',
            before: 'storm',
            priority: 1,
            allPlayersMustBeReady: true,
          },
        ]
      : [];
  const face = { side: 'front', name: 'Guard', strength: 0.5, supportedStrength: 1, supportCost: 1 };
  return {
    token,
    tokenBack: token,
    shieldRevision: 'd'.repeat(64),
    troops: [{ troopId: 't', front: '/published/faction-troops/v/t.jpg' }],
    data: {
      rules: { spiceCount: 3, treacheryCount: seats === 6 ? 1 : 0, startText: '' },
      leaders,
      extras: [],
      extraPhases,
      troops: [{ troopId: 't', name: 'Guards', count: 4, faces: [face] }],
      themeColor: '#775522',
    },
    ...(seats === 6 ? { cardbacks: { traitor: back }, leaders: prints('leaders'), traitors: prints('traitors') } : {}),
  };
}

function board() {
  return {
    id: 'b',
    slug: 'plain',
    name: 'Plain',
    front: '/published/boards/b/board.jpg',
    sectors: [
      [
        [0, 0],
        [1, 1],
      ],
    ],
    territories: [
      { name: 'Hill', type: 'rock', model: 'boards/b/0.obj', x: 0, z: 0 },
      { name: 'Valley', type: 'sand', model: 'boards/b/1.obj', x: 6, z: 0 },
    ],
    labels: [
      { name: 'Hill', key: 'hill', x: 0.5, y: 0.5 },
      { name: 'Valley', key: 'valley', x: 0.7, y: 0.5 },
    ],
    details: [
      {
        boundaries: [
          [
            [-3, -3],
            [3, -3],
            [3, 3],
            [-3, 3],
            [-3, -3],
          ],
        ],
        width: 0.02,
        decals: [],
      },
      {
        boundaries: [
          [
            [-2, -2],
            [2, -2],
            [0, 2],
            [-2, -2],
          ],
        ],
        width: 0.02,
        decals: [],
      },
    ],
  };
}

export function smokeCatalogue(seats: 2 | 6) {
  const ruleset = { id: 'r', slug: 'kiss', name: 'KISS', ready: true };
  const map = board();
  const { id, slug, name } = map;
  const skins =
    seats === 6
      ? []
      : [
          { id: 'custom', name: 'Test', front: '/published/custom-board-skins/x/skin.jpg?v=one' },
          { id: 'other', name: 'Other', front: '/published/custom-board-skins/y/skin.jpg' },
        ];
  const amber = faction('Amber');
  const playable = [amber, faction('Blue')];
  if (seats === 6) {
    playable.push(...['Coral', 'Dove', 'Ebony', 'Fern'].map(faction));
  }
  const factions =
    seats === 6
      ? playable
      : [
          ...playable,
          { ...amber, id: 'c'.repeat(32), slug: 'amber-silver', variantName: 'Silver' },
          { ...amber, id: 'd'.repeat(32), slug: 'jade', name: 'Jade', familyId: 'Jade', linked: false },
        ];
  // Single-card decks exercise the last draw without a physics-driven merge.
  const cards = {
    storm: { sectors: 5 },
    spice: { spiceBlow: { amount: 1, territories: ['valley', 'hill'], boardId: 'b', spots: [[276, 244]] } },
    treachery: {},
  };
  const decks = Object.entries(cards).map(([role, data]) => ({
    asset: { type: 'deck', slug: role, name: role },
    back,
    members: [
      {
        count: role === 'treachery' && seats === 6 ? 18 : 1,
        front: `/published/cards/test/${role}.jpg`,
        asset: { type: 'card-' + role, data },
      },
    ],
  }));
  const slots = decks.map(({ asset }) => ({ slot: asset.slug, asset }));
  return {
    catalogue: {
      rulesets: [ruleset],
      phases: Object.entries(phases).map(([key, icon]) => ({ id: key, label: key, symbol: `/vector/${icon}.svg` })),
    },
    'rulesets/r': { ruleset, board: { asset: { id, slug, name }, skins }, slots, battleDialing: 'advanced', factions },
    'boards/plain': map,
    'assets/token-disc/spice': { front: '/published/token-discs/s/spice.jpg' },
    ...Object.fromEntries(decks.map((deck) => ['assets/deck/' + deck.asset.slug, deck])),
    ...Object.fromEntries(playable.map((row) => ['factions/' + row.id, definition(row, seats)])),
  };
}

if (import.meta.main) {
  process.stdout.write(JSON.stringify(smokeCatalogue(2)));
}
