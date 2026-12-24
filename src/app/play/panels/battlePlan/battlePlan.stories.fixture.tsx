import { emptyBattlePlan, isBattleLeader } from '@shared/play/battle';
import type { BattleFace, BattlePlan, BattlePlanInput, Disclosure } from '@shared/play/battle';
import {
  dialsFlat,
  dialsFree,
  flatStrength,
  kissSpice,
  spiceStrength,
  spiceStrengthChoices,
} from '@shared/play/battleDialing';
import type { TablePiece } from '@shared/play/model';
import { item } from '@shared/play/setupSupply';
import type { BattleDialing } from '@shared/rulesets/battleDialing';
import { IconAction } from '@ui/control/IconAction';
import { DarkSchemeIsland, darkSchemeIslandAttributes } from '@ui/surface/DarkSchemeIsland';
import { PinOff } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { useState } from 'react';

import { cardBack, factions, playingSnapshot } from '../../../routes/_app/play/product.stories.fixture';
import compassStyles from '../../compass/CompassControls.module.css';
import { PanelFrame } from '../../compass/PanelFrame';
import type { CompassPanel } from '../../compass/panels';
import { LedgerPlan } from './LedgerPlan';
import { ModeToggle } from './parts';
import { planLocks, planPieces, supportMatters } from './planView';
import type { BattlePlanViewProps } from './planView';
import '../../table/dune-play.css';

type Faction = (typeof factions)[number];
const factionBySlug = (slug: string) => factions.find((entry) => entry.slug === slug)!;

/* Battle values as each story faction's troop description states them; the catalogue copy carries no numbers. */
const FACE_VALUES: Readonly<Record<string, readonly Pick<BattleFace, 'strength' | 'supportedStrength'>[]>> = {
  'house-harkonnen': [{ strength: 0.5, supportedStrength: 1 }],
  emperor: [
    { strength: 0.5, supportedStrength: 1 },
    { strength: 1, supportedStrength: 2 },
  ],
  fremen: [
    { strength: 1, supportedStrength: 1 },
    { strength: 2, supportedStrength: 2 },
  ],
};

/* Factions whose troops cost nothing to dial: each face's support cost is 0. */
const FREE_SUPPORT = new Set(['fremen']);

function facesOf(faction: Faction): BattleFace[] {
  return faction.data.troops.map((troop, index) => ({
    id: `${faction.slug}-troop-${index}`,
    name: troop.name,
    image: troop.image,
    capable: true,
    supportCost: FREE_SUPPORT.has(faction.slug) ? 0 : 1,
    ...FACE_VALUES[faction.slug]![index]!,
  }));
}

/* Published Dreamrules Treachery fronts, pulled from production: a weapon of each kind, a defense and a Cheap Hero. */
const TREACHERY = [
  ['crysknife', 'Crysknife'],
  ['chaumas', 'Chaumas'],
  ['shield', 'Shield'],
  ['cheap-hero', 'Cheap Hero'],
] as const;

/** Treachery cards drawn into the hand, each a single card as the loose Snooper on the playing table is. */
function treacheryCards(): TablePiece[] {
  const loose = playingSnapshot('seat-2').table.pieces.find((entry) => entry.id === 'treachery-card-loose')!;
  return TREACHERY.map(([slug, name]) => ({
    ...loose,
    id: `treachery-${slug}`,
    label: name,
    items: [
      item(
        `treachery-${slug}-item`,
        name,
        new URL(`/play-fixtures/dreamrules/${slug}.jpg`, location.origin).href,
        cardBack(),
        'card-treachery',
        true,
        'Treachery'
      ),
    ],
  }));
}

export type Scenario =
  | 'fresh'
  | 'planned'
  | 'emperor'
  | 'fremen'
  | 'leaders'
  | 'ready'
  | 'countdown'
  | 'basic'
  | 'gf92'
  | 'gf92-free'
  | 'kiss';

/* The viewer's seat and faction per scenario, in the playing fixture's seat order. */
const SEATS: Partial<Record<Scenario, readonly [string, string]>> = {
  emperor: ['seat-3', 'emperor'],
  fremen: ['seat-5', 'fremen'],
  leaders: ['seat-5', 'fremen'],
  basic: ['seat-3', 'emperor'],
  gf92: ['seat-3', 'emperor'],
  'gf92-free': ['seat-5', 'fremen'],
  kiss: ['seat-3', 'emperor'],
};

/** The ruleset dialing each scenario's game counts with; the rest count as Advanced. */
const SCENARIO_DIALING: Partial<Record<Scenario, BattleDialing>> = {
  basic: 'basic',
  gf92: 'gf92',
  'gf92-free': 'gf92',
  kiss: 'kiss',
};

/**
 * The troops each full-strength scenario dials, by troop index, and the spice it spends.
 * Basic: three ordinary troops and a Sardaukar.
 * GF9 2.0: a dial of 6 with 4 spice for +2.
 * The Fremen troops cost nothing to dial, so their dial of 9 earns +3 free.
 * KISS: five troops, three of them paid.
 */
const FLAT_DIALS: Partial<Record<Scenario, { counts: number[]; spice: number }>> = {
  basic: { counts: [3, 1], spice: 0 },
  gf92: { counts: [4, 1], spice: 4 },
  'gf92-free': { counts: [5, 2], spice: 0 },
  kiss: { counts: [3, 2], spice: 0 },
};

type Harness = Omit<BattlePlanViewProps, 'onEdit' | 'onReorder' | 'onReady' | 'onDisclose'>;

/** The viewer's side of the story battle: Harkonnen against Atreides, or the Emperor or the Fremen in its place. */
export function scenario(name: Scenario): Harness {
  const emperor = name === 'emperor';
  const severalLeaders = name === 'leaders';
  const fremen = name === 'fremen' || severalLeaders;
  const [seat, slug] = SEATS[name] ?? ['seat-2', 'house-harkonnen'];
  const faction = factionBySlug(slug);
  /* The viewer's own hand from the playing fixture: leaders, alliance card and kept Traitors, and four Treachery cards drawn since. */
  const own = playingSnapshot(seat).hand!;
  const hand = [...own, ...treacheryCards()];
  const leaders = own.filter(isBattleLeader);
  const faces = facesOf(faction);
  const plan: BattlePlan = { ...emptyBattlePlan(faces, SCENARIO_DIALING[name]), pieces: [] };
  const leaderStrength = Object.fromEntries(
    leaders.map((leader) => [
      leader.id,
      Number(faction.data.leaders.find((entry) => entry.name === leader.label)?.strength ?? 0),
    ])
  );
  const troopLimit = Object.fromEntries(
    faction.data.troops.map((troop, index) => [faces[index]!.id, Number(troop.count)])
  );
  const harness: Harness = {
    plan,
    hand,
    balance: 10,
    stage: 'preparing',
    ready: false,
    canAct: true,
    opponent: { name: factionBySlug('house-atreides').data.name, ready: true },
    leaderStrength,
    troopLimit,
    wheelArt: {
      background: faction.data.background,
      troops: Object.fromEntries(
        faction.data.troops.map(({ image, star, hue, striped }, index) => [
          faces[index]!.id,
          { background: faction.data.background, image, star, hue, striped },
        ])
      ),
      descriptions: Object.fromEntries(
        faction.data.troops.map((troop, index) => [faces[index]!.id, troop.description])
      ),
    },
  };
  if (name === 'fresh') {
    return { ...harness, opponent: { ...harness.opponent!, ready: false } };
  }
  const flat = FLAT_DIALS[name];
  if (flat) {
    return simulate(harness, {
      leaderIds: [leaders[0]!.id],
      cardIds: ['treachery-crysknife'],
      troops: flat.counts.map((count, index) => ({ faceId: faces[index]!.id, undialed: count, dialed: 0 })),
      spice: flat.spice,
    });
  }
  const committed = simulate(harness, {
    /* The Fremen story with several leaders puts its two strongest in the plan. */
    leaderIds: severalLeaders ? [leaders[0]!.id, leaders[1]!.id] : [leaders[0]!.id],
    cardIds: fremen ? ['treachery-crysknife', 'treachery-shield'] : ['treachery-crysknife'],
    ...(emperor
      ? { mode: 'custom' as const }
      : fremen
        ? /* The Fremen dial for free: every troop counts at full strength and no spice is spent. */
          {
            troops: [
              { faceId: faces[0]!.id, undialed: 5, dialed: 0 },
              { faceId: faces[1]!.id, undialed: 2, dialed: 0 },
            ],
          }
        : { troops: [{ faceId: faces[0]!.id, undialed: 6, dialed: 0 }], spice: 4 }),
  });
  /* Switching to Custom starts the dial over, so the Emperor's troops are dialed after the switch. */
  const planned = emperor
    ? simulate(committed, {
        troops: [
          { faceId: faces[0]!.id, undialed: 2, dialed: 3 },
          { faceId: faces[1]!.id, undialed: 0, dialed: 2 },
        ],
      })
    : committed;
  if (name === 'ready' || name === 'countdown') {
    return {
      ...planned,
      ready: true,
      stage: name === 'countdown' ? 'countdown' : 'preparing',
      opponent: { ...planned.opponent!, ready: name === 'countdown' },
      plan: { ...planned.plan, disclosed: { leader: false, dial: false, cardIds: [planned.plan.cardIds[0]!] } },
    };
  }
  return planned;
}

/**
 * What the Worker makes of a plan edit, for the story: switching mode starts the dial over, Max supports as many troops as the spice reaches, Custom spends what its supported troops cost, and the committed pieces keep their places in the player's order.
 */
function simulate(state: Harness, patch: Partial<BattlePlanInput>): Harness {
  const before = state.plan;
  const input = { ...before, ...patch };
  const available = state.balance + before.spice;
  const counted = dialsFlat(before.dialing)
    ? flatDial(before, input, available)
    : supportedDial(before, input, available);
  const pool = planPieces(before, state.hand);
  const ids = [...input.leaderIds, ...input.cardIds];
  const plan: BattlePlan = {
    ...input,
    ...counted,
    pieces: ids.map((id) => pool.find((entry) => entry.id === id)!),
  };
  return {
    ...state,
    plan,
    balance: available - counted.spice,
    hand: pool,
  };
}

/** Basic, GF9 2.0 and KISS as the Worker counts them: every troop at full strength, then what spice buys or costs. */
function flatDial(before: BattlePlan, input: BattlePlan, available: number) {
  const troops = input.troops
    .map(({ faceId, undialed, dialed }) => ({ faceId, undialed: undialed + dialed, dialed: 0 }))
    .filter((troop) => troop.undialed > 0);
  const free = dialsFree(troops, before.faces);
  const dial = flatStrength(troops, before.faces);
  let spice = 0;
  if (before.dialing === 'gf92') {
    const choices = spiceStrengthChoices(dial, free).filter((choice) => choice <= available);
    spice = choices.findLast((choice) => choice <= input.spice) ?? 0;
  } else if (before.dialing === 'kiss') {
    spice = kissSpice(troops, before.faces);
  }
  const bonus = before.dialing === 'gf92' ? spiceStrength(dial, spice, free) : 0;
  return { mode: 'max' as const, troops, spice, strength: dial + bonus + input.adjustment };
}

/** Advanced spice dialing as the Worker counts it. */
function supportedDial(before: BattlePlan, input: BattlePlan, available: number) {
  const faces = new Map(before.faces.filter((face) => face.capable).map((face) => [face.id, face]));
  let troops = input.mode !== before.mode ? [] : input.troops.map((troop) => ({ ...troop }));
  let spice = input.mode !== before.mode ? 0 : input.spice;
  if (input.mode === 'custom') {
    spice = troops.reduce((total, troop) => total + troop.dialed * faces.get(troop.faceId)!.supportCost, 0);
  } else {
    let left = Math.min(spice, available);
    /* The best support per spice first, as the Worker's exact allocation finds for these faces. */
    const order = [...troops].sort((a, b) => gain(faces.get(b.faceId)!) - gain(faces.get(a.faceId)!));
    for (const troop of order) {
      const face = faces.get(troop.faceId)!;
      const total = troop.undialed + troop.dialed;
      troop.dialed = face.supportCost ? Math.min(total, Math.floor(left / face.supportCost)) : total;
      troop.undialed = total - troop.dialed;
      left -= troop.dialed * face.supportCost;
    }
    spice = Math.min(spice, available) - left;
    troops = troops.filter((troop) => troop.undialed + troop.dialed > 0);
  }
  const strength = troops.reduce((total, troop) => {
    const face = faces.get(troop.faceId)!;
    return total + troop.undialed * face.strength + troop.dialed * face.supportedStrength;
  }, input.adjustment);
  return { mode: input.mode, troops, spice, strength };
}

const gain = (face: BattleFace) => (face.supportedStrength - face.strength) / Math.max(face.supportCost, 0.0001);

function disclose(state: Harness, part: Disclosure, shown: boolean): Harness {
  const disclosed = { ...state.plan.disclosed };
  if (part.element === 'card') {
    disclosed.cardIds = shown
      ? [...disclosed.cardIds, part.cardId]
      : disclosed.cardIds.filter((id) => id !== part.cardId);
  } else {
    disclosed[part.element] = shown;
  }
  return { ...state, plan: { ...state.plan, disclosed } };
}

/** A piece moved in the player's order, as the Worker keeps it: the plan's leaders and cards follow that order too. */
function reorder(state: Harness, piece: TablePiece, before: string | null): Harness {
  const rest = planPieces(state.plan, state.hand).filter((entry) => entry.id !== piece.id);
  const at = before ? rest.findIndex((entry) => entry.id === before) : -1;
  rest.splice(at < 0 ? rest.length : at, 0, piece);
  const ids = rest.map((entry) => entry.id);
  const sorted = (chosen: readonly string[]) => chosen.toSorted((a, b) => ids.indexOf(a) - ids.indexOf(b));
  const { plan } = state;
  return {
    ...state,
    hand: rest,
    plan: { ...plan, leaderIds: sorted(plan.leaderIds), cardIds: sorted(plan.cardIds) },
  };
}

/** The Ledger, live: its intents change the story's own plan as the Worker would. */
export function PlanHarness({ initial, size }: { initial: Harness; size: SlotSize }) {
  const [state, setState] = useState(initial);
  return (
    <SlotFrame
      size={size}
      actions={
        /* Only Advanced supports troops one by one, so only its panel has the Custom toggle. */
        dialsFlat(state.plan.dialing) ? null : (
          <ModeToggle
            mode={state.plan.mode}
            disabled={planLocks(state).dialLocked}
            free={!supportMatters(state.plan)}
            onChange={(mode) => setState((before) => simulate(before, { mode }))}
          />
        )
      }
    >
      <LedgerPlan
        {...state}
        onEdit={(patch) => setState((before) => simulate(before, patch))}
        onReorder={(piece, before) => setState((state) => reorder(state, piece, before))}
        onReady={(ready) =>
          setState((before) => ({
            ...before,
            ready,
            stage: ready && before.opponent?.ready ? 'countdown' : 'preparing',
          }))
        }
        onDisclose={(part, shown) => setState((before) => disclose(before, part, shown))}
      />
    </SlotFrame>
  );
}

const BATTLE_PANEL: Omit<CompassPanel, 'content'> = {
  key: 'battle',
  label: 'Battle plan',
  group: 'Table',
  topic: 'battle',
  description: 'Your private plan for the battle on the table.',
  layout: 'fill',
  peek: true,
};

/* Room above the slot for the wheel's cards, which peek over the panel's top edge. */
const PEEK_ROOM = 60;

export type SlotSize = 'slot' | 'narrow' | 'wide' | 'tall';
const SLOT_SIZES: Readonly<Record<SlotSize, { width: string; height: string }>> = {
  /* The bottom-left pinned slot as the compass opens it on a laptop table. */
  slot: { width: '389px', height: '414px' },
  narrow: { width: '18rem', height: '28rem' },
  wide: { width: '30rem', height: '28rem' },
  tall: { width: '24rem', height: '34rem' },
};

/** The panel as a pinned slot shows it, alone on the table's ground: its real frame, title and (?) included. */
function SlotFrame({ size, actions, children }: { size: SlotSize; actions: ReactNode; children: ReactNode }) {
  const { width, height } = SLOT_SIZES[size];
  return (
    <DarkSchemeIsland>
      <div
        className="dune-play-shell"
        {...darkSchemeIslandAttributes}
        style={{ width: `calc(${width} + 24px)`, height: `calc(${height} + 24px + ${PEEK_ROOM}px)` }}
      >
        <div className={compassStyles.root} style={{ '--slot-width': width } as CSSProperties}>
          <PanelFrame
            entry={{ ...BATTLE_PANEL, content: children }}
            where="left"
            inert={false}
            style={{ height }}
            onSeat={() => undefined}
            onFaction={() => undefined}
            actions={
              <>
                {actions}
                <IconAction
                  label="Unpin"
                  tooltip="Unpin: it disappears"
                  intent="neutral"
                  emphasis="quiet"
                  size="1.9rem"
                  icon={<PinOff size={16} />}
                />
              </>
            }
          />
        </div>
      </div>
    </DarkSchemeIsland>
  );
}

export type { Harness };
