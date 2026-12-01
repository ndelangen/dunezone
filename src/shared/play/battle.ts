import { z } from 'zod';

import type { AuthoredFace, AuthoredTroop } from '../factions/troopBattle';
import { troopBattleFaces } from '../factions/troopBattle';
import { battleDialingSchema, DEFAULT_BATTLE_DIALING } from '../rulesets/battleDialing';
import type { BattleDialing } from '../rulesets/battleDialing';
import { actionKindGuard } from './actionKinds';
import { isDiscoveryToken } from './discoveryToken';
import { isFactionToken } from './factionToken';
import {
  hiddenZoneSpotSchema,
  storedPieceSchema,
  tableCountSchema as count,
  tableIdSchema as id,
  tablePieceSchema,
  tablePositionSchema,
} from './schema';

export const BATTLE_COUNTDOWN_MS = 5000;
const battleSideSchema = z.union([z.literal(0), z.literal(1)]);
const battleOutcomeSchema = z.enum(['left', 'none', 'right']);
export const battleFaceSchema = z.object({
  id,
  name: z.string(),
  capable: z.boolean().default(true),
  strength: z.number(),
  supportedStrength: z.number(),
  supportCost: count.default(1),
  image: z.string().optional(),
});
export type BattleFace = z.infer<typeof battleFaceSchema>;
/* `dialed` counts the spice-supported troops and `undialed` the unsupported ones; in the rulebook's sense both are dialed. */
const troopDeclarationSchema = z.strictObject({ faceId: id, undialed: count, dialed: count });
const battlePlanInputSchema = z.strictObject({
  mode: z.enum(['max', 'custom']),
  troops: z.array(troopDeclarationSchema),
  spice: count,
  adjustment: z.number(),
  /* Usually one leader, but a faction may commit several where its rules or a card allow it. */
  leaderIds: z.array(id),
  cardIds: z.array(id),
});
/**
 * Plans stored or sent before a plan could hold several leaders name one `leaderId`;
 * they read as a list of that one, so saved games, replayed history and pages opened before the change keep working.
 */
function withLeaderList(value: unknown) {
  if (typeof value !== 'object' || value === null || !('leaderId' in value) || 'leaderIds' in value) {
    return value;
  }
  const { leaderId, ...rest } = value as { leaderId: unknown };
  return { ...rest, leaderIds: leaderId ? [leaderId] : [] };
}
/** The parts of a plan its faction shows everyone before the reveal; each stays fixed while it is shown. */
const disclosedSchema = z.object({
  leader: z.boolean().default(false),
  dial: z.boolean().default(false),
  cardIds: z.array(id).default([]),
});
const battlePlanShape = battlePlanInputSchema.extend({
  strength: z.number(),
  pieces: z.array(tablePieceSchema),
  faces: z.array(battleFaceSchema),
  /* How the game's ruleset counts the dial; plans from before rulesets chose read as Advanced, as they were counted. */
  dialing: battleDialingSchema.default(DEFAULT_BATTLE_DIALING),
  disclosed: disclosedSchema.default({ leader: false, dial: false, cardIds: [] }),
});
/* Read through withLeaderList too, so a table a browser cached before the change still decodes. */
export const battlePlanSchema = z.preprocess(withLeaderList, battlePlanShape);
export const storedBattlePlanSchema = z.preprocess(
  withLeaderList,
  battlePlanShape.extend({ pieces: z.array(storedPieceSchema) })
);
export type BattlePlanInput = z.infer<typeof battlePlanInputSchema>;
export type BattlePlan = z.infer<typeof battlePlanSchema>;
export type StoredBattlePlan = z.infer<typeof storedBattlePlanSchema>;
const publicSideSchema = z.object({ factionId: id, ready: z.boolean(), choice: battleOutcomeSchema.nullable() });
/** What everyone sees of a side's plan before the reveal: only the parts its faction chose to show. */
const disclosedPlanSchema = z.preprocess(
  /* A view a browser cached before a plan could hold several leaders shows one `leader`: it reads as a list of that one. */
  (value) => {
    if (typeof value !== 'object' || value === null || !('leader' in value) || 'leaders' in value) {
      return value;
    }
    const { leader, ...rest } = value as { leader: unknown };
    return leader ? { ...rest, leaders: [leader] } : rest;
  },
  z.object({
    leaders: z.array(tablePieceSchema).optional(),
    cards: z.array(tablePieceSchema),
    /* Only the dial's number: which troops and how much spice back it stay secret until the reveal. */
    dial: z.object({ strength: z.number() }).optional(),
  })
);
export type DisclosedPlan = z.infer<typeof disclosedPlanSchema>;
const disclosureSchema = z.discriminatedUnion('element', [
  z.strictObject({ element: z.literal('leader') }),
  z.strictObject({ element: z.literal('dial') }),
  z.strictObject({ element: z.literal('card'), cardId: id }),
]);
export type Disclosure = z.infer<typeof disclosureSchema>;
const battleBase = {
  id,
  anchor: tablePositionSchema,
  /* The name of the territory under the battle marker, which the game reads from its board; a marker off every territory reads "Marked territory". */
  territory: z.string(),
  /* That territory's id on the board, which its highlight draws; absent off every territory. */
  territoryId: z.string().optional(),
  stage: z.enum(['preparing', 'countdown', 'revealed']),
  sides: z.tuple([publicSideSchema.nullable(), publicSideSchema.nullable()]),
  deadline: count.nullable(),
};
export const publicBattleSchema = z.object({
  ...battleBase,
  revealed: z.tuple([battlePlanSchema, battlePlanSchema]).optional(),
  disclosed: z.tuple([disclosedPlanSchema.nullable(), disclosedPlanSchema.nullable()]).optional(),
});
export const battleResultSchema = z.object({
  id,
  anchor: tablePositionSchema,
  territory: z.string(),
  factions: z.tuple([id, id]),
  plans: z.tuple([battlePlanSchema, battlePlanSchema]),
  outcome: battleOutcomeSchema,
  revision: count,
});
export const storedBattleResultSchema = battleResultSchema.extend({
  plans: z.tuple([storedBattlePlanSchema, storedBattlePlanSchema]),
});
export type PublicBattle = z.infer<typeof publicBattleSchema>;
export const battleActionSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('battle-start'), anchor: tablePositionSchema }),
  z.strictObject({ kind: z.literal('battle-claim'), battleId: id, side: battleSideSchema }),
  z.strictObject({
    kind: z.literal('battle-plan'),
    battleId: id,
    plan: z.preprocess(withLeaderList, battlePlanInputSchema),
  }),
  z.strictObject({ kind: z.literal('battle-ready'), battleId: id, ready: z.boolean() }),
  z.strictObject({
    kind: z.literal('battle-disclose'),
    battleId: id,
    disclosure: disclosureSchema,
    shown: z.boolean(),
  }),
  z.strictObject({ kind: z.literal('battle-cancel'), battleId: id }),
  z.strictObject({ kind: z.literal('battle-outcome'), battleId: id, outcome: battleOutcomeSchema }),
  z.strictObject({ kind: z.literal('hand-take'), pieceId: id }),
  z.strictObject({ kind: z.literal('hand-play'), pieceId: id, position: tablePositionSchema }),
  /* Moves a piece in hand to a spot in its faction's hidden zone, or back to the plain inventory with null. */
  z.strictObject({ kind: z.literal('hand-zone'), pieceId: id, at: hiddenZoneSpotSchema.nullable() }),
  /* Moves a piece of the plain hand to just before another, or to the end with null: the order the player reads it in. */
  z.strictObject({ kind: z.literal('hand-order'), pieceId: id, before: id.nullable() }),
]);
export type BattleAction = z.infer<typeof battleActionSchema>;
export const isBattleAction = actionKindGuard(battleActionSchema);

/** The hosted fixture's houses have no catalogue definition; a real game reads its captured faction's faces instead. */
export function fixtureBattleFaces(factionId: string): BattleFace[] {
  return [
    {
      id: `${factionId}-front`,
      name: 'Troops',
      capable: true,
      strength: 0.5,
      supportedStrength: 1,
      supportCost: 1,
      image: `/vector/troop/${factionId}.svg`,
    },
  ];
}

type CapturedFace = AuthoredFace & { image: string };

/**
 * The battle faces a captured faction definition supplies to its battle plans: every face that can fight and has authored values.
 * A face that cannot fight has no section, and a face missing its values stays out rather than borrowing any, which the capture's verdict names.
 */
export function capturedBattleFaces(troops: readonly AuthoredTroop<CapturedFace>[]): BattleFace[] {
  return troopBattleFaces(troops).flatMap(({ id, face, capable, values }) =>
    capable && values ? [{ id, name: face.name, capable: true, ...values, image: face.image }] : []
  );
}

export function emptyBattlePlan(
  faces: BattleFace[],
  dialing: BattleDialing = DEFAULT_BATTLE_DIALING
): StoredBattlePlan {
  return {
    mode: 'max',
    troops: [],
    spice: 0,
    adjustment: 0,
    leaderIds: [],
    cardIds: [],
    strength: 0,
    pieces: [],
    faces,
    dialing,
    disclosed: { leader: false, dial: false, cardIds: [] },
  };
}

/** Only Treachery cards go into a battle plan: Traitor, Alliance, prediction, Spice and every other card stays out. */
export function isBattleCard(piece: z.infer<typeof tablePieceSchema>): boolean {
  const artwork = piece.items[0]?.artwork;
  if (
    piece.kind !== 'card' ||
    piece.items.length !== 1 ||
    artwork?.prediction ||
    piece.stackKey?.startsWith('prediction:')
  ) {
    return false;
  }
  const type = artwork?.type;
  /* A card without a published face counts by the deck it was dealt from. */
  return type ? type === 'card-treachery' : piece.stackKey === 'cards:treachery';
}

/** Published leader and disc tokens can fight; physical troops and faction tokens stay out of leader selection. */
export function isBattleLeader(piece: z.infer<typeof tablePieceSchema>): boolean {
  return (
    piece.kind === 'force' &&
    !isFactionToken(piece) &&
    /* A Discovery token is no leader, though it is published as a disc token. */
    !isDiscoveryToken(piece) &&
    piece.items.every((item) => item.artwork?.type === 'token-disc' || item.artwork?.type === 'token-leader')
  );
}
