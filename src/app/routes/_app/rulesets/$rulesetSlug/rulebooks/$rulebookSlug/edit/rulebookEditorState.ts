import { normalizeFormattedText as normalizeFormattedTextUncached } from '@shared/formattedText';
import { rulebookBattleSideSchema, rulebookBattleDialogueSchema } from '@shared/rulebooks/battleStep';
import {
  isRulebookCollectionBlock,
  canonicalRulebookCoverControlValues,
  assetExplainerItemSchema,
  findRulebookItem,
  rulebookItemCollection,
  rulebookItemCollectionKeys,
  rulebookItemCollections,
  rulebookAssetExplainerColorSchema,
  rulebookAssetExplainerTargetSchema,
  rulebookAnchorSchema,
  rulebookContentsV1OverProvenPagesSchema,
  rulebookContentsV1Schema,
  rulebookCoverControlValuesDraftSchema,
  rulebookDraftEntitySchemas,
  rulebookLayoutCatalogue,
  rulebookListIconSchema,
  rulebookPageV1Schema,
} from '@shared/rulebooks/contents';
import type {
  RulebookBlockDraft,
  RulebookBlockRegionKey,
  RulebookContentsDraftV1,
  RulebookContentsV1,
  RulebookItemCollection,
  RulebookPageDraft,
  RulebookPageV1,
} from '@shared/rulebooks/contents';
import {
  rulebookHeadingIconSchema,
  rulebookIllustrationSizeSchema,
  rulebookTextReferencesSchema,
} from '@shared/rulebooks/contents';
import {
  rulebookBoardSceneSchema,
  rulebookPieceMovementSchema,
  rulebookBattleExampleSchema,
} from '@shared/rulebooks/illustratedScenes';
import { DEFAULT_RULEBOOK_SETTINGS, rulebookSettingsSchema } from '@shared/rulebooks/settings';
import type { RulebookSettings } from '@shared/rulebooks/settings';
import { rulebookCardSourceReferenceSchema, rulebookSourceReferenceSchema } from '@shared/rulebooks/sources';
import { userImageSourceUrlSchema } from '@shared/user-images/contract';
import { graphemeSegments } from 'unicode-segmenter/grapheme';
import { z } from 'zod';

import { compareCanonicalText, planAtomicPlacementBatch } from './rulebookPlacement';

type SavedRulebookRevision = {
  readonly revision: string;
  readonly contents: RulebookContentsV1;
  readonly settings?: RulebookSettings;
};

const entityIdSchema = z.string().min(1);
const pageRefSchema = z.strictObject({ kind: z.literal('page'), pageId: entityIdSchema });
const blockRefSchema = z.strictObject({
  kind: z.literal('block'),
  pageId: entityIdSchema,
  blockId: entityIdSchema,
});
const itemRefSchema = z.strictObject({
  kind: z.literal('item'),
  pageId: entityIdSchema,
  blockId: entityIdSchema,
  itemId: entityIdSchema,
});
const entityRefSchema = z.discriminatedUnion('kind', [pageRefSchema, blockRefSchema, itemRefSchema]);
type RulebookEntityRef = z.infer<typeof entityRefSchema>;

const blockRegionKeys = rulebookLayoutCatalogue.flatMap(({ regions }) =>
  regions.filter((region) => region.kind === 'block').map(({ key }) => key)
) as [RulebookBlockRegionKey, ...RulebookBlockRegionKey[]];
const orderedContainerSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('page-order') }),
  z.strictObject({
    kind: z.literal('block-region'),
    pageId: entityIdSchema,
    regionKey: z.enum(blockRegionKeys),
  }),
  /* A Block may own several collections, and a Credits group owns one; an absent `collection` is the Block's own `itemOrder`. */
  z.strictObject({
    kind: z.literal('item-order'),
    pageId: entityIdSchema,
    blockId: entityIdSchema,
    collection: z.enum(rulebookItemCollectionKeys).optional(),
    ownerItemId: entityIdSchema.optional(),
  }),
]);
type RulebookOrderedContainerRef = z.infer<typeof orderedContainerSchema>;

const placementSchema = z.strictObject({
  container: orderedContainerSchema,
  afterId: entityIdSchema.nullable(),
  beforeId: entityIdSchema.nullable(),
});
type RulebookPlacement = z.infer<typeof placementSchema>;

const newEntitySchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('page'), page: rulebookDraftEntitySchemas.page }),
  z.strictObject({ kind: z.literal('block'), pageId: entityIdSchema, block: rulebookDraftEntitySchemas.block }),
  z.strictObject({
    kind: z.literal('item'),
    pageId: entityIdSchema,
    blockId: entityIdSchema,
    collection: z.enum(rulebookItemCollectionKeys).optional(),
    ownerItemId: entityIdSchema.optional(),
    item: rulebookDraftEntitySchemas.item,
  }),
]);
type RulebookNewEntity = z.infer<typeof newEntitySchema>;

type RulebookDraftSubtree = RulebookNewEntity;

const createIntentSchema = z.strictObject({
  kind: z.literal('create'),
  entity: newEntitySchema,
  placement: placementSchema,
});
type RulebookCreateIntent = z.infer<typeof createIntentSchema>;

const deleteIntentSchema = z.strictObject({
  kind: z.literal('delete'),
  root: entityRefSchema,
  deletedRefs: z.array(entityRefSchema),
});
type RulebookDeleteIntent = z.infer<typeof deleteIntentSchema>;

const setIntentSchema = z.union([
  z.strictObject({
    kind: z.literal('set'),
    target: itemRefSchema,
    field: z.literal('icon'),
    value: rulebookListIconSchema.optional(),
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.literal('list-start'),
    value: z.number().int().positive().optional(),
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.literal('board-id'),
    value: rulebookBoardSceneSchema.shape.boardId,
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.literal('board-size'),
    value: rulebookBoardSceneSchema.shape.size,
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.literal('board-routes'),
    value: rulebookBoardSceneSchema.shape.routes,
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.literal('board-viewport'),
    value: rulebookBoardSceneSchema.shape.viewport,
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.literal('board-storm'),
    value: rulebookBoardSceneSchema.shape.storm,
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.literal('board-players'),
    value: rulebookBoardSceneSchema.shape.players,
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.literal('board-troops'),
    value: rulebookBoardSceneSchema.shape.troops,
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.literal('board-highlights'),
    value: rulebookBoardSceneSchema.shape.highlights,
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.literal('board-annotations'),
    value: rulebookBoardSceneSchema.shape.annotations,
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.literal('movement-left'),
    value: rulebookPieceMovementSchema.shape.left,
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.literal('movement-right'),
    value: rulebookPieceMovementSchema.shape.right,
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.literal('movement-direction'),
    value: rulebookPieceMovementSchema.shape.direction,
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.literal('movement-board'),
    value: rulebookPieceMovementSchema.shape.board,
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.literal('movement-notes'),
    value: rulebookPieceMovementSchema.shape.notes,
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.literal('comparison-first'),
    value: rulebookBattleExampleSchema,
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.literal('comparison-second'),
    value: rulebookBattleExampleSchema,
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.enum(['battle-left', 'battle-right']),
    value: rulebookBattleSideSchema,
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.literal('battle-dialogue'),
    value: rulebookBattleDialogueSchema.optional(),
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.literal('show-side-labels'),
    value: z.boolean().optional(),
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.enum(['step', 'outcome']),
    value: z.string().optional(),
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: pageRefSchema,
    field: z.literal('heading-icon'),
    value: rulebookHeadingIconSchema.optional(),
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.literal('image-side'),
    value: z.enum(['left', 'right']).optional(),
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.literal('text-flow'),
    value: z.enum(['beside', 'wrap']).optional(),
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.literal('size'),
    value: rulebookIllustrationSizeSchema.optional(),
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.literal('references'),
    value: rulebookTextReferencesSchema.optional(),
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.literal('numbering'),
    value: z.enum(['automatic', 'custom']),
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.literal('color-mode'),
    value: z.enum(['automatic', 'manual']),
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.literal('sector-lines'),
    value: z.literal(true).optional(),
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: itemRefSchema,
    field: z.literal('label'),
    value: assetExplainerItemSchema.shape.label,
  }),
  z.strictObject({ kind: z.literal('set'), target: itemRefSchema, field: z.literal('label'), value: z.string() }),
  z.strictObject({ kind: z.literal('set'), target: itemRefSchema, field: z.literal('heading'), value: z.string() }),
  z.strictObject({
    kind: z.literal('set'),
    target: itemRefSchema,
    field: z.literal('role'),
    value: z.string().optional(),
  }),
  z.strictObject({ kind: z.literal('set'), target: blockRefSchema, field: z.literal('note'), value: z.string() }),
  /* A cell is one concern of its row, named by its column, so two authors filling different cells of one row do not collide. */
  z.strictObject({
    kind: z.literal('set'),
    target: itemRefSchema,
    field: z.templateLiteral(['cell:', z.string().min(1)]),
    value: z.string(),
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: itemRefSchema,
    field: z.literal('color'),
    value: z.string().optional(),
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: itemRefSchema,
    field: z.literal('target'),
    value: rulebookAssetExplainerTargetSchema,
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.literal('source'),
    value: rulebookSourceReferenceSchema.optional(),
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: itemRefSchema,
    field: z.literal('source'),
    value: rulebookSourceReferenceSchema.optional(),
  }),
  z.strictObject({ kind: z.literal('set'), target: blockRefSchema, field: z.literal('caption'), value: z.string() }),
  z.strictObject({
    kind: z.literal('set'),
    target: itemRefSchema,
    field: z.literal('caption'),
    value: z.string().optional(),
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: z.union([itemRefSchema, blockRefSchema]),
    field: z.literal('quantity'),
    value: z.number().int().nonnegative().optional(),
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.literal('introduction'),
    value: z.string(),
  }),
  z.strictObject({ kind: z.literal('set'), target: pageRefSchema, field: z.literal('anchor'), value: z.string() }),
  z.strictObject({ kind: z.literal('set'), target: pageRefSchema, field: z.literal('title'), value: z.string() }),
  z.strictObject({
    kind: z.literal('set'),
    target: pageRefSchema,
    field: z.literal('control-values'),
    value: z.record(z.string(), z.unknown()),
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.literal('anchor'),
    value: z.string().optional(),
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.literal('title'),
    value: z.string().optional(),
  }),
  z.strictObject({ kind: z.literal('set'), target: blockRefSchema, field: z.literal('text'), value: z.string() }),
  z.strictObject({ kind: z.literal('set'), target: itemRefSchema, field: z.literal('text'), value: z.string() }),
  z.strictObject({
    kind: z.literal('set'),
    target: pageRefSchema,
    field: z.literal('show-heading'),
    value: z.boolean(),
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.literal('flipped'),
    value: z.boolean(),
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.enum(['name', 'faction-id', 'attribution', 'topic', 'featured-item-id']),
    value: z.string().optional(),
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.enum(['question', 'answer']),
    value: z.string(),
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.literal('style'),
    value: z.enum(['bulleted', 'numbered']),
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: blockRefSchema,
    field: z.literal('variant'),
    value: z.enum(['note', 'example', 'quotation', 'compact', 'gallery', 'featured-member', 'fan']),
  }),
  z.strictObject({
    kind: z.literal('set'),
    target: itemRefSchema,
    field: z.literal('name'),
    value: z.string().optional(),
  }),
]);
type RulebookSetIntent = z.infer<typeof setIntentSchema>;
type RulebookFieldName = RulebookSetIntent['field'];

const placeIntentSchema = z.strictObject({
  kind: z.literal('place'),
  target: entityRefSchema,
  original: placementSchema,
  destination: placementSchema,
});
type RulebookPlaceIntent = z.infer<typeof placeIntentSchema>;

const restoreIntentSchema = z.strictObject({
  kind: z.literal('restore'),
  root: entityRefSchema,
  snapshot: newEntitySchema,
  placement: placementSchema,
});
type RulebookRestoreIntent = z.infer<typeof restoreIntentSchema>;

const rulebookEditPatchV1Schema = z.strictObject({
  schemaVersion: z.literal(1),
  baselineRevision: z.string().min(1),
  creates: z.array(createIntentSchema),
  deletes: z.array(deleteIntentSchema),
  sets: z.array(setIntentSchema),
  placements: z.array(placeIntentSchema),
  restorations: z.array(restoreIntentSchema),
});

type RulebookEditPatchV1 = z.infer<typeof rulebookEditPatchV1Schema>;

type RulebookFieldDiagnostic = {
  readonly target?: RulebookEntityRef;
  readonly field?: RulebookFieldName | 'structure';
  readonly code: string;
  readonly message: string;
  readonly line?: number;
  readonly column?: number;
  readonly offset?: number;
};

type RulebookIncompatibilityBase = {
  readonly id: string;
  readonly dependencyFingerprint: string;
};

type RulebookFieldIncompatibility = RulebookIncompatibilityBase & {
  readonly kind: 'field';
  readonly target: RulebookEntityRef;
  readonly field: RulebookFieldName;
  readonly baselineValue?: unknown;
  readonly latestValue?: unknown;
  readonly localValue?: unknown;
  readonly combinedText?: string;
};

type RulebookAnchorIncompatibility = RulebookIncompatibilityBase & {
  readonly kind: 'anchor';
  readonly target: RulebookEntityRef;
  readonly value: string;
  readonly collidesWith: RulebookEntityRef;
  readonly suggestedValue: string;
};

type RulebookPlacementIncompatibility = RulebookIncompatibilityBase & {
  readonly kind: 'placement';
  readonly target: RulebookEntityRef;
  readonly baseline?: RulebookPlacement;
  readonly latest?: RulebookPlacement;
  readonly local: RulebookPlacement;
  readonly reason: 'competing-move' | 'missing-neighbor' | 'cross-container-neighbor';
};

type RulebookOrderingIncompatibility = RulebookIncompatibilityBase & {
  readonly kind: 'collection-order';
  readonly container: RulebookOrderedContainerRef;
  readonly latestOrder: readonly string[];
  readonly localOrder: readonly string[];
};

type RulebookDeletionIncompatibility = RulebookIncompatibilityBase & {
  readonly kind: 'deletion';
  readonly direction: 'saved-deletion' | 'local-deletion';
  readonly root: RulebookEntityRef;
  readonly affectedRefs: readonly RulebookEntityRef[];
  readonly localRestorations?: readonly RulebookRestoreIntent[];
};

type RulebookIncompatibility =
  | RulebookFieldIncompatibility
  | RulebookAnchorIncompatibility
  | RulebookPlacementIncompatibility
  | RulebookOrderingIncompatibility
  | RulebookDeletionIncompatibility;

type RulebookResolutionOutcome =
  | { readonly kind: 'anchor'; readonly value?: string }
  | { readonly kind: 'text'; readonly value: string }
  | {
      readonly kind: 'field-value';
      readonly value: Exclude<RulebookSetIntent, { field: 'control-values' }>['value'];
    }
  | { readonly kind: 'control-values'; readonly value: Readonly<Record<string, unknown>> }
  | { readonly kind: 'placement'; readonly destination: RulebookPlacement }
  | {
      readonly kind: 'collection-order';
      readonly container: RulebookOrderedContainerRef;
      readonly orderedIds: readonly string[];
    }
  | { readonly kind: 'accept-saved-deletion' }
  | { readonly kind: 'restore-local-subtree' }
  | { readonly kind: 'keep-local-deletion' }
  | { readonly kind: 'accept-latest-subtree' };

export function rulebookFieldResolution(
  difference: Pick<RulebookFieldIncompatibility, 'target' | 'field'>,
  value: unknown
): RulebookResolutionOutcome {
  const intent = setIntentSchema.parse({ kind: 'set', target: difference.target, field: difference.field, value });
  if (intent.field === 'control-values') {
    return { kind: 'control-values', value: intent.value };
  }
  if (intent.field === 'anchor') {
    return { kind: 'anchor', value: intent.value };
  }
  return { kind: 'field-value', value: intent.value };
}

type RulebookResolutionApproval = {
  readonly incompatibilityId: string;
  readonly dependencyFingerprint: string;
  readonly outcome: RulebookResolutionOutcome;
};

type RulebookEditorReadyResult = {
  readonly status: 'ready';
  readonly settings: RulebookSettings;
  readonly settingsConflict: boolean;
  readonly hasLocalChanges: boolean;
  readonly draft: RulebookContentsDraftV1;
  readonly comparisonDraft: RulebookContentsDraftV1;
  readonly latest: SavedRulebookRevision;
  readonly diagnostics: readonly RulebookFieldDiagnostic[];
  readonly saveCandidate?: RulebookContentsV1;
  readonly incompatibilities: readonly RulebookIncompatibility[];
  readonly resolutionLedger: readonly RulebookResolutionApproval[];
  readonly rebasedPatch: RulebookEditPatchV1;
  readonly canSave: boolean;
  readonly isSaving: boolean;
  readonly saveRequest?: {
    readonly expectedRevision: string;
    readonly settings: RulebookSettings;
    readonly contents: RulebookContentsV1;
  };
  readonly operationError?: string;
};

type RulebookEditorUnsupportedResult = {
  readonly status: 'unsupported';
  readonly received: unknown;
  readonly message: string;
  readonly canSave: false;
  readonly isSaving: false;
};

export type RulebookEditorResult = RulebookEditorReadyResult | RulebookEditorUnsupportedResult;

type RulebookEditorAction =
  | RulebookCreateIntent
  | Omit<RulebookDeleteIntent, 'deletedRefs'>
  | Omit<RulebookPlaceIntent, 'original'>
  | { readonly kind: 'replace-draft'; readonly draft: RulebookContentsDraftV1; readonly settings?: RulebookSettings }
  | { readonly kind: 'discard-draft' }
  | { readonly kind: 'replace-settings'; readonly settings: RulebookSettings }
  | { readonly kind: 'resolve-settings'; readonly choice: 'local' | 'saved' }
  | { readonly kind: 'receive-latest'; readonly latest: SavedRulebookRevision }
  | { readonly kind: 'resolve'; readonly approval: RulebookResolutionApproval }
  | { readonly kind: 'begin-save' }
  | { readonly kind: 'save-succeeded'; readonly saved: SavedRulebookRevision }
  | { readonly kind: 'save-failed'; readonly message: string }
  | { readonly kind: 'save-stale'; readonly latest: SavedRulebookRevision };

export type RulebookEditorStateManager = {
  readonly result: RulebookEditorResult;
  replacementIssue(contents: RulebookContentsDraftV1): string | undefined;
  dispatch(action: RulebookEditorAction): RulebookEditorResult;
};

type ReadyState = {
  settings: RulebookSettings;
  settingsBaseline: RulebookSettings;
  baseline: SavedRulebookRevision;
  latest: SavedRulebookRevision;
  draft: RulebookContentsDraftV1;
  patch: RulebookEditPatchV1;
  ledger: RulebookResolutionApproval[];
  knownPageLayouts: Record<
    string,
    { layoutId: string; controlRegionKeys: string[]; blockRegionKeys: string[]; arrangement?: string }
  >;
  isSaving: boolean;
  saveInFlight?: {
    revision: string;
    settings: RulebookSettings;
    contents: RulebookContentsV1;
  };
  operationError?: string;
};

function pageControlRegionKeys(page: RulebookPageDraft) {
  if (page.layoutId === 'cover') {
    return rulebookLayoutCatalogue
      .find((layout) => layout.id === 'cover')!
      .regions.map((region) => region.key)
      .sort(compareCanonicalText);
  }
  return Object.keys(page.controlValues).sort(compareCanonicalText);
}

function pageLayoutMemory(contents: RulebookContentsDraftV1): ReadyState['knownPageLayouts'] {
  return Object.fromEntries(
    Object.values(contents.pagesById).map((page) => [
      page.id,
      {
        layoutId: page.layoutId,
        arrangement:
          page.layoutId === 'wide-narrow'
            ? page.controlValues.widePosition
            : page.layoutId === 'band-columns'
              ? page.controlValues.bandPosition
              : undefined,
        controlRegionKeys: pageControlRegionKeys(page),
        blockRegionKeys: Object.keys(page.blockOrderByRegion).sort(compareCanonicalText),
      },
    ])
  );
}

function rememberPageLayouts(state: ReadyState, contents: RulebookContentsDraftV1): void {
  state.knownPageLayouts = { ...state.knownPageLayouts, ...pageLayoutMemory(contents) };
}

function immutableLayoutError(
  knownLayouts: ReadyState['knownPageLayouts'],
  contents: RulebookContentsDraftV1
): string | undefined {
  for (const page of Object.values(contents.pagesById)) {
    const known = knownLayouts[page.id];
    const arrangement =
      page.layoutId === 'wide-narrow'
        ? page.controlValues.widePosition
        : page.layoutId === 'band-columns'
          ? page.controlValues.bandPosition
          : undefined;
    if (known && known.arrangement !== arrangement) {
      return 'A Page arrangement cannot change after creation';
    }
    const controlRegionKeys = pageControlRegionKeys(page);
    const blockRegionKeys = Object.keys(page.blockOrderByRegion).sort(compareCanonicalText);
    if (
      known &&
      (known.layoutId !== page.layoutId ||
        known.controlRegionKeys.join('\u0000') !== controlRegionKeys.join('\u0000') ||
        known.blockRegionKeys.join('\u0000') !== blockRegionKeys.join('\u0000'))
    ) {
      return `Page ${page.id} cannot change its issued layout or region shape`;
    }
  }
  return undefined;
}

type FieldRecord = {
  target: RulebookEntityRef;
  field: RulebookFieldName;
  value?: unknown;
};

type PlacementRequest = {
  target: RulebookEntityRef;
  destination: RulebookPlacement;
};

type PlacementBatchFailure =
  | {
      kind: 'placement';
      request: PlacementRequest;
      reason: RulebookPlacementIncompatibility['reason'];
    }
  | {
      kind: 'cycle';
      container: RulebookOrderedContainerRef;
      requests: readonly PlacementRequest[];
    };

type Reconciliation = {
  autoDraft: RulebookContentsDraftV1;
  comparisonDraft: RulebookContentsDraftV1;
  incompatibilities: RulebookIncompatibility[];
  validLedger: RulebookResolutionApproval[];
  allResolved: boolean;
  restoredRoots: RulebookEntityRef[];
  reviewedDeletions: RulebookDeleteIntent[];
};

const clone = <Value>(value: Value): Value => structuredClone(value);

const publishedObjects = new WeakSet<object>();

/* Published values cannot be mutated by callers, and an unchanged subtree only needs freezing once. */
function publish<Value>(value: Value): Value {
  if (value !== null && typeof value === 'object' && !publishedObjects.has(value)) {
    for (const child of Object.values(value)) {
      publish(child);
    }
    Object.freeze(value);
    publishedObjects.add(value);
  }
  return value;
}

/*
 * A keystroke changes one string, and every other string in the draft is normalised again on the same dispatch.
 * The normalisation is a pure function of its input and its result is never mutated, so a bounded memo turns the untouched strings into lookups.
 */
const normalizedTexts = new Map<string, ReturnType<typeof normalizeFormattedTextUncached>>();
const normalizedTextsLimit = 4096;

function normalizeFormattedText(value: string): ReturnType<typeof normalizeFormattedTextUncached> {
  const known = normalizedTexts.get(value);
  if (known) {
    return known;
  }
  if (normalizedTexts.size >= normalizedTextsLimit) {
    normalizedTexts.clear();
  }
  const normalized = normalizeFormattedTextUncached(value);
  normalizedTexts.set(value, normalized);
  return normalized;
}

function entityRefKey(ref: RulebookEntityRef): string {
  switch (ref.kind) {
    case 'page':
      return `page:${ref.pageId}`;
    case 'block':
      return `block:${ref.pageId}:${ref.blockId}`;
    case 'item':
      return `item:${ref.pageId}:${ref.blockId}:${ref.itemId}`;
  }
  throw new Error('Unreachable');
}

function entityId(ref: RulebookEntityRef): string {
  return ref.kind === 'page' ? ref.pageId : ref.kind === 'block' ? ref.blockId : ref.itemId;
}

function sameRef(left: RulebookEntityRef, right: RulebookEntityRef): boolean {
  return entityRefKey(left) === entityRefKey(right);
}

function containerKey(container: RulebookOrderedContainerRef): string {
  switch (container.kind) {
    case 'page-order':
      return 'page-order';
    case 'block-region':
      return `block-region:${container.pageId}:${container.regionKey}`;
    case 'item-order':
      return `item-order:${container.pageId}:${container.blockId}:${container.collection ?? ''}:${container.ownerItemId ?? ''}`;
  }
  throw new Error('Unreachable');
}

function sameContainer(left: RulebookOrderedContainerRef, right: RulebookOrderedContainerRef): boolean {
  return containerKey(left) === containerKey(right);
}

function samePlacement(left: RulebookPlacement | undefined, right: RulebookPlacement | undefined): boolean {
  return (
    left !== undefined &&
    right !== undefined &&
    sameContainer(left.container, right.container) &&
    left.afterId === right.afterId &&
    left.beforeId === right.beforeId
  );
}

function stableFingerprint(value: unknown): string {
  return JSON.stringify(value, (_key, item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return item;
    }
    return Object.fromEntries(Object.entries(item).sort(([left], [right]) => compareCanonicalText(left, right)));
  });
}

function blockRegionEntries(page: RulebookPageDraft): Array<[RulebookBlockRegionKey, string[]]> {
  return Object.entries(page.blockOrderByRegion) as Array<[RulebookBlockRegionKey, string[]]>;
}

function blockForRef(
  contents: RulebookContentsDraftV1,
  ref: Pick<Extract<RulebookEntityRef, { kind: 'block' | 'item' }>, 'pageId' | 'blockId'>
) {
  return contents.pagesById[ref.pageId]?.blocksById[ref.blockId];
}

function allBlockEntries(contents: RulebookContentsDraftV1) {
  return Object.values(contents.pagesById).flatMap((page) =>
    Object.values(page.blocksById).map((block) => ({ pageId: page.id, block }))
  );
}

function allEntityRefs(contents: RulebookContentsDraftV1): RulebookEntityRef[] {
  const refs: RulebookEntityRef[] = Object.keys(contents.pagesById).map((pageId) => ({ kind: 'page', pageId }));
  for (const { pageId, block } of allBlockEntries(contents)) {
    refs.push({ kind: 'block', pageId, blockId: block.id });
    for (const collection of rulebookItemCollections(block)) {
      refs.push(
        ...Object.keys(collection.byId).map((itemId) => ({ kind: 'item' as const, pageId, blockId: block.id, itemId }))
      );
    }
  }
  return refs.sort((left, right) => compareCanonicalText(entityRefKey(left), entityRefKey(right)));
}

function entityExists(contents: RulebookContentsDraftV1, ref: RulebookEntityRef): boolean {
  switch (ref.kind) {
    case 'page':
      return contents.pagesById[ref.pageId] !== undefined;
    case 'block':
      return blockForRef(contents, ref) !== undefined;
    case 'item':
      return findRulebookItem(blockForRef(contents, ref), ref.itemId) !== undefined;
  }
  throw new Error('Unreachable');
}

function getOrder(contents: RulebookContentsDraftV1, container: RulebookOrderedContainerRef): string[] | undefined {
  switch (container.kind) {
    case 'page-order':
      return contents.pageOrder;
    case 'block-region': {
      const page = contents.pagesById[container.pageId];
      if (!page || !(container.regionKey in page.blockOrderByRegion)) {
        return undefined;
      }
      return (page.blockOrderByRegion as Record<string, string[]>)[container.regionKey];
    }
    case 'item-order':
      return rulebookItemCollection(blockForRef(contents, container), container)?.order;
  }
  throw new Error('Unreachable');
}

function allContainers(contents: RulebookContentsDraftV1): RulebookOrderedContainerRef[] {
  const containers: RulebookOrderedContainerRef[] = [{ kind: 'page-order' }];
  for (const page of Object.values(contents.pagesById)) {
    for (const [regionKey] of blockRegionEntries(page)) {
      containers.push({ kind: 'block-region', pageId: page.id, regionKey });
    }
    for (const block of Object.values(page.blocksById)) {
      for (const collection of rulebookItemCollections(block)) {
        containers.push(itemContainer(page.id, block.id, collection));
      }
    }
  }
  return containers;
}

function itemContainer(
  pageId: string,
  blockId: string,
  collection: Pick<RulebookItemCollection, 'collection' | 'ownerItemId'>
): Extract<RulebookOrderedContainerRef, { kind: 'item-order' }> {
  return {
    kind: 'item-order',
    pageId,
    blockId,
    ...(collection.collection === undefined ? {} : { collection: collection.collection }),
    ...(collection.ownerItemId === undefined ? {} : { ownerItemId: collection.ownerItemId }),
  };
}

/**
 * An item moves within the collection that holds it, so a placement into a sibling collection of the same Block is refused.
 * An item that is not there yet is judged by ref alone: a restore resolves its gap before the snapshot puts the item back.
 */
function containerHolds(
  contents: RulebookContentsDraftV1,
  container: RulebookOrderedContainerRef,
  target: RulebookEntityRef
): boolean {
  if (!containerAccepts(container, target)) {
    return false;
  }
  if (container.kind !== 'item-order' || target.kind !== 'item') {
    return true;
  }
  const located = findRulebookItem(blockForRef(contents, target), target.itemId);
  return (
    located === undefined ||
    ((located.collection.collection ?? null) === (container.collection ?? null) &&
      (located.collection.ownerItemId ?? null) === (container.ownerItemId ?? null))
  );
}

function targetForContainer(container: RulebookOrderedContainerRef, id: string): RulebookEntityRef {
  switch (container.kind) {
    case 'page-order':
      return { kind: 'page', pageId: id };
    case 'block-region':
      return { kind: 'block', pageId: container.pageId, blockId: id };
    case 'item-order':
      return { kind: 'item', pageId: container.pageId, blockId: container.blockId, itemId: id };
  }
  throw new Error('Unreachable');
}

function containerAccepts(container: RulebookOrderedContainerRef, target: RulebookEntityRef): boolean {
  return (
    (container.kind === 'page-order' && target.kind === 'page') ||
    (container.kind === 'block-region' && target.kind === 'block' && container.pageId === target.pageId) ||
    (container.kind === 'item-order' &&
      target.kind === 'item' &&
      container.pageId === target.pageId &&
      container.blockId === target.blockId)
  );
}

function placementInOrder(
  container: RulebookOrderedContainerRef,
  order: readonly string[],
  index: number
): RulebookPlacement {
  return {
    container: clone(container),
    afterId: order[index - 1] ?? null,
    beforeId: order[index + 1] ?? null,
  };
}

function findPlacement(contents: RulebookContentsDraftV1, target: RulebookEntityRef): RulebookPlacement | undefined {
  for (const container of allContainers(contents)) {
    if (!containerAccepts(container, target)) {
      continue;
    }
    const order = getOrder(contents, container);
    const index = order?.indexOf(entityId(target)) ?? -1;
    if (order && index >= 0) {
      return placementInOrder(container, order, index);
    }
  }
  return undefined;
}

function parentRef(contents: RulebookContentsDraftV1, ref: RulebookEntityRef): RulebookEntityRef | undefined {
  const placement = findPlacement(contents, ref);
  if (!placement) {
    return undefined;
  }
  if (placement.container.kind === 'block-region') {
    return { kind: 'page', pageId: placement.container.pageId };
  }
  if (placement.container.kind === 'item-order') {
    const { pageId, blockId, ownerItemId } = placement.container;
    return ownerItemId === undefined
      ? { kind: 'block', pageId, blockId }
      : { kind: 'item', pageId, blockId, itemId: ownerItemId };
  }
  return undefined;
}

function ownedClosure(contents: RulebookContentsDraftV1, root: RulebookEntityRef): RulebookEntityRef[] {
  if (!entityExists(contents, root)) {
    return [];
  }
  if (root.kind === 'item') {
    const owned = rulebookItemCollection(blockForRef(contents, root), {
      collection: 'contributors',
      ownerItemId: root.itemId,
    });
    return [
      root,
      ...(owned?.order ?? []).map((itemId) => ({
        kind: 'item' as const,
        pageId: root.pageId,
        blockId: root.blockId,
        itemId,
      })),
    ];
  }
  if (root.kind === 'block') {
    const block = blockForRef(contents, root)!;
    return [
      root,
      ...rulebookItemCollections(block).flatMap((collection) =>
        collection.order.map((itemId) => ({ kind: 'item' as const, pageId: root.pageId, blockId: block.id, itemId }))
      ),
    ];
  }

  const page = contents.pagesById[root.pageId]!;
  const blockIds = blockRegionEntries(page).flatMap(([, ids]) => ids);
  return [root, ...blockIds.flatMap((blockId) => ownedClosure(contents, { kind: 'block', pageId: page.id, blockId }))];
}

function reviewedDeletionSet(
  contents: RulebookContentsDraftV1,
  reviewedRefs: readonly RulebookEntityRef[]
): RulebookEntityRef[] {
  const result = new Map<string, RulebookEntityRef>();
  const queue = reviewedRefs.filter((ref) => entityExists(contents, ref));
  while (queue.length > 0) {
    const ref = queue.shift()!;
    const key = entityRefKey(ref);
    if (result.has(key)) {
      continue;
    }
    result.set(key, ref);
    for (const descendant of ownedClosure(contents, ref)) {
      if (!result.has(entityRefKey(descendant))) {
        queue.push(descendant);
      }
    }
  }
  return [...result.values()].sort((left, right) => compareCanonicalText(entityRefKey(left), entityRefKey(right)));
}

function snapshotSubtree(contents: RulebookContentsDraftV1, root: RulebookEntityRef): RulebookDraftSubtree {
  if (root.kind === 'page') {
    const page = contents.pagesById[root.pageId];
    if (!page) {
      throw new Error(`Page ${root.pageId} does not exist`);
    }
    return { kind: 'page', page: clone(page) };
  }
  if (root.kind === 'block') {
    const block = blockForRef(contents, root);
    if (!block) {
      throw new Error(`Block ${root.blockId} does not exist`);
    }
    return { kind: 'block', pageId: root.pageId, block: clone(block) };
  }
  const located = findRulebookItem(blockForRef(contents, root), root.itemId);
  if (!located) {
    throw new Error(`Repeated item ${root.itemId} does not exist in Block ${root.blockId}`);
  }
  return {
    kind: 'item',
    pageId: root.pageId,
    blockId: root.blockId,
    ...collectionIdentity(located.collection),
    item: clone(located.item),
  };
}

function collectionIdentity(collection: Pick<RulebookItemCollection, 'collection' | 'ownerItemId'>) {
  return {
    ...(collection.collection === undefined ? {} : { collection: collection.collection }),
    ...(collection.ownerItemId === undefined ? {} : { ownerItemId: collection.ownerItemId }),
  };
}

function snapshotRefs(snapshot: RulebookDraftSubtree): RulebookEntityRef[] {
  if (snapshot.kind === 'item') {
    const itemRef = (itemId: string) => ({
      kind: 'item' as const,
      pageId: snapshot.pageId,
      blockId: snapshot.blockId,
      itemId,
    });
    return [
      itemRef(snapshot.item.id),
      ...('contributorOrder' in snapshot.item ? snapshot.item.contributorOrder.map(itemRef) : []),
    ];
  }
  if (snapshot.kind === 'block') {
    const root = { kind: 'block' as const, pageId: snapshot.pageId, blockId: snapshot.block.id };
    return [
      root,
      ...rulebookItemCollections(snapshot.block).flatMap((collection) =>
        collection.order.map((itemId) => ({
          kind: 'item' as const,
          pageId: snapshot.pageId,
          blockId: snapshot.block.id,
          itemId,
        }))
      ),
    ];
  }
  const root = { kind: 'page' as const, pageId: snapshot.page.id };
  const blocks = Object.values(snapshot.page.blocksById).flatMap((block) =>
    snapshotRefs({ kind: 'block', pageId: snapshot.page.id, block })
  );
  return [root, ...blocks];
}

function restorationIntentsForAffectedRefs(
  contents: RulebookContentsDraftV1,
  affectedRefs: readonly RulebookEntityRef[]
): RulebookRestoreIntent[] {
  const survivingRefs = affectedRefs.filter((ref) => entityExists(contents, ref));
  const survivingKeys = new Set(survivingRefs.map(entityRefKey));
  const depth = (ref: RulebookEntityRef) =>
    ref.kind === 'page' ? 0 : ref.kind === 'block' ? 1 : parentRef(contents, ref)?.kind === 'item' ? 3 : 2;
  return survivingRefs
    .filter((ref) => {
      const parent = parentRef(contents, ref);
      return !parent || !survivingKeys.has(entityRefKey(parent));
    })
    .sort((left, right) => depth(left) - depth(right) || compareCanonicalText(entityRefKey(left), entityRefKey(right)))
    .map((root) => ({
      kind: 'restore',
      root,
      snapshot: snapshotSubtree(contents, root),
      placement: findPlacement(contents, root)!,
    }));
}

function removeFromPlacements(contents: RulebookContentsDraftV1, refs: readonly RulebookEntityRef[]): void {
  const pageIds = new Set(refs.filter((ref) => ref.kind === 'page').map((ref) => ref.pageId));
  const blockKeys = new Set(refs.filter((ref) => ref.kind === 'block').map((ref) => `${ref.pageId}:${ref.blockId}`));
  const itemKeys = new Set(
    refs.filter((ref) => ref.kind === 'item').map((ref) => `${ref.pageId}:${ref.blockId}:${ref.itemId}`)
  );
  contents.pageOrder = contents.pageOrder.filter((id) => !pageIds.has(id));
  for (const page of Object.values(contents.pagesById)) {
    for (const [regionKey, order] of blockRegionEntries(page)) {
      (page.blockOrderByRegion as Record<string, string[]>)[regionKey] = order.filter(
        (id) => !blockKeys.has(`${page.id}:${id}`)
      );
    }
    for (const block of Object.values(page.blocksById)) {
      for (const collection of rulebookItemCollections(block)) {
        const kept = collection.order.filter((id) => !itemKeys.has(`${page.id}:${block.id}:${id}`));
        collection.order.splice(0, collection.order.length, ...kept);
      }
    }
  }
}

function deleteExact(contents: RulebookContentsDraftV1, refs: readonly RulebookEntityRef[]): void {
  removeFromPlacements(contents, refs);
  for (const ref of [...refs].sort((left, right) => compareCanonicalText(entityRefKey(right), entityRefKey(left)))) {
    if (ref.kind === 'item') {
      const block = blockForRef(contents, ref);
      const located = findRulebookItem(block, ref.itemId);
      if (located) {
        delete located.collection.byId[ref.itemId];
      }
      if (block?.kind === 'card-group' && block.featuredItemId === ref.itemId) {
        block.featuredItemId = undefined;
      }
      /* A deleted column takes its cells with it and nothing else, the way a deleted member takes its featured choice. */
      if (block?.kind === 'reference-table' && located?.collection.collection === 'columns') {
        for (const row of Object.values(block.rowsById)) {
          delete row.cellsByColumnId[ref.itemId];
        }
      }
    } else if (ref.kind === 'block') {
      delete contents.pagesById[ref.pageId]?.blocksById[ref.blockId];
    } else {
      delete contents.pagesById[ref.pageId];
    }
  }
}

function addEntityData(contents: RulebookContentsDraftV1, entity: RulebookNewEntity): RulebookEntityRef {
  if (entity.kind === 'page') {
    if (contents.pagesById[entity.page.id]) {
      throw new Error(`Page ${entity.page.id} already exists`);
    }
    if (
      blockRegionEntries(entity.page).some(([, ids]) => ids.length > 0) ||
      Object.keys(entity.page.blocksById).length > 0
    ) {
      throw new Error('A new Page must start with empty Block regions');
    }
    contents.pagesById[entity.page.id] = clone(entity.page);
    return { kind: 'page', pageId: entity.page.id };
  }
  if (entity.kind === 'block') {
    const page = contents.pagesById[entity.pageId];
    if (!page) {
      throw new Error(`Page ${entity.pageId} cannot own a new Block`);
    }
    if (page.blocksById[entity.block.id]) {
      throw new Error(`Block ${entity.block.id} already exists`);
    }
    if (
      rulebookItemCollections(entity.block).some(
        (collection) => collection.order.length > 0 || Object.keys(collection.byId).length > 0
      )
    ) {
      throw new Error('A new collection Block must start with no items');
    }
    page.blocksById[entity.block.id] = clone(entity.block);
    return { kind: 'block', pageId: entity.pageId, blockId: entity.block.id };
  }

  const block = blockForRef(contents, entity);
  const collection = rulebookItemCollection(block, entity);
  if (!collection) {
    throw new Error(`Block ${entity.blockId} cannot own repeated items`);
  }
  if (findRulebookItem(block, entity.item.id)) {
    throw new Error(`Repeated item ${entity.item.id} already exists`);
  }
  if ('contributorOrder' in entity.item && entity.item.contributorOrder.length > 0) {
    throw new Error('A new credit group must start with no contributors');
  }
  collection.byId[entity.item.id] = clone(entity.item);
  return { kind: 'item', pageId: entity.pageId, blockId: entity.blockId, itemId: entity.item.id };
}

function restoreSnapshot(
  contents: RulebookContentsDraftV1,
  snapshot: RulebookDraftSubtree,
  placement: RulebookPlacement
): void {
  let root: RulebookEntityRef;
  if (snapshot.kind === 'page') {
    if (contents.pagesById[snapshot.page.id]) {
      throw new Error(`Page ${snapshot.page.id} already exists`);
    }
    contents.pagesById[snapshot.page.id] = clone(snapshot.page);
    root = { kind: 'page', pageId: snapshot.page.id };
  } else if (snapshot.kind === 'block') {
    const page = contents.pagesById[snapshot.pageId];
    if (!page) {
      throw new Error(`Page ${snapshot.pageId} cannot restore a Block`);
    }
    if (page.blocksById[snapshot.block.id]) {
      throw new Error(`Block ${snapshot.block.id} already exists`);
    }
    page.blocksById[snapshot.block.id] = clone(snapshot.block);
    root = { kind: 'block', pageId: snapshot.pageId, blockId: snapshot.block.id };
  } else {
    const collection = rulebookItemCollection(blockForRef(contents, snapshot), snapshot);
    if (!collection) {
      throw new Error(`Block ${snapshot.blockId} cannot restore repeated items`);
    }
    collection.byId[snapshot.item.id] = clone(snapshot.item);
    root = {
      kind: 'item',
      pageId: snapshot.pageId,
      blockId: snapshot.blockId,
      itemId: snapshot.item.id,
    };
  }
  const failures = applyPlacementBatch(contents, [{ target: root, destination: placement }]);
  if (failures.length > 0) {
    throw new Error('The restored subtree placement is no longer valid');
  }
}

function setPageField(
  page: RulebookContentsDraftV1['pagesById'][string],
  field: RulebookFieldName,
  value: unknown
): void {
  if (field === 'anchor' && typeof value === 'string') {
    page.anchor = value;
    return;
  }
  if (field === 'title' && typeof value === 'string') {
    page.title = value;
    return;
  }
  if (field === 'heading-icon') {
    page.headingIcon = rulebookHeadingIconSchema.optional().parse(value);
    return;
  }
  if (field === 'show-heading' && typeof value === 'boolean') {
    page.showHeading = value;
    return;
  }
  if (field === 'control-values' && value !== null && typeof value === 'object' && !Array.isArray(value)) {
    const parsed = rulebookDraftEntitySchemas.page.safeParse({ ...page, controlValues: value });
    if (parsed.success) {
      if (
        (page.layoutId === 'wide-narrow' &&
          parsed.data.layoutId === 'wide-narrow' &&
          page.controlValues.widePosition !== parsed.data.controlValues.widePosition) ||
        (page.layoutId === 'band-columns' &&
          parsed.data.layoutId === 'band-columns' &&
          page.controlValues.bandPosition !== parsed.data.controlValues.bandPosition)
      ) {
        throw new Error('A Page arrangement cannot change after creation');
      }
      Object.assign(page, { controlValues: clone(parsed.data.controlValues) });
      return;
    }
  }
  throw new Error('That field does not belong to this Page layout');
}

function setBoardSceneField(
  block: Extract<RulebookBlockDraft, { kind: 'board-scene' }>,
  field: RulebookFieldName,
  value: unknown
): boolean {
  switch (field) {
    case 'board-id':
      block.boardId = rulebookBoardSceneSchema.shape.boardId.parse(value);
      return true;
    case 'board-size':
      block.size = rulebookBoardSceneSchema.shape.size.parse(value);
      return true;
    case 'board-routes':
      block.routes = rulebookBoardSceneSchema.shape.routes.parse(value);
      return true;
    case 'board-viewport':
      block.viewport = rulebookBoardSceneSchema.shape.viewport.parse(value);
      return true;
    case 'board-storm':
      block.storm = rulebookBoardSceneSchema.shape.storm.parse(value);
      return true;
    case 'board-players':
      block.players = rulebookBoardSceneSchema.shape.players.parse(value);
      return true;
    case 'board-troops':
      block.troops = rulebookBoardSceneSchema.shape.troops.parse(value);
      return true;
    case 'board-highlights':
      block.highlights = rulebookBoardSceneSchema.shape.highlights.parse(value);
      return true;
    case 'board-annotations':
      block.annotations = rulebookBoardSceneSchema.shape.annotations.parse(value);
      return true;
    default:
      return false;
  }
}

function setBlockField(block: RulebookBlockDraft, field: RulebookFieldName, value: unknown): void {
  const optionalText = typeof value === 'string' ? value : undefined;
  if (block.kind === 'board-scene' && setBoardSceneField(block, field, value)) {
    return;
  }
  if (block.kind === 'piece-movement' || block.kind === 'piece-transfer') {
    if (field === 'movement-left') {
      block.left = rulebookPieceMovementSchema.shape.left.parse(value);
      return;
    }
    if (field === 'movement-right') {
      block.right = rulebookPieceMovementSchema.shape.right.parse(value);
      return;
    }
    if (field === 'movement-direction') {
      block.direction = rulebookPieceMovementSchema.shape.direction.parse(value);
      return;
    }
  }
  if (block.kind === 'piece-movement') {
    if (field === 'movement-board') {
      block.board = rulebookPieceMovementSchema.shape.board.parse(value);
      return;
    }
    if (field === 'movement-notes') {
      block.notes = rulebookPieceMovementSchema.shape.notes.parse(value);
      return;
    }
    if (field === 'step' && typeof value === 'string') {
      block.step = value;
      return;
    }
    if (field === 'outcome') {
      block.outcome = optionalText;
      return;
    }
  }
  if (block.kind === 'battle-comparison' && (field === 'comparison-first' || field === 'comparison-second')) {
    block.examples[field === 'comparison-first' ? 0 : 1] = rulebookBattleExampleSchema.parse(value);
    return;
  }
  if (
    (block.kind === 'battle-plans' || block.kind === 'battle-step') &&
    (field === 'battle-left' || field === 'battle-right')
  ) {
    block[field === 'battle-left' ? 'left' : 'right'] = rulebookBattleSideSchema.parse(value);
    return;
  }
  if ((block.kind === 'battle-plans' || block.kind === 'battle-step') && field === 'show-side-labels') {
    block.showSideLabels = z.boolean().optional().parse(value);
    return;
  }
  if (field === 'list-start' && block.kind === 'list') {
    block.start = z.number().int().positive().optional().parse(value);
    return;
  }
  if (block.kind === 'battle-step') {
    if (field === 'battle-dialogue') {
      block.dialogue = rulebookBattleDialogueSchema.optional().parse(value);
      return;
    }
    if (field === 'step' && typeof value === 'string') {
      block.step = value;
      return;
    }
    if (field === 'outcome') {
      block.outcome = optionalText;
      return;
    }
  }
  if (field === 'size' && (block.kind === 'card-entry' || block.kind === 'referenced-illustration')) {
    block.size = rulebookIllustrationSizeSchema.optional().parse(value);
    return;
  }
  if (field === 'references' && block.kind === 'text') {
    block.references = rulebookTextReferencesSchema.optional().parse(value);
    return;
  }
  if (field === 'image-side' && block.kind === 'card-entry') {
    block.imageSide = z.enum(['left', 'right']).optional().parse(value);
    return;
  }
  if (field === 'text-flow' && block.kind === 'card-entry') {
    block.textFlow = z.enum(['beside', 'wrap']).optional().parse(value);
    return;
  }
  if (field === 'name' && block.kind === 'card-entry') {
    block.name = optionalText;
    return;
  }
  if (block.kind === 'asset-explainer') {
    if (field === 'numbering' && (value === 'automatic' || value === 'custom')) {
      block.numbering = value;
      return;
    }
    if (field === 'color-mode' && (value === 'automatic' || value === 'manual')) {
      block.colorMode = value;
      return;
    }
    if (field === 'sector-lines') {
      block.sectorLines = value === true ? true : undefined;
      return;
    }
  }
  if (field === 'source' && block.kind === 'card-entry') {
    block.source = rulebookSourceReferenceSchema.optional().parse(value);
    return;
  }
  if (field === 'quantity' && block.kind === 'card-entry') {
    block.quantity = typeof value === 'number' ? value : undefined;
    return;
  }
  if (field === 'featured-item-id' && block.kind === 'card-group') {
    block.featuredItemId = optionalText;
    return;
  }
  if (
    field === 'variant' &&
    block.kind === 'card-group' &&
    (value === 'compact' || value === 'gallery' || value === 'featured-member' || value === 'fan')
  ) {
    block.variant = value;
    return;
  }
  if (field === 'source' && (block.kind === 'referenced-illustration' || block.kind === 'asset-explainer')) {
    block.source = rulebookSourceReferenceSchema.optional().parse(value);
    return;
  }
  if (
    field === 'caption' &&
    (block.kind === 'referenced-illustration' ||
      block.kind === 'asset-explainer' ||
      block.kind === 'battle-step' ||
      block.kind === 'board-scene' ||
      block.kind === 'piece-movement') &&
    typeof value === 'string'
  ) {
    block.caption = value;
    return;
  }
  if (field === 'introduction' && block.kind === 'illustrated-inventory' && typeof value === 'string') {
    block.introduction = value;
    return;
  }
  if (field === 'note' && block.kind === 'reference-table' && typeof value === 'string') {
    block.note = value;
    return;
  }
  if (field === 'anchor') {
    block.anchor = optionalText;
    return;
  }
  if (field === 'flipped' && block.kind === 'faction-introduction' && typeof value === 'boolean') {
    block.flipped = value;
    return;
  }
  if (field === 'faction-id' && (block.kind === 'section-heading' || block.kind === 'faction-introduction')) {
    block.factionId = optionalText;
    return;
  }
  if (field === 'name' && block.kind === 'text') {
    block.name = optionalText;
    return;
  }
  if (field === 'title' && (block.kind === 'callout' || block.kind === 'illustrated-inventory')) {
    block.title = optionalText;
    return;
  }
  if (field === 'title' && typeof value === 'string' && 'title' in block) {
    block.title = value;
    return;
  }
  if (field === 'text' && typeof value === 'string' && 'text' in block) {
    block.text = value;
    return;
  }
  if (field === 'style' && block.kind === 'list' && (value === 'bulleted' || value === 'numbered')) {
    block.style = value;
    return;
  }
  if (
    field === 'variant' &&
    block.kind === 'callout' &&
    (value === 'note' || value === 'example' || value === 'quotation')
  ) {
    block.variant = value;
    return;
  }
  if (field === 'attribution' && block.kind === 'callout') {
    block.attribution = optionalText;
    return;
  }
  if (field === 'topic' && block.kind === 'question-answer') {
    block.topic = optionalText;
    return;
  }
  if ((field === 'question' || field === 'answer') && block.kind === 'question-answer' && typeof value === 'string') {
    block[field] = value;
    return;
  }
  throw new Error('That field does not belong to this Block kind');
}

function setItemField(
  contents: RulebookContentsDraftV1,
  target: Extract<RulebookEntityRef, { kind: 'item' }>,
  field: RulebookFieldName,
  value: unknown
): void {
  const block = blockForRef(contents, target);
  const located = findRulebookItem(block, target.itemId);
  const item = located?.item;
  if (item && field === 'text' && 'text' in item && typeof value === 'string') {
    item.text = value;
    return;
  }
  if (item && block?.kind === 'reference-table' && located.collection.collection === 'columns' && field === 'label') {
    (item as Extract<typeof item, { label: string }>).label = z.string().parse(value);
    return;
  }
  if (item && block?.kind === 'reference-table' && field.startsWith('cell:') && typeof value === 'string') {
    const columnId = field.slice('cell:'.length);
    if (!Object.hasOwn(block.columnsById, columnId)) {
      throw new Error('The cell column is not a column of this table');
    }
    const row = block.rowsById[target.itemId]!;
    if (value === '') {
      delete row.cellsByColumnId[columnId];
    } else {
      row.cellsByColumnId[columnId] = value;
    }
    return;
  }
  if (item && block?.kind === 'credits' && field === 'heading' && 'heading' in item && typeof value === 'string') {
    item.heading = value;
    return;
  }
  if (item && block?.kind === 'credits' && field === 'name' && 'name' in item && typeof value === 'string') {
    item.name = value;
    return;
  }
  if (item && block?.kind === 'credits' && field === 'role' && 'role' in item) {
    item.role = typeof value === 'string' ? value : undefined;
    return;
  }
  if (item && field === 'name' && block?.kind === 'list') {
    block.itemsById[target.itemId]!.name = typeof value === 'string' ? value : undefined;
    return;
  }
  if (item && field === 'icon' && block?.kind === 'list') {
    block.itemsById[target.itemId]!.icon = rulebookListIconSchema.optional().parse(value);
    return;
  }
  if (item && block?.kind === 'asset-explainer') {
    const entry = block.itemsById[target.itemId]!;
    if (field === 'label') {
      entry.label = assetExplainerItemSchema.shape.label.parse(value);
      return;
    }
    if (field === 'color') {
      entry.color = typeof value === 'string' ? value : undefined;
      return;
    }
    if (field === 'target') {
      entry.target = rulebookAssetExplainerTargetSchema.parse(value);
      return;
    }
  }
  if (item && block?.kind === 'card-group') {
    const member = block.itemsById[target.itemId]!;
    if (field === 'source') {
      member.source = rulebookCardSourceReferenceSchema.optional().parse(value);
      return;
    }
    if (field === 'quantity') {
      member.quantity = typeof value === 'number' ? value : undefined;
      return;
    }
  }
  if (item && block?.kind === 'illustrated-inventory') {
    const inventoryItem = block.itemsById[target.itemId]!;
    if (field === 'source') {
      inventoryItem.source = rulebookSourceReferenceSchema.optional().parse(value);
      return;
    }
    if (field === 'caption') {
      inventoryItem.caption = typeof value === 'string' ? value : undefined;
      return;
    }
    if (field === 'quantity') {
      inventoryItem.quantity = typeof value === 'number' ? value : undefined;
      return;
    }
  }
  throw new Error('The list item field target is not available');
}

function setField(contents: RulebookContentsDraftV1, intent: RulebookSetIntent): void {
  if (intent.target.kind === 'page') {
    const page = contents.pagesById[intent.target.pageId];
    if (!page) {
      throw new Error('The Page field target is not available');
    }
    setPageField(page, intent.field, intent.value);
    return;
  }
  if (intent.target.kind === 'block') {
    const block = blockForRef(contents, intent.target);
    if (!block) {
      throw new Error('The Block field target is not available');
    }
    setBlockField(block, intent.field, intent.value);
    return;
  }
  setItemField(contents, intent.target, intent.field, intent.value);
}

function fieldIntent(target: RulebookEntityRef, field: RulebookFieldName, value: unknown): RulebookSetIntent {
  return setIntentSchema.parse({ kind: 'set', target, field, value });
}

function resolveGap(
  contents: RulebookContentsDraftV1,
  target: RulebookEntityRef,
  placement: RulebookPlacement
): RulebookPlacement | undefined {
  if (!containerHolds(contents, placement.container, target)) {
    return undefined;
  }
  const currentOrder = getOrder(contents, placement.container);
  if (!currentOrder) {
    return undefined;
  }
  const targetId = entityId(target);
  const order = currentOrder.filter((id) => id !== targetId);
  const afterIndex = placement.afterId === null ? -1 : order.indexOf(placement.afterId);
  const beforeIndex = placement.beforeId === null ? order.length : order.indexOf(placement.beforeId);
  const afterSurvives = placement.afterId !== null && afterIndex >= 0;
  const beforeSurvives = placement.beforeId !== null && beforeIndex >= 0;

  if (placement.afterId === null && placement.beforeId === null) {
    return order.length === 0 ? { container: clone(placement.container), afterId: null, beforeId: null } : undefined;
  }
  if (afterSurvives && beforeSurvives) {
    return afterIndex < beforeIndex
      ? { container: clone(placement.container), afterId: placement.afterId, beforeId: placement.beforeId }
      : undefined;
  }
  if (afterSurvives) {
    return {
      container: clone(placement.container),
      afterId: placement.afterId,
      beforeId: order[afterIndex + 1] ?? null,
    };
  }
  if (beforeSurvives) {
    return {
      container: clone(placement.container),
      afterId: order[beforeIndex - 1] ?? null,
      beforeId: placement.beforeId,
    };
  }
  return undefined;
}

function unresolvedGapReason(
  contents: RulebookContentsDraftV1,
  placement: RulebookPlacement
): RulebookPlacementIncompatibility['reason'] {
  const order = getOrder(contents, placement.container) ?? [];
  const neighbors = [placement.afterId, placement.beforeId].filter((id): id is string => id !== null);
  const existsElsewhere = neighbors.some((id) => {
    if (order.includes(id)) {
      return false;
    }
    if (placement.container.kind === 'page-order') {
      return contents.pagesById[id] !== undefined;
    }
    if (placement.container.kind === 'block-region') {
      return contents.pagesById[placement.container.pageId]?.blocksById[id] !== undefined;
    }
    return findRulebookItem(blockForRef(contents, placement.container), id) !== undefined;
  });
  return existsElsewhere ? 'cross-container-neighbor' : 'missing-neighbor';
}

function applyPlacementBatch(
  contents: RulebookContentsDraftV1,
  requests: readonly PlacementRequest[]
): PlacementBatchFailure[] {
  if (requests.length === 0) {
    return [];
  }

  const candidate = clone(contents);
  const failures: PlacementBatchFailure[] = [];
  removeFromPlacements(
    candidate,
    requests.map(({ target }) => target)
  );
  const groups = new Map<string, { container: RulebookOrderedContainerRef; requests: PlacementRequest[] }>();

  for (const request of requests) {
    if (
      !entityExists(candidate, request.target) ||
      !containerHolds(candidate, request.destination.container, request.target)
    ) {
      failures.push({ kind: 'placement', request, reason: 'cross-container-neighbor' });
      continue;
    }
    const key = containerKey(request.destination.container);
    const group = groups.get(key) ?? { container: request.destination.container, requests: [] };
    group.requests.push(request);
    groups.set(key, group);
  }

  const groupInputs: Array<{
    key: string;
    currentOrder: string[];
    baseOrder: string[];
    requests: Array<{ targetId: string; afterId: string | null; beforeId: string | null }>;
  }> = [];
  for (const [key, { container, requests: groupRequests }] of groups) {
    const baseOrder = getOrder(candidate, container);
    if (!baseOrder) {
      failures.push(
        ...groupRequests.map((request) => ({
          kind: 'placement' as const,
          request,
          reason: 'cross-container-neighbor' as const,
        }))
      );
      continue;
    }
    groupInputs.push({
      key,
      currentOrder: [...getOrder(contents, container)!],
      baseOrder: [...baseOrder],
      requests: groupRequests.map(({ target, destination }) => ({
        targetId: entityId(target),
        afterId: destination.afterId,
        beforeId: destination.beforeId,
      })),
    });
  }
  if (failures.length > 0) {
    return failures;
  }

  const planned = planAtomicPlacementBatch(groupInputs);
  if (!planned.ok) {
    return planned.failures.map((failure) => {
      const group = groups.get(failure.key)!;
      if (failure.kind === 'cycle') {
        return { kind: 'cycle' as const, container: group.container, requests: group.requests };
      }
      const request = group.requests[failure.requestIndex]!;
      return {
        kind: 'placement' as const,
        request,
        reason: unresolvedGapReason(candidate, request.destination),
      };
    });
  }

  for (const plan of planned.plans) {
    const order = getOrder(candidate, groups.get(plan.key)!.container)!;
    order.splice(0, order.length, ...plan.order);
  }
  contents.pageOrder = [...candidate.pageOrder];
  for (const page of Object.values(contents.pagesById)) {
    const candidatePage = candidate.pagesById[page.id]!;
    for (const [regionKey] of blockRegionEntries(page)) {
      (page.blockOrderByRegion as Record<string, string[]>)[regionKey] = [
        ...(candidatePage.blockOrderByRegion as Record<string, string[]>)[regionKey]!,
      ];
    }
    for (const block of Object.values(page.blocksById)) {
      const candidateCollections = rulebookItemCollections(candidatePage.blocksById[block.id]);
      for (const [index, collection] of rulebookItemCollections(block).entries()) {
        const candidateOrder = candidateCollections[index]?.order ?? collection.order;
        collection.order.splice(0, collection.order.length, ...candidateOrder);
      }
    }
  }
  return [];
}

function emptyPatch(revision: string): RulebookEditPatchV1 {
  return {
    schemaVersion: 1,
    baselineRevision: revision,
    creates: [],
    deletes: [],
    sets: [],
    placements: [],
    restorations: [],
  };
}

function patchHasChanges(patch: RulebookEditPatchV1): boolean {
  return (
    patch.creates.length > 0 ||
    patch.deletes.length > 0 ||
    patch.sets.length > 0 ||
    patch.placements.length > 0 ||
    patch.restorations.length > 0
  );
}

function fieldRecords(contents: RulebookContentsDraftV1): FieldRecord[] {
  const records: FieldRecord[] = [];
  for (const page of Object.values(contents.pagesById)) {
    const target = { kind: 'page', pageId: page.id } as const;
    records.push({ target, field: 'anchor', value: page.anchor });
    records.push({ target, field: 'title', value: page.title });
    records.push({ target, field: 'control-values', value: clone(page.controlValues) });
    records.push({ target, field: 'show-heading', value: page.showHeading });
    records.push({ target, field: 'heading-icon', value: page.headingIcon });
  }
  for (const { pageId, block } of allBlockEntries(contents)) {
    const target = { kind: 'block', pageId, blockId: block.id } as const;
    const add = (field: RulebookFieldName, value: unknown) => records.push({ target, field, value });
    add('anchor', block.anchor);
    if (block.kind === 'board-scene') {
      add('caption', block.caption);
      add('board-id', block.boardId === undefined ? undefined : clone(block.boardId));
      add('board-size', block.size === undefined ? undefined : clone(block.size));
      add('board-routes', block.routes === undefined ? undefined : clone(block.routes));
      add('board-viewport', block.viewport === undefined ? undefined : clone(block.viewport));
      add('board-storm', block.storm === undefined ? undefined : clone(block.storm));
      add('board-players', block.players === undefined ? undefined : clone(block.players));
      add('board-troops', block.troops === undefined ? undefined : clone(block.troops));
      add('board-highlights', block.highlights === undefined ? undefined : clone(block.highlights));
      add('board-annotations', block.annotations === undefined ? undefined : clone(block.annotations));
    }
    if (block.kind === 'piece-movement') {
      add('step', block.step);
      add('caption', block.caption);
      add('outcome', block.outcome);
    }
    if (block.kind === 'piece-movement' || block.kind === 'piece-transfer') {
      add('movement-left', block.left === undefined ? undefined : clone(block.left));
      add('movement-right', block.right === undefined ? undefined : clone(block.right));
      add('movement-direction', block.direction === undefined ? undefined : clone(block.direction));
    }
    if (block.kind === 'piece-movement') {
      add('movement-board', block.board === undefined ? undefined : clone(block.board));
      add('movement-notes', block.notes === undefined ? undefined : clone(block.notes));
    }
    if (block.kind === 'battle-comparison') {
      add('comparison-first', clone(block.examples[0]));
      add('comparison-second', clone(block.examples[1]));
    }

    if (block.kind === 'battle-plans') {
      add('battle-left', block.left);
      add('battle-right', block.right);
      add('show-side-labels', block.showSideLabels);
    }
    if (block.kind === 'battle-step') {
      add('step', block.step);
      add('caption', block.caption);
      add('outcome', block.outcome);
      add('battle-left', clone(block.left));
      add('battle-right', clone(block.right));
      add('battle-dialogue', block.dialogue ? clone(block.dialogue) : undefined);
      add('show-side-labels', block.showSideLabels);
    }
    if ('title' in block || block.kind === 'callout' || block.kind === 'illustrated-inventory') {
      add('title', block.title);
    }
    if ('text' in block) {
      add('text', block.text);
    }
    if (block.kind === 'text') {
      add('references', block.references);
      add('name', block.name);
    }
    if (block.kind === 'section-heading' || block.kind === 'faction-introduction') {
      add('faction-id', block.factionId);
    }
    if (block.kind === 'faction-introduction') {
      add('flipped', block.flipped ?? false);
    }
    if (block.kind === 'list') {
      add('style', block.style);
      add('list-start', block.start);
    }
    if (block.kind === 'card-entry' || block.kind === 'referenced-illustration') {
      add('size', block.size);
    }
    if (block.kind === 'card-entry') {
      add('image-side', block.imageSide);
      add('text-flow', block.textFlow);
      add('name', block.name);
      add('source', block.source);
      add('quantity', block.quantity);
    }
    if (block.kind === 'card-group') {
      add('variant', block.variant);
      add('featured-item-id', block.featuredItemId);
    }
    if (block.kind === 'asset-explainer') {
      add('numbering', block.numbering);
      add('color-mode', block.colorMode);
      add('sector-lines', block.sectorLines);
    }
    if (block.kind === 'referenced-illustration' || block.kind === 'asset-explainer') {
      add('source', block.source);
      add('caption', block.caption);
    }
    if (block.kind === 'illustrated-inventory') {
      add('introduction', block.introduction);
    }
    if (block.kind === 'callout') {
      add('variant', block.variant);
      add('attribution', block.attribution);
    }
    if (block.kind === 'question-answer') {
      add('topic', block.topic);
      add('question', block.question);
      add('answer', block.answer);
    }
    if (block.kind === 'reference-table') {
      add('note', block.note);
      for (const column of Object.values(block.columnsById)) {
        records.push({
          target: { kind: 'item', pageId, blockId: block.id, itemId: column.id },
          field: 'label',
          value: column.label,
        });
      }
      /* Every row carries one cell per live column, blank when unwritten, so a new column brings its blank cells without a record of its own. */
      for (const row of Object.values(block.rowsById)) {
        const rowTarget = { kind: 'item', pageId, blockId: block.id, itemId: row.id } as const;
        for (const columnId of Object.keys(block.columnsById)) {
          records.push({ target: rowTarget, field: `cell:${columnId}`, value: row.cellsByColumnId[columnId] ?? '' });
        }
      }
    }
    if (block.kind === 'credits') {
      for (const group of Object.values(block.groupsById)) {
        records.push({
          target: { kind: 'item', pageId, blockId: block.id, itemId: group.id },
          field: 'heading',
          value: group.heading,
        });
        for (const contributor of Object.values(group.contributorsById)) {
          const contributorTarget = { kind: 'item', pageId, blockId: block.id, itemId: contributor.id } as const;
          records.push({ target: contributorTarget, field: 'name', value: contributor.name });
          records.push({ target: contributorTarget, field: 'role', value: contributor.role });
        }
      }
    }
    if (isRulebookCollectionBlock(block)) {
      for (const item of Object.values(block.itemsById)) {
        const itemTarget = { kind: 'item', pageId, blockId: block.id, itemId: item.id } as const;
        records.push({ target: itemTarget, field: 'text', value: item.text });
        if (block.kind === 'list') {
          records.push({ target: itemTarget, field: 'name', value: 'name' in item ? item.name : undefined });
          records.push({ target: itemTarget, field: 'icon', value: block.itemsById[item.id]!.icon });
        }
        if (block.kind === 'asset-explainer') {
          const entry = block.itemsById[item.id]!;
          records.push({ target: itemTarget, field: 'label', value: entry.label });
          records.push({ target: itemTarget, field: 'color', value: entry.color });
          records.push({ target: itemTarget, field: 'target', value: entry.target });
        }
        if (block.kind === 'card-group') {
          const member = block.itemsById[item.id]!;
          records.push({ target: itemTarget, field: 'source', value: member.source });
          records.push({ target: itemTarget, field: 'quantity', value: member.quantity });
        }
        if (block.kind === 'illustrated-inventory') {
          const inventoryItem = block.itemsById[item.id]!;
          records.push({ target: itemTarget, field: 'source', value: inventoryItem.source });
          records.push({ target: itemTarget, field: 'quantity', value: inventoryItem.quantity });
          records.push({ target: itemTarget, field: 'caption', value: inventoryItem.caption });
        }
      }
    }
  }
  return records;
}

function fieldKey(record: Pick<FieldRecord, 'target' | 'field'>): string {
  return `${entityRefKey(record.target)}:${record.field}`;
}

function comparableControlValues(value: unknown): unknown {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return value;
  }
  const controlValues = value as Record<string, unknown>;
  const result = { ...controlValues };
  const checkedCover = rulebookCoverControlValuesDraftSchema.safeParse(value);
  if (checkedCover.success) {
    Object.assign(result, canonicalRulebookCoverControlValues(checkedCover.data));
  }
  const cover = result.cover;
  if (cover !== null && typeof cover === 'object' && !Array.isArray(cover)) {
    const fields = cover as Record<string, unknown>;
    if (typeof fields.backgroundImageUrl === 'string') {
      const url = fields.backgroundImageUrl.trim();
      if (url === '' || userImageSourceUrlSchema.safeParse(url).success) {
        result.cover = { ...fields, backgroundImageUrl: url };
      }
    }
  }
  return result;
}

/** The fields whose value is formatted text, compared and combined after normalisation. */
function isFormattedTextField(field: RulebookFieldName): boolean {
  return ['text', 'question', 'answer', 'introduction', 'note'].includes(field) || field.startsWith('cell:');
}

function comparableFieldValue(field: RulebookFieldName, value: unknown): unknown {
  if (field === 'control-values') {
    return comparableControlValues(value);
  }
  if (!isFormattedTextField(field) || value === undefined) {
    return value;
  }
  if (typeof value !== 'string') {
    return value;
  }
  const normalized = normalizeFormattedText(value);
  return normalized.ok ? normalized.value : value;
}

/* Normalisation is deterministic, so values that are already equal as written are equal after it, and those are nearly all of them on a keystroke. */
function fieldsEqual(field: RulebookFieldName, left: unknown, right: unknown): boolean {
  if (left === right || stableFingerprint(left) === stableFingerprint(right)) {
    return true;
  }
  return stableFingerprint(comparableFieldValue(field, left)) === stableFingerprint(comparableFieldValue(field, right));
}

function lexicographicallySmaller(left: readonly string[], right: readonly string[]): readonly string[] {
  return compareCanonicalText(left.join('\u0000'), right.join('\u0000')) <= 0 ? left : right;
}

function longestCommonSubsequence(left: readonly string[], right: readonly string[]): readonly string[] {
  const memo = new Map<string, readonly string[]>();
  const visit = (leftIndex: number, rightIndex: number): readonly string[] => {
    const key = `${leftIndex}:${rightIndex}`;
    const cached = memo.get(key);
    if (cached) {
      return cached;
    }
    if (leftIndex >= left.length || rightIndex >= right.length) {
      return [];
    }
    let result: readonly string[];
    if (left[leftIndex] === right[rightIndex]) {
      result = [left[leftIndex]!, ...visit(leftIndex + 1, rightIndex + 1)];
    } else {
      const skipLeft = visit(leftIndex + 1, rightIndex);
      const skipRight = visit(leftIndex, rightIndex + 1);
      result =
        skipLeft.length === skipRight.length
          ? lexicographicallySmaller(skipLeft, skipRight)
          : skipLeft.length > skipRight.length
            ? skipLeft
            : skipRight;
    }
    memo.set(key, result);
    return result;
  };
  return visit(0, 0);
}

function createEntityFromDraft(contents: RulebookContentsDraftV1, ref: RulebookEntityRef): RulebookNewEntity {
  if (ref.kind === 'page') {
    const page = clone(contents.pagesById[ref.pageId]!);
    for (const [regionKey] of blockRegionEntries(page)) {
      (page.blockOrderByRegion as Record<string, string[]>)[regionKey] = [];
    }
    page.blocksById = {};
    return { kind: 'page', page };
  }
  if (ref.kind === 'block') {
    const block = clone(blockForRef(contents, ref)!);
    for (const collection of rulebookItemCollections(block)) {
      collection.order.splice(0, collection.order.length);
      for (const itemId of Object.keys(collection.byId)) {
        delete collection.byId[itemId];
      }
    }
    return { kind: 'block', pageId: ref.pageId, block };
  }
  const located = findRulebookItem(blockForRef(contents, ref), ref.itemId);
  if (!located) {
    throw new Error('The item must belong to a collection Block');
  }
  const item = clone(located.item);
  if ('contributorOrder' in item) {
    item.contributorOrder = [];
    item.contributorsById = {};
  }
  return { kind: 'item', pageId: ref.pageId, blockId: ref.blockId, ...collectionIdentity(located.collection), item };
}

/*
 * Every placement of a Contents value, read once.
 * `findPlacement` walks every container per call, and a diff asks for every entity, so the walk is taken once per side instead of once per entity.
 * The index lives for one diff of two values that nothing mutates meanwhile; it is not kept, because working copies elsewhere are mutated between lookups.
 */
function placementIndex(contents: RulebookContentsDraftV1): ReadonlyMap<string, RulebookPlacement> {
  const index = new Map<string, RulebookPlacement>();
  for (const container of allContainers(contents)) {
    const order = getOrder(contents, container) ?? [];
    order.forEach((id, position) => {
      const key = entityRefKey(targetForContainer(container, id));
      if (!index.has(key)) {
        index.set(key, placementInOrder(container, order, position));
      }
    });
  }
  return index;
}

function placementDiff(
  source: RulebookContentsDraftV1,
  target: RulebookContentsDraftV1,
  excluded: ReadonlySet<string>
): RulebookPlaceIntent[] {
  const containers = allContainers(source);
  if (
    containers.length === allContainers(target).length &&
    containers.every((container) => {
      const before = getOrder(source, container)!;
      const after = getOrder(target, container);
      return after && before.length === after.length && before.every((id, index) => id === after[index]);
    })
  ) {
    return [];
  }
  const placements: RulebookPlaceIntent[] = [];
  const commonRefs = allEntityRefs(target).filter(
    (ref) => entityExists(source, ref) && !excluded.has(entityRefKey(ref))
  );
  const sourcePlacements = placementIndex(source);
  const targetPlacements = placementIndex(target);
  const retainedByContainer = new Map<string, Set<string>>();

  for (const container of containers) {
    const sourceOrder = (getOrder(source, container) ?? []).filter((id) => {
      const ref = targetForContainer(container, id);
      const targetPlacement = targetPlacements.get(entityRefKey(ref));
      return entityExists(target, ref) && targetPlacement && sameContainer(targetPlacement.container, container);
    });
    const sourceIds = new Set(sourceOrder);
    const targetOrder = (getOrder(target, container) ?? []).filter((id) => sourceIds.has(id));
    const retained = sourceOrder.every((id, index) => id === targetOrder[index])
      ? sourceOrder
      : longestCommonSubsequence(sourceOrder, targetOrder);
    retainedByContainer.set(containerKey(container), new Set(retained));
  }

  for (const ref of commonRefs) {
    const original = sourcePlacements.get(entityRefKey(ref));
    const destination = targetPlacements.get(entityRefKey(ref));
    if (!original || !destination) {
      continue;
    }
    if (!sameContainer(original.container, destination.container)) {
      placements.push({ kind: 'place', target: ref, original, destination });
      continue;
    }
    const retained = retainedByContainer.get(containerKey(original.container));
    if (!retained?.has(entityId(ref))) {
      placements.push({ kind: 'place', target: ref, original, destination });
    }
  }
  return placements.sort((left, right) => compareCanonicalText(entityRefKey(left.target), entityRefKey(right.target)));
}

function diffContents(
  source: RulebookContentsDraftV1,
  target: RulebookContentsDraftV1,
  baselineRevision: string,
  options: {
    restorationRoots?: readonly RulebookEntityRef[];
    reviewedDeletions?: readonly RulebookDeleteIntent[];
  } = {}
): RulebookEditPatchV1 {
  const restorationRoots = options.restorationRoots ?? [];
  const reviewedDeletions = options.reviewedDeletions ?? [];
  const sourceRefs = allEntityRefs(source);
  const targetRefs = allEntityRefs(target);
  const sourceKeys = new Set(sourceRefs.map(entityRefKey));
  const targetKeys = new Set(targetRefs.map(entityRefKey));
  const restoredKeys = new Set(restorationRoots.flatMap((root) => ownedClosure(target, root).map(entityRefKey)));
  const newRefs = targetRefs.filter(
    (ref) => !sourceKeys.has(entityRefKey(ref)) && !restoredKeys.has(entityRefKey(ref))
  );
  const missingRefs = sourceRefs.filter((ref) => !targetKeys.has(entityRefKey(ref)));
  const missingKeys = new Set(missingRefs.map(entityRefKey));
  const reviewedDeletionKeys = new Set(reviewedDeletions.flatMap(({ deletedRefs }) => deletedRefs.map(entityRefKey)));

  const creates: RulebookCreateIntent[] = newRefs.map((ref) => ({
    kind: 'create',
    entity: createEntityFromDraft(target, ref),
    placement: findPlacement(target, ref)!,
  }));

  const deletes: RulebookDeleteIntent[] = missingRefs
    .filter((ref) => !reviewedDeletionKeys.has(entityRefKey(ref)))
    .filter((ref) => {
      const parent = parentRef(source, ref);
      return !parent || !missingKeys.has(entityRefKey(parent)) || reviewedDeletionKeys.has(entityRefKey(parent));
    })
    .map((root) => ({
      kind: 'delete',
      root,
      deletedRefs: ownedClosure(source, root)
        .filter((ref) => missingKeys.has(entityRefKey(ref)))
        .sort((left, right) => compareCanonicalText(entityRefKey(left), entityRefKey(right))),
    }));
  deletes.push(...reviewedDeletions.map((deletion) => clone(deletion)));

  const changedPageIds = new Set(
    Object.keys(target.pagesById).filter((id) => {
      const before = source.pagesById[id];
      const after = target.pagesById[id]!;
      return !before || (before !== after && pageFingerprint(before) !== pageFingerprint(after));
    })
  );
  const changedPages = (contents: RulebookContentsDraftV1): RulebookContentsDraftV1 => ({
    ...contents,
    pagesById: Object.fromEntries(Object.entries(contents.pagesById).filter(([id]) => changedPageIds.has(id))),
  });
  const sourceFields = new Map(fieldRecords(changedPages(source)).map((record) => [fieldKey(record), record]));
  const sets: RulebookSetIntent[] = [];
  for (const record of fieldRecords(changedPages(target))) {
    if (!sourceKeys.has(entityRefKey(record.target)) || restoredKeys.has(entityRefKey(record.target))) {
      continue;
    }
    const previous = sourceFields.get(fieldKey(record));
    if (!previous || fieldsEqual(record.field, previous.value, record.value)) {
      continue;
    }
    const removedReference = referencedItemForField(previous);
    /* Deleting a member owns its automatic clear, so rejecting that deletion also rejects the clear. */
    if (record.value === undefined && removedReference && missingKeys.has(entityRefKey(removedReference))) {
      continue;
    }
    sets.push(fieldIntent(record.target, record.field, record.value));
  }

  const restorations: RulebookRestoreIntent[] = restorationRoots.map((root) => ({
    kind: 'restore',
    root,
    snapshot: snapshotSubtree(target, root),
    placement: findPlacement(target, root)!,
  }));

  const excluded = new Set([...newRefs.map(entityRefKey), ...missingRefs.map(entityRefKey), ...restoredKeys]);
  return {
    schemaVersion: 1,
    baselineRevision,
    creates: creates.sort((left, right) =>
      compareCanonicalText(entityRefKey(entityForNew(left.entity)), entityRefKey(entityForNew(right.entity)))
    ),
    deletes: deletes.sort((left, right) => compareCanonicalText(entityRefKey(left.root), entityRefKey(right.root))),
    sets: sets.sort((left, right) => compareCanonicalText(fieldKey(left), fieldKey(right))),
    placements: placementDiff(source, target, excluded),
    restorations: restorations.sort((left, right) =>
      compareCanonicalText(entityRefKey(left.root), entityRefKey(right.root))
    ),
  };
}

function entityForNew(entity: RulebookNewEntity): RulebookEntityRef {
  if (entity.kind === 'page') {
    return { kind: 'page', pageId: entity.page.id };
  }
  if (entity.kind === 'block') {
    return { kind: 'block', pageId: entity.pageId, blockId: entity.block.id };
  }
  return { kind: 'item', pageId: entity.pageId, blockId: entity.blockId, itemId: entity.item.id };
}

function creationsInMaterializationOrder(creations: readonly RulebookCreateIntent[]): RulebookCreateIntent[] {
  const depth = (creation: RulebookCreateIntent) => {
    const ref = entityForNew(creation.entity);
    return ref.kind === 'page'
      ? 0
      : ref.kind === 'block'
        ? 1
        : creation.entity.kind === 'item' && creation.entity.ownerItemId
          ? 3
          : 2;
  };
  return [...creations].sort(
    (left, right) =>
      depth(left) - depth(right) ||
      compareCanonicalText(entityRefKey(entityForNew(left.entity)), entityRefKey(entityForNew(right.entity)))
  );
}

/*
 * A draft object is never mutated after it is validated, so its validation is a function of its identity.
 * One dispatch validates the same draft twice, once as the structural gate and once for the result, and the second read is free.
 */
const draftValidations = new WeakMap<RulebookContentsDraftV1, ReturnType<typeof validateDraft>>();

function draftValidation(draft: RulebookContentsDraftV1): ReturnType<typeof validateDraft> {
  const known = draftValidations.get(draft);
  if (known) {
    return known;
  }
  const validation = validateDraft(draft);
  draftValidations.set(draft, validation);
  return validation;
}

type PageValidation = {
  /* Page-level diagnostics first, then Block-level, in the order the draft-level report lists them. */
  pageDiagnostics: RulebookFieldDiagnostic[];
  blockDiagnostics: RulebookFieldDiagnostic[];
  /* The anchors the Page carries as written, for the duplicate check across Pages. */
  pageAnchor: { ref: RulebookEntityRef; anchor: string };
  blockAnchors: Array<{ ref: RulebookEntityRef; anchor: string }>;
  /* The Page with its text normalised and, where a value was rejected above or does not normalise a second time, a placeholder that the Page schema accepts. */
  proven: RulebookPageV1 | undefined;
  /*
   * The Page as the author wrote it, normalised once, when the Page schema accepts that.
   * Absent when a normalisation does not hold still: the structural proof above blanks such text and reports the field, and saving the blank would write it over the author's text, so the Page stays unsavable.
   * Since #1019 no known input normalises unstably, so this is the guard #1018 left in place rather than a case with an input to test.
   */
  savable: RulebookPageV1 | undefined;
  /* Whether the Page anchor above is a placeholder, which the draft-level proof replaces with one no anchor in the draft uses. */
  anchorReplaced: boolean;
  structureIssues: string[];
};

function anchorDiagnostic(target: RulebookEntityRef, anchor: string, fallback: string) {
  const parsed = rulebookAnchorSchema.safeParse(anchor);
  return parsed.success
    ? undefined
    : {
        target,
        field: 'anchor' as const,
        code: 'invalid-anchor',
        message: parsed.error.issues[0]?.message ?? fallback,
      };
}

type RulebookTextFieldName = Extract<
  RulebookFieldName,
  'text' | 'question' | 'answer' | 'introduction' | 'note' | `cell:${string}`
>;

function textDiagnostics(
  target: RulebookEntityRef,
  field: RulebookTextFieldName,
  diagnostics: Extract<ReturnType<typeof normalizeFormattedText>, { ok: false }>['diagnostics']
): RulebookFieldDiagnostic[] {
  return diagnostics.map((diagnostic) => ({
    target,
    field,
    code: diagnostic.code,
    message: diagnostic.message,
    line: diagnostic.line,
    column: diagnostic.column,
    offset: diagnostic.offset,
  }));
}

/*
 * A Page object is never mutated after it is validated, and `copyChangedPages` hands an unchanged Page back as the same object.
 * So a keystroke proves the Page it touched and reads the proof of every other.
 */
const pageValidations = new WeakMap<RulebookPageDraft, PageValidation>();

function pageValidation(page: RulebookPageDraft): PageValidation {
  const known = pageValidations.get(page);
  if (known) {
    return known;
  }
  const validation = validatePage(page);
  pageValidations.set(page, validation);
  return validation;
}

function transformPageText(
  page: RulebookPageDraft,
  transform: (text: string, target: RulebookEntityRef, field: RulebookTextFieldName) => string
): void {
  for (const block of Object.values(page.blocksById)) {
    const blockRef = { kind: 'block', pageId: page.id, blockId: block.id } as const;
    if ('text' in block) {
      block.text = transform(block.text, blockRef, 'text');
    }
    if (block.kind === 'question-answer') {
      block.question = transform(block.question, blockRef, 'question');
      block.answer = transform(block.answer, blockRef, 'answer');
    }
    if (block.kind === 'illustrated-inventory') {
      block.introduction = transform(block.introduction, blockRef, 'introduction');
    }
    if (block.kind === 'reference-table') {
      block.note = transform(block.note, blockRef, 'note');
      for (const row of Object.values(block.rowsById)) {
        const rowRef = { kind: 'item', pageId: page.id, blockId: block.id, itemId: row.id } as const;
        for (const [columnId, text] of Object.entries(row.cellsByColumnId)) {
          row.cellsByColumnId[columnId] = transform(text, rowRef, `cell:${columnId}`);
        }
      }
    }
    if (isRulebookCollectionBlock(block)) {
      for (const item of Object.values(block.itemsById)) {
        item.text = transform(item.text, { kind: 'item', pageId: page.id, blockId: block.id, itemId: item.id }, 'text');
      }
    }
  }
}

function validatePage(page: RulebookPageDraft): PageValidation {
  const candidate = clone(page);
  const pageDiagnostics: RulebookFieldDiagnostic[] = [];
  const blockDiagnostics: RulebookFieldDiagnostic[] = [];
  const pageRef: RulebookEntityRef = { kind: 'page', pageId: page.id };
  const blockAnchors: PageValidation['blockAnchors'] = [];

  const anchorIssue = anchorDiagnostic(pageRef, candidate.anchor, 'The Page anchor is invalid');
  if (anchorIssue) {
    pageDiagnostics.push(anchorIssue);
    candidate.anchor = `invalid-draft-anchor-${page.id.toLowerCase()}`;
  }
  if (candidate.layoutId === 'cover') {
    const sourceUrl = candidate.controlValues.cover.backgroundImageUrl;
    if (sourceUrl !== undefined && sourceUrl.trim() !== '') {
      const parsed = userImageSourceUrlSchema.safeParse(sourceUrl);
      if (!parsed.success) {
        pageDiagnostics.push({
          target: pageRef,
          field: 'control-values',
          code: 'invalid-cover-image-url',
          message: parsed.error.issues[0]?.message ?? 'Use an HTTPS image URL.',
        });
        candidate.controlValues.cover.backgroundImageUrl = '';
      }
    }
  }
  const normalize = (text: string, target: RulebookEntityRef, field: RulebookTextFieldName) => {
    const normalized = normalizeFormattedText(text);
    if (normalized.ok) {
      return normalized.value;
    }
    (target.kind === 'page' ? pageDiagnostics : blockDiagnostics).push(
      ...textDiagnostics(target, field, normalized.diagnostics)
    );
    return '';
  };
  for (const block of Object.values(candidate.blocksById)) {
    const blockRef: RulebookEntityRef = { kind: 'block', pageId: page.id, blockId: block.id };
    if (block.kind === 'asset-explainer') {
      for (const item of Object.values(block.itemsById)) {
        if (item.color !== undefined && !rulebookAssetExplainerColorSchema.safeParse(item.color).success) {
          blockDiagnostics.push({
            target: { kind: 'item', pageId: page.id, blockId: block.id, itemId: item.id },
            field: 'color',
            code: 'invalid-color',
            message: 'Use a six-digit hex color.',
          });
          item.color = undefined;
        }
      }
    }
    if (block.anchor !== undefined) {
      blockAnchors.push({ ref: blockRef, anchor: block.anchor });
      const issue = anchorDiagnostic(blockRef, block.anchor, 'The Block anchor is invalid');
      if (issue) {
        blockDiagnostics.push(issue);
        block.anchor = undefined;
      }
    }
  }
  transformPageText(candidate, normalize);
  const structural = clone(candidate);
  let substituted = false;
  const holdStill = (text: string, target: RulebookEntityRef, field: RulebookTextFieldName) => {
    const again = normalizeFormattedText(text);
    if (again.ok && again.value === text) {
      return text;
    }
    substituted = true;
    (target.kind === 'page' ? pageDiagnostics : blockDiagnostics).push({
      target,
      field,
      code: 'unstable-normalisation',
      message: 'This text cannot be stored in a stable form. Rewrite its formatted words and try again.',
    });
    return '';
  };
  transformPageText(structural, holdStill);
  const parsed = rulebookPageV1Schema.safeParse(structural);
  const proven = parsed.success ? parsed.data : undefined;
  const asWritten = substituted ? rulebookPageV1Schema.safeParse(candidate) : parsed;
  return {
    pageDiagnostics,
    blockDiagnostics,
    pageAnchor: { ref: pageRef, anchor: page.anchor },
    blockAnchors,
    proven,
    savable: asWritten.success ? asWritten.data : undefined,
    anchorReplaced: anchorIssue !== undefined,
    structureIssues: parsed.success ? [] : parsed.error.issues.map((issue) => issue.message),
  };
}

/*
 * The anchors of the whole draft: a duplicate valid anchor keeps its first owner, with every Page anchor standing before any Block anchor, and the later owner is reported.
 * For the structural proof, a rejected or later Page anchor gets a placeholder no anchor in the draft uses, and a rejected or later Block anchor is dropped.
 */
function proveAnchorsAcrossPages(pages: Array<[RulebookPageDraft, PageValidation]>) {
  const diagnostics: RulebookFieldDiagnostic[] = [];
  const owners = new Map<string, RulebookEntityRef>();
  const duplicates = new Set<string>();
  const anchors = [
    ...pages.map(([, validation]) => validation.pageAnchor),
    ...pages.flatMap(([, validation]) => validation.blockAnchors),
  ];
  for (const { ref, anchor } of anchors) {
    if (!rulebookAnchorSchema.safeParse(anchor).success) {
      continue;
    }
    const existing = owners.get(anchor);
    if (existing) {
      diagnostics.push({
        target: ref,
        field: 'anchor',
        code: 'duplicate-anchor',
        message: `Anchor ${anchor} is already used by ${entityRefKey(existing)}`,
      });
      duplicates.add(entityRefKey(ref));
    } else {
      owners.set(anchor, ref);
    }
  }
  const occupied = new Set(owners.keys());
  let placeholderIndex = 0;
  const placeholderAnchor = () => {
    let value: string;
    do {
      placeholderIndex += 1;
      value = `invalid-draft-anchor-${placeholderIndex}`;
    } while (occupied.has(value));
    occupied.add(value);
    return value;
  };
  const provenPages: Record<string, RulebookPageV1> = {};
  for (const [page, validation] of pages) {
    if (!validation.proven) {
      continue;
    }
    const pageAnchorReplaced =
      validation.anchorReplaced || duplicates.has(entityRefKey({ kind: 'page', pageId: page.id }));
    const blockDuplicates = Object.keys(validation.proven.blocksById).filter((blockId) =>
      duplicates.has(entityRefKey({ kind: 'block', pageId: page.id, blockId }))
    );
    if (!pageAnchorReplaced && blockDuplicates.length === 0) {
      provenPages[page.id] = validation.proven;
      continue;
    }
    const proven = clone(validation.proven);
    if (pageAnchorReplaced) {
      proven.anchor = placeholderAnchor();
    }
    for (const blockId of blockDuplicates) {
      proven.blocksById[blockId]!.anchor = undefined;
    }
    provenPages[page.id] = proven;
  }
  return { diagnostics, provenPages };
}

/* The Contents-level proof over the proven Pages; a Page the Page schema refused stops it, since the Contents rules read Pages. */
function proveContents(
  draft: RulebookContentsDraftV1,
  pages: Array<[RulebookPageDraft, PageValidation]>,
  provenPages: Record<string, RulebookPageV1>
): { candidate?: RulebookContentsV1; issues: string[] } {
  const pageIssues = pages.flatMap(([, validation]) => validation.structureIssues);
  if (pageIssues.length > 0) {
    return { issues: pageIssues };
  }
  const parsed = rulebookContentsV1OverProvenPagesSchema.safeParse({ ...draft, pagesById: provenPages });
  if (!parsed.success) {
    return { issues: parsed.error.issues.map((issue) => issue.message) };
  }
  return { candidate: parsed.data, issues: [] };
}

function validateDraft(draft: RulebookContentsDraftV1): {
  diagnostics: RulebookFieldDiagnostic[];
  candidate?: RulebookContentsV1;
} {
  const pages = Object.values(draft.pagesById).map((page): [RulebookPageDraft, PageValidation] => [
    page,
    pageValidation(page),
  ]);
  const anchors = proveAnchorsAcrossPages(pages);
  const contents = proveContents(draft, pages, anchors.provenPages);
  const diagnostics: RulebookFieldDiagnostic[] = [
    ...pages.flatMap(([, validation]) => validation.pageDiagnostics),
    ...pages.flatMap(([, validation]) => validation.blockDiagnostics),
    ...anchors.diagnostics,
    ...contents.issues.map((message) => ({ field: 'structure', code: 'invalid-contents', message }) as const),
  ];
  if (diagnostics.length > 0) {
    return { diagnostics };
  }
  /* With nothing to report, no anchor was replaced, so the proven Pages are the candidate unless a normalisation did not hold still. */
  if (pages.every(([, validation]) => validation.savable === validation.proven)) {
    return { diagnostics, candidate: contents.candidate };
  }
  if (pages.some(([, validation]) => validation.savable === undefined)) {
    return { diagnostics };
  }
  const asWritten = rulebookContentsV1OverProvenPagesSchema.safeParse({
    ...draft,
    pagesById: Object.fromEntries(pages.map(([page, validation]) => [page.id, validation.savable])),
  });
  return asWritten.success ? { diagnostics, candidate: asWritten.data } : { diagnostics };
}

function structuralError(draft: RulebookContentsDraftV1): string | undefined {
  const validated = draftValidation(draft);
  return validated.diagnostics.find((diagnostic) => diagnostic.field === 'structure')?.message;
}

function textCombination(
  baseline: string | undefined,
  latest: string | undefined,
  local: string | undefined
): string | undefined {
  if (baseline === undefined || latest === undefined || local === undefined) {
    return undefined;
  }
  const units = (value: string) => [...graphemeSegments(value)].map(({ segment }) => segment);
  const range = (fromValue: string, toValue: string) => {
    const from = units(fromValue);
    const to = units(toValue);
    let start = 0;
    while (from[start] === to[start] && start < from.length && start < to.length) {
      start += 1;
    }
    let suffix = 0;
    while (
      from[from.length - 1 - suffix] === to[to.length - 1 - suffix] &&
      suffix < from.length - start &&
      suffix < to.length - start
    ) {
      suffix += 1;
    }
    return { start, end: from.length - suffix, replacement: to.slice(start, to.length - suffix) };
  };
  const savedChange = range(baseline, latest);
  const localChange = range(baseline, local);
  if (
    savedChange.start === localChange.start &&
    savedChange.end === savedChange.start &&
    localChange.end === localChange.start &&
    savedChange.replacement.length > 0 &&
    localChange.replacement.length > 0
  ) {
    return undefined;
  }
  if (savedChange.end <= localChange.start || localChange.end <= savedChange.start) {
    return [savedChange, localChange]
      .sort((left, right) => right.start - left.start)
      .reduce(
        (value, change) => [...value.slice(0, change.start), ...change.replacement, ...value.slice(change.end)],
        units(baseline)
      )
      .join('');
  }
  return undefined;
}

function placementChanged(
  baseline: RulebookContentsDraftV1,
  latest: RulebookContentsDraftV1,
  ref: RulebookEntityRef
): boolean {
  const baselinePlacement = findPlacement(baseline, ref);
  const latestPlacement = findPlacement(latest, ref);
  if (
    !baselinePlacement ||
    !latestPlacement ||
    !sameContainer(baselinePlacement.container, latestPlacement.container)
  ) {
    return true;
  }
  const baselineOrder = getOrder(baseline, baselinePlacement.container);
  const latestOrder = getOrder(latest, latestPlacement.container);
  const targetId = ref.kind === 'page' ? ref.pageId : ref.kind === 'block' ? ref.blockId : ref.itemId;
  if (!baselineOrder || !latestOrder) {
    return true;
  }
  const baselineIndex = baselineOrder.indexOf(targetId);
  const latestIndex = latestOrder.indexOf(targetId);
  if (baselineIndex < 0 || latestIndex < 0) {
    return true;
  }
  const previous = baselineOrder
    .slice(0, baselineIndex)
    .reverse()
    .find((id) => latestOrder.includes(id));
  const next = baselineOrder.slice(baselineIndex + 1).find((id) => latestOrder.includes(id));
  return (
    (previous !== undefined && latestOrder.indexOf(previous) >= latestIndex) ||
    (next !== undefined && latestIndex >= latestOrder.indexOf(next))
  );
}

function fieldIncompatibility(
  target: RulebookEntityRef,
  field: RulebookFieldName,
  baselineValue: unknown,
  latestValue: unknown,
  localValue: unknown
): RulebookFieldIncompatibility {
  const id = `field:${entityRefKey(target)}:${field}`;
  const dependencyFingerprint = stableFingerprint({ target, field, baselineValue, latestValue, localValue });
  return {
    id,
    kind: 'field',
    target,
    field,
    baselineValue,
    latestValue,
    localValue,
    combinedText:
      isFormattedTextField(field) &&
      (baselineValue === undefined || typeof baselineValue === 'string') &&
      (latestValue === undefined || typeof latestValue === 'string') &&
      (localValue === undefined || typeof localValue === 'string')
        ? textCombination(baselineValue, latestValue, localValue)
        : undefined,
    dependencyFingerprint,
  };
}

/* A featured choice lives on its group but depends on the member it names, and a cell lives on its row but depends on its column. */
function referencedItemForField(
  record: Pick<FieldRecord, 'target' | 'field' | 'value'>
): RulebookEntityRef | undefined {
  if (record.field === 'featured-item-id' && record.target.kind === 'block' && typeof record.value === 'string') {
    return { kind: 'item', pageId: record.target.pageId, blockId: record.target.blockId, itemId: record.value };
  }
  if (record.field.startsWith('cell:') && record.target.kind === 'item') {
    return {
      kind: 'item',
      pageId: record.target.pageId,
      blockId: record.target.blockId,
      itemId: record.field.slice('cell:'.length),
    };
  }
  return undefined;
}

function fieldTouchesRefs(record: FieldRecord, refs: ReadonlySet<string>): boolean {
  const referencedItem = referencedItemForField(record);
  return (
    refs.has(entityRefKey(record.target)) || (referencedItem !== undefined && refs.has(entityRefKey(referencedItem)))
  );
}

function refsChanged(
  baseline: RulebookContentsDraftV1,
  latest: RulebookContentsDraftV1,
  refs: readonly RulebookEntityRef[]
): boolean {
  const baselineRecords = fieldRecords(baseline);
  const latestRecords = fieldRecords(latest);
  for (const ref of refs) {
    if (entityExists(baseline, ref) !== entityExists(latest, ref)) {
      return true;
    }
    if (!entityExists(baseline, ref)) {
      continue;
    }
    const baselineFields = baselineRecords.filter((record) => sameRef(record.target, ref));
    const latestFields = latestRecords.filter((record) => sameRef(record.target, ref));
    if (stableFingerprint(baselineFields) !== stableFingerprint(latestFields)) {
      return true;
    }
    for (const latestField of latestRecords) {
      const dependency = referencedItemForField(latestField);
      if (dependency && sameRef(dependency, ref)) {
        const baselineValue = baselineRecords.find((record) => fieldKey(record) === fieldKey(latestField))?.value;
        if (!fieldsEqual(latestField.field, baselineValue, latestField.value)) {
          return true;
        }
      }
    }
    if (placementChanged(baseline, latest, ref)) {
      return true;
    }
  }
  return false;
}

function containerOwner(container: RulebookOrderedContainerRef): RulebookEntityRef | undefined {
  if (container.kind === 'block-region') {
    return { kind: 'page', pageId: container.pageId };
  }
  if (container.kind !== 'item-order') {
    return undefined;
  }
  const { pageId, blockId, ownerItemId } = container;
  return ownerItemId === undefined
    ? { kind: 'block', pageId, blockId }
    : { kind: 'item', pageId, blockId, itemId: ownerItemId };
}

function patchTouchesRefs(patch: RulebookEditPatchV1, refs: ReadonlySet<string>): boolean {
  return (
    patch.sets.some((intent) => fieldTouchesRefs(intent, refs)) ||
    patch.placements.some((intent) => refs.has(entityRefKey(intent.target))) ||
    patch.deletes.some((intent) => intent.deletedRefs.some((ref) => refs.has(entityRefKey(ref)))) ||
    patch.creates.some((intent) => {
      const owner = containerOwner(intent.placement.container);
      return owner ? refs.has(entityRefKey(owner)) : false;
    })
  );
}

function anchorEntries(contents: RulebookContentsDraftV1): Array<{ ref: RulebookEntityRef; anchor: string }> {
  return [
    ...Object.values(contents.pagesById).map((page) => ({
      ref: { kind: 'page' as const, pageId: page.id },
      anchor: page.anchor,
    })),
    ...allBlockEntries(contents)
      .filter(({ block }) => block.anchor !== undefined)
      .map(({ pageId, block }) => ({
        ref: { kind: 'block' as const, pageId, blockId: block.id },
        anchor: block.anchor!,
      })),
  ];
}

function anchorSuggestion(contents: RulebookContentsDraftV1, requested: string): string {
  const used = new Set(anchorEntries(contents).map(({ anchor }) => anchor));
  let suffix = 2;
  while (used.has(`${requested}-${suffix}`)) {
    suffix += 1;
  }
  return `${requested}-${suffix}`;
}

type SavedRevisionReading = {
  baseline: SavedRulebookRevision;
  latestDiff: RulebookEditPatchV1;
  baselineFields: Map<string, unknown>;
  latestFields: Map<string, unknown>;
};

/*
 * The saved revisions change only when a save lands or a newer revision arrives, and both replace the objects rather than mutate them.
 * Every keystroke reconciles against the same pair, so what the pair says about itself is read once per pair.
 */
const savedRevisionReadings = new WeakMap<SavedRulebookRevision, SavedRevisionReading>();

function readSavedRevisions(state: ReadyState): SavedRevisionReading {
  const known = savedRevisionReadings.get(state.latest);
  if (known && known.baseline === state.baseline) {
    return known;
  }
  const baseline = state.baseline.contents as RulebookContentsDraftV1;
  const latest = state.latest.contents as RulebookContentsDraftV1;
  const reading: SavedRevisionReading = {
    baseline: state.baseline,
    latestDiff: diffContents(baseline, latest, state.baseline.revision),
    baselineFields: new Map(fieldRecords(baseline).map((record) => [fieldKey(record), record.value])),
    latestFields: new Map(fieldRecords(latest).map((record) => [fieldKey(record), record.value])),
  };
  savedRevisionReadings.set(state.latest, reading);
  return reading;
}

function reconcile(state: ReadyState): Reconciliation {
  const baseline = state.baseline.contents as RulebookContentsDraftV1;
  const latest = state.latest.contents as RulebookContentsDraftV1;
  let proposed = clone(latest);
  const incompatibilities: RulebookIncompatibility[] = [];
  const blockedRefs = new Set<string>();
  const reviewedDeletions: RulebookDeleteIntent[] = [];
  const { latestDiff, baselineFields, latestFields } = readSavedRevisions(state);

  for (const restoration of state.patch.restorations) {
    const restoredRefs = snapshotRefs(restoration.snapshot);
    const collisions = restoredRefs.filter((ref) => entityExists(latest, ref));
    if (collisions.length > 0) {
      const latestSnapshot = entityExists(latest, restoration.root)
        ? snapshotSubtree(latest, restoration.root)
        : undefined;
      const latestPlacement = entityExists(latest, restoration.root)
        ? findPlacement(latest, restoration.root)
        : undefined;
      if (
        latestSnapshot &&
        latestPlacement &&
        stableFingerprint(latestSnapshot) === stableFingerprint(restoration.snapshot) &&
        samePlacement(latestPlacement, restoration.placement)
      ) {
        continue;
      }
      restoredRefs.forEach((ref) => blockedRefs.add(entityRefKey(ref)));
      incompatibilities.push({
        id: `restoration:${entityRefKey(restoration.root)}`,
        kind: 'deletion',
        direction: 'saved-deletion',
        root: restoration.root,
        affectedRefs: reviewedDeletionSet(latest, collisions),
        localRestorations: [restoration],
        dependencyFingerprint: stableFingerprint({
          root: restoration.root,
          latestSnapshot,
          latestPlacement,
          localRestorations: [restoration],
        }),
      });
      continue;
    }
    const destination = resolveGap(proposed, restoration.root, restoration.placement);
    if (!destination) {
      incompatibilities.push(
        placementIncompatibility(
          restoration.root,
          undefined,
          undefined,
          restoration.placement,
          unresolvedGapReason(proposed, restoration.placement),
          proposed
        )
      );
      continue;
    }
    restoreSnapshot(proposed, restoration.snapshot, destination);
  }

  for (const savedDeletion of latestDiff.deletes) {
    const closureKeys = new Set(savedDeletion.deletedRefs.map(entityRefKey));
    const coveredByLocalDeletion = savedDeletion.deletedRefs.every((savedRef) =>
      state.patch.deletes.some((localDeletion) =>
        localDeletion.deletedRefs.some((localRef) => sameRef(localRef, savedRef))
      )
    );
    if (coveredByLocalDeletion) {
      continue;
    }
    const remainingPatch = {
      ...state.patch,
      deletes: state.patch.deletes.filter((localDeletion) => !closureKeys.has(entityRefKey(localDeletion.root))),
    };
    if (!patchTouchesRefs(remainingPatch, closureKeys)) {
      continue;
    }
    savedDeletion.deletedRefs.forEach((ref) => blockedRefs.add(entityRefKey(ref)));
    const localRestorations = restorationIntentsForAffectedRefs(state.draft, savedDeletion.deletedRefs);
    const incompatibility = {
      id: `deletion:saved:${entityRefKey(savedDeletion.root)}`,
      kind: 'deletion' as const,
      direction: 'saved-deletion' as const,
      root: savedDeletion.root,
      affectedRefs: savedDeletion.deletedRefs,
      localRestorations,
      dependencyFingerprint: stableFingerprint({
        direction: 'saved-deletion',
        root: savedDeletion.root,
        affectedRefs: [...savedDeletion.deletedRefs].sort((left, right) =>
          compareCanonicalText(entityRefKey(left), entityRefKey(right))
        ),
        localRestorations,
        dependentFields: fieldRecords(state.draft)
          .filter((intent) => {
            const dependency = referencedItemForField(intent);
            return dependency && closureKeys.has(entityRefKey(dependency));
          })
          .map((intent) => ({ ...intent, latestValue: latestFields.get(fieldKey(intent)) })),
      }),
    };
    incompatibilities.push(incompatibility);
  }

  for (const deletion of state.patch.deletes) {
    if (blockedRefs.has(entityRefKey(deletion.root))) {
      continue;
    }
    const latestClosure = reviewedDeletionSet(latest, deletion.deletedRefs);
    if (latestClosure.length === 0) {
      continue;
    }
    const baselineKeys = new Set(deletion.deletedRefs.map(entityRefKey));
    const latestKeys = new Set(latestClosure.map(entityRefKey));
    const hasNewDescendants = latestClosure.some((ref) => !baselineKeys.has(entityRefKey(ref)));
    if (hasNewDescendants || refsChanged(baseline, latest, latestClosure)) {
      incompatibilities.push({
        id: `deletion:local:${entityRefKey(deletion.root)}`,
        kind: 'deletion',
        direction: 'local-deletion',
        root: deletion.root,
        affectedRefs: latestClosure,
        dependencyFingerprint: stableFingerprint({
          direction: 'local-deletion',
          root: deletion.root,
          baseline: deletion.deletedRefs,
          latest: latestClosure,
          changed: fieldRecords(latest)
            .filter((record) => fieldTouchesRefs(record, latestKeys))
            .sort((left, right) => compareCanonicalText(fieldKey(left), fieldKey(right))),
        }),
      });
    } else {
      deleteExact(proposed, latestClosure);
      reviewedDeletions.push({ kind: 'delete', root: deletion.root, deletedRefs: clone(latestClosure) });
    }
  }

  for (const intent of state.patch.sets) {
    if (fieldTouchesRefs(intent, blockedRefs)) {
      continue;
    }
    if (!entityExists(latest, intent.target)) {
      continue;
    }
    const key = fieldKey(intent);
    const baselineValue = baselineFields.get(key);
    const latestValue = latestFields.get(key);
    if (fieldsEqual(intent.field, baselineValue, latestValue)) {
      setField(proposed, intent);
    } else if (!fieldsEqual(intent.field, latestValue, intent.value)) {
      incompatibilities.push(
        fieldIncompatibility(intent.target, intent.field, baselineValue, latestValue, intent.value)
      );
    }
  }

  const placementDraft = clone(proposed);
  const placementRequests: PlacementRequest[] = [];
  for (const creation of creationsInMaterializationOrder(state.patch.creates)) {
    const target = entityForNew(creation.entity);
    const owner = containerOwner(creation.placement.container);
    if (owner && blockedRefs.has(entityRefKey(owner))) {
      continue;
    }
    if (entityExists(latest, target)) {
      continue;
    }
    addEntityData(placementDraft, creation.entity);
    placementRequests.push({ target, destination: creation.placement });
  }

  const latestMoves = new Map(latestDiff.placements.map((intent) => [entityRefKey(intent.target), intent]));
  for (const intent of state.patch.placements) {
    if (blockedRefs.has(entityRefKey(intent.target)) || !entityExists(latest, intent.target)) {
      continue;
    }
    placementRequests.push({ target: intent.target, destination: intent.destination });
  }

  const placementFailures = applyPlacementBatch(placementDraft, placementRequests);
  for (const failure of placementFailures) {
    if (failure.kind === 'placement') {
      const original = state.patch.placements.find((intent) =>
        sameRef(intent.target, failure.request.target)
      )?.original;
      incompatibilities.push(
        placementIncompatibility(
          failure.request.target,
          original,
          findPlacement(latest, failure.request.target),
          failure.request.destination,
          failure.reason,
          latest
        )
      );
    } else {
      const localOrder = getOrder(state.draft, failure.container) ?? [];
      const latestOrder = getOrder(latest, failure.container) ?? [];
      const id = `order:${containerKey(failure.container)}`;
      const incompatibility: RulebookOrderingIncompatibility = {
        id,
        kind: 'collection-order',
        container: failure.container,
        latestOrder,
        localOrder,
        dependencyFingerprint: stableFingerprint({ container: failure.container, latestOrder, localOrder }),
      };
      incompatibilities.push(incompatibility);
    }
  }
  const competingMoves =
    placementFailures.length === 0
      ? state.patch.placements.filter((intent) => {
          const savedMove = latestMoves.get(entityRefKey(intent.target));
          return (
            savedMove !== undefined &&
            !samePlacement(findPlacement(placementDraft, intent.target), findPlacement(latest, intent.target))
          );
        })
      : [];
  for (const intent of competingMoves) {
    incompatibilities.push(
      placementIncompatibility(
        intent.target,
        intent.original,
        findPlacement(latest, intent.target),
        intent.destination,
        'competing-move',
        latest
      )
    );
  }
  if (placementFailures.length === 0 && competingMoves.length === 0) {
    proposed = placementDraft;
  }

  if (state.baseline.revision !== state.latest.revision) {
    const localAnchorTargets = new Set([
      ...state.patch.sets.filter((intent) => intent.field === 'anchor').map((intent) => entityRefKey(intent.target)),
      ...state.patch.creates.map((intent) => entityRefKey(entityForNew(intent.entity))),
      ...state.patch.restorations.flatMap((intent) => snapshotRefs(intent.snapshot).map(entityRefKey)),
    ]);
    const latestAnchors = anchorEntries(latest);
    for (const local of anchorEntries(proposed).filter(({ ref }) => localAnchorTargets.has(entityRefKey(ref)))) {
      const collision = latestAnchors.find(({ ref, anchor }) => anchor === local.anchor && !sameRef(ref, local.ref));
      if (!collision) {
        continue;
      }
      const id = `anchor:${entityRefKey(local.ref)}`;
      const conflict: RulebookAnchorIncompatibility = {
        id,
        kind: 'anchor',
        target: local.ref,
        value: local.anchor,
        collidesWith: collision.ref,
        suggestedValue: anchorSuggestion(proposed, local.anchor),
        dependencyFingerprint: stableFingerprint({
          target: local.ref,
          value: local.anchor,
          collidesWith: collision.ref,
          namespace: [...latestAnchors].sort((left, right) =>
            compareCanonicalText(entityRefKey(left.ref), entityRefKey(right.ref))
          ),
        }),
      };
      incompatibilities.push(conflict);
    }
  }

  const deduplicated = incompatibilities.filter(
    (item, index, all) => all.findIndex((candidate) => candidate.id === item.id) === index
  );
  const candidateLedger = state.ledger.filter((approval) => {
    const incompatibility = deduplicated.find((item) => item.id === approval.incompatibilityId);
    return (
      incompatibility?.dependencyFingerprint === approval.dependencyFingerprint &&
      outcomeFits(incompatibility, approval, proposed)
    );
  });
  const comparisonDraft = clone(proposed);
  const restoredRoots: RulebookEntityRef[] = [];
  const approvalPlacements: PlacementRequest[] = [];

  for (const incompatibility of deduplicated) {
    const approval = candidateLedger.find((candidate) => candidate.incompatibilityId === incompatibility.id);
    if (!approval) {
      continue;
    }
    const outcome = approval.outcome;
    if (
      incompatibility.kind === 'field' &&
      ((incompatibility.field === 'anchor' && outcome.kind === 'anchor') ||
        ((incompatibility.field === 'title' || incompatibility.field === 'text') && outcome.kind === 'text') ||
        (incompatibility.field === 'control-values' && outcome.kind === 'control-values') ||
        outcome.kind === 'field-value')
    ) {
      setField(comparisonDraft, fieldIntent(incompatibility.target, incompatibility.field, outcome.value));
    } else if (incompatibility.kind === 'anchor' && outcome.kind === 'anchor') {
      setField(comparisonDraft, fieldIntent(incompatibility.target, 'anchor', outcome.value));
    } else if (incompatibility.kind === 'placement' && outcome.kind === 'placement') {
      approvalPlacements.push({ target: incompatibility.target, destination: outcome.destination });
    } else if (incompatibility.kind === 'collection-order' && outcome.kind === 'collection-order') {
      const order = getOrder(comparisonDraft, incompatibility.container);
      if (order) {
        order.splice(0, order.length, ...outcome.orderedIds);
      }
    } else if (incompatibility.kind === 'deletion' && incompatibility.direction === 'saved-deletion') {
      if (outcome.kind === 'restore-local-subtree' && incompatibility.localRestorations) {
        deleteExact(
          comparisonDraft,
          incompatibility.affectedRefs.filter((ref) => entityExists(comparisonDraft, ref))
        );
        for (const restoration of incompatibility.localRestorations) {
          restoreSnapshot(comparisonDraft, restoration.snapshot, restoration.placement);
          restoredRoots.push(restoration.root);
        }
        const restoredKeys = new Set(incompatibility.affectedRefs.map(entityRefKey));
        for (const record of fieldRecords(state.draft)) {
          const dependency = referencedItemForField(record);
          if (
            !dependency ||
            !restoredKeys.has(entityRefKey(dependency)) ||
            !entityExists(comparisonDraft, dependency)
          ) {
            continue;
          }
          const localChoiceChanged = state.patch.sets.some((intent) => fieldKey(intent) === fieldKey(record));
          /* Restore the dependent choice when deletion cleared it, while keeping another saved member's selection. */
          if (latestFields.get(fieldKey(record)) === undefined || localChoiceChanged) {
            setField(comparisonDraft, fieldIntent(record.target, record.field, record.value));
          }
        }
      }
    } else if (
      incompatibility.kind === 'deletion' &&
      incompatibility.direction === 'local-deletion' &&
      outcome.kind === 'keep-local-deletion'
    ) {
      deleteExact(comparisonDraft, incompatibility.affectedRefs);
      reviewedDeletions.push({
        kind: 'delete',
        root: incompatibility.root,
        deletedRefs: clone([...incompatibility.affectedRefs]),
      });
    }
  }
  const approvalFailures = applyPlacementBatch(comparisonDraft, approvalPlacements);
  const invalidAnchorApprovals = new Set<string>();
  for (const approval of candidateLedger) {
    const incompatibility = deduplicated.find((item) => item.id === approval.incompatibilityId);
    const target =
      incompatibility?.kind === 'anchor' || (incompatibility?.kind === 'field' && incompatibility.field === 'anchor')
        ? incompatibility.target
        : undefined;
    if (!target || approval.outcome.kind !== 'anchor' || approval.outcome.value === undefined) {
      continue;
    }
    const anchorValue = approval.outcome.value;
    if (anchorEntries(comparisonDraft).some(({ ref, anchor }) => !sameRef(ref, target) && anchor === anchorValue)) {
      invalidAnchorApprovals.add(approval.incompatibilityId);
    }
  }
  const validLedger = candidateLedger.filter((approval) => !invalidAnchorApprovals.has(approval.incompatibilityId));
  const allResolved =
    deduplicated.length > 0 && validLedger.length === deduplicated.length && approvalFailures.length === 0;

  return {
    autoDraft: proposed,
    comparisonDraft,
    incompatibilities: deduplicated,
    validLedger,
    allResolved,
    restoredRoots,
    reviewedDeletions,
  };
}

function placementIncompatibility(
  target: RulebookEntityRef,
  baseline: RulebookPlacement | undefined,
  latest: RulebookPlacement | undefined,
  local: RulebookPlacement,
  reason: RulebookPlacementIncompatibility['reason'],
  dependencyContents: RulebookContentsDraftV1
): RulebookPlacementIncompatibility {
  const normalized = resolveGap(dependencyContents, target, local);
  const destinationOrder = getOrder(dependencyContents, local.container) ?? [];
  return {
    id: `placement:${entityRefKey(target)}`,
    kind: 'placement',
    target,
    baseline,
    latest,
    local,
    reason,
    dependencyFingerprint: stableFingerprint({
      target: entityRefKey(target),
      targetExists: entityExists(dependencyContents, target),
      destination: containerKey(local.container),
      boundaries: normalized
        ? { afterId: normalized.afterId, beforeId: normalized.beforeId }
        : {
            afterId: local.afterId !== null && destinationOrder.includes(local.afterId) ? local.afterId : null,
            beforeId: local.beforeId !== null && destinationOrder.includes(local.beforeId) ? local.beforeId : null,
          },
    }),
  };
}

function outcomeFits(
  incompatibility: RulebookIncompatibility,
  approval: RulebookResolutionApproval,
  proposed: RulebookContentsDraftV1
): boolean {
  const outcome = approval.outcome;
  if (incompatibility.kind === 'field') {
    if (outcome.kind === 'field-value') {
      return setIntentSchema.safeParse({
        kind: 'set',
        target: incompatibility.target,
        field: incompatibility.field,
        value: outcome.value,
      }).success;
    }
    if (incompatibility.field === 'title' || incompatibility.field === 'text') {
      return outcome.kind === 'text' && typeof outcome.value === 'string';
    }
    if (incompatibility.field === 'control-values') {
      return outcome.kind === 'control-values' && outcome.value !== null && typeof outcome.value === 'object';
    }
    return outcome.kind === 'anchor' && (incompatibility.target.kind === 'block' || typeof outcome.value === 'string');
  }
  if (incompatibility.kind === 'anchor') {
    if (outcome.kind !== 'anchor' || outcome.value === undefined) {
      return false;
    }
    return !anchorEntries(proposed).some(
      ({ ref, anchor }) => !sameRef(ref, incompatibility.target) && anchor === outcome.value
    );
  }
  if (incompatibility.kind === 'placement') {
    return (
      outcome.kind === 'placement' && resolveGap(proposed, incompatibility.target, outcome.destination) !== undefined
    );
  }
  if (incompatibility.kind === 'collection-order') {
    const current = getOrder(proposed, incompatibility.container);
    return (
      outcome.kind === 'collection-order' &&
      sameContainer(outcome.container, incompatibility.container) &&
      current !== undefined &&
      current.length === outcome.orderedIds.length &&
      current.every((id) => outcome.orderedIds.includes(id))
    );
  }
  return incompatibility.direction === 'saved-deletion'
    ? outcome.kind === 'accept-saved-deletion' || outcome.kind === 'restore-local-subtree'
    : outcome.kind === 'keep-local-deletion' || outcome.kind === 'accept-latest-subtree';
}

/*
 * The reconciliation `stabilize` hands back describes the state it leaves behind only if pruning the ledger changed nothing.
 * A pruned approval was still applied to that reconciliation's comparison draft, so the state reconciles once more without it.
 */
function settled(state: ReadyState, reconciliation: Reconciliation, ledgerBefore: readonly unknown[]): Reconciliation {
  return reconciliation.validLedger.length === ledgerBefore.length ? reconciliation : reconcile(state);
}

function stabilize(state: ReadyState): Reconciliation {
  for (let pass = 0; pass < 3; pass += 1) {
    const ledgerBefore = state.ledger;
    const reconciliation = reconcile(state);
    state.ledger = reconciliation.validLedger;
    if (reconciliation.incompatibilities.length === 0) {
      if (state.baseline.revision !== state.latest.revision) {
        state.baseline = clone(state.latest);
        state.draft = reconciliation.autoDraft;
        state.patch = diffContents(state.latest.contents, state.draft, state.latest.revision, {
          restorationRoots: state.patch.restorations.map(({ root }) => root),
          reviewedDeletions: reconciliation.reviewedDeletions,
        });
        state.ledger = [];
        continue;
      }
      return settled(state, reconciliation, ledgerBefore);
    }
    if (reconciliation.allResolved) {
      state.baseline = clone(state.latest);
      state.draft = reconciliation.comparisonDraft;
      state.patch = diffContents(state.latest.contents, state.draft, state.latest.revision, {
        restorationRoots: reconciliation.restoredRoots,
        reviewedDeletions: reconciliation.reviewedDeletions,
      });
      state.ledger = [];
      continue;
    }
    return settled(state, reconciliation, ledgerBefore);
  }
  return reconcile(state);
}

/* A dispatch that ran `stabilize` hands on the reconciliation of the state it left behind instead of running it again. */
function readyResult(state: ReadyState, reconciliation: Reconciliation = reconcile(state)): RulebookEditorReadyResult {
  const validation = draftValidation(state.draft);
  const hasUnresolved = reconciliation.incompatibilities.length > 0;
  const saveCandidate = hasUnresolved ? undefined : validation.candidate;
  const hasChanges = patchHasChanges(state.patch) || !sameSettings(state.settings, state.latest.settings);
  const settingsConflict =
    !sameSettings(state.settings, state.settingsBaseline) &&
    !sameSettings(state.latest.settings, state.settingsBaseline) &&
    !sameSettings(state.settings, state.latest.settings);
  const canSave = Boolean(saveCandidate && hasChanges && !settingsConflict && !state.isSaving);
  return publish({
    status: 'ready',
    settings: state.settings,
    settingsConflict,
    hasLocalChanges: hasChanges,
    draft: state.draft,
    comparisonDraft: reconciliation.comparisonDraft,
    latest: state.latest,
    diagnostics: validation.diagnostics,
    saveCandidate,
    incompatibilities: reconciliation.incompatibilities,
    resolutionLedger: reconciliation.validLedger,
    rebasedPatch: state.patch,
    canSave,
    isSaving: state.isSaving,
    saveRequest: state.saveInFlight
      ? {
          expectedRevision: state.saveInFlight.revision,
          contents: state.saveInFlight.contents,
          settings: state.saveInFlight.settings,
        }
      : canSave && saveCandidate
        ? { expectedRevision: state.latest.revision, contents: saveCandidate, settings: state.settings }
        : undefined,
    operationError: state.operationError,
  });
}

const pageFingerprints = new WeakMap<RulebookPageDraft, string>();

function pageFingerprint(page: RulebookPageDraft): string {
  const known = pageFingerprints.get(page);
  if (known !== undefined) {
    return known;
  }
  const fingerprint = stableFingerprint(page);
  pageFingerprints.set(page, fingerprint);
  return fingerprint;
}

/*
 * Field edits reuse published Pages; imports may supply fresh objects for the same content.
 * Both retain the state's unchanged Pages, while changed inputs are copied before the manager owns them.
 */
function copyChangedPages(previous: RulebookContentsDraftV1, next: RulebookContentsDraftV1): RulebookContentsDraftV1 {
  const copied = clone({ ...next, pagesById: {} }) as RulebookContentsDraftV1;
  for (const [pageId, page] of Object.entries(next.pagesById)) {
    const known = previous.pagesById[pageId];
    if (known === page) {
      copied.pagesById[pageId] = known;
      continue;
    }
    const owned = clone(page);
    copied.pagesById[pageId] = known && pageFingerprint(known) === pageFingerprint(owned) ? known : owned;
  }
  return copied;
}

/*
 * Save may store a Cover image after its request was captured.
 * Acknowledge that generated value on the request and on any local Cover that still names the same source, before rebasing the author's later edits.
 */
function acknowledgeSavedCoverImages(
  request: RulebookContentsV1,
  draft: RulebookContentsDraftV1,
  saved: RulebookContentsV1
) {
  const acknowledged = clone(request);
  const local = clone(draft);
  for (const page of Object.values(acknowledged.pagesById)) {
    const savedPage = saved.pagesById[page.id];
    if (page.layoutId !== 'cover' || savedPage?.layoutId !== 'cover') {
      continue;
    }
    const requestedCover = page.controlValues.cover;
    const requestedSource = (
      requestedCover.backgroundImageUrl ??
      requestedCover.backgroundImage?.sourceUrl ??
      ''
    ).trim();
    const image = savedPage.controlValues.cover.backgroundImage;
    if (image !== undefined && image.sourceUrl !== requestedSource) {
      continue;
    }
    if (requestedCover.backgroundImage === undefined && image === undefined) {
      continue;
    }
    if (image === undefined) {
      delete requestedCover.backgroundImage;
    } else {
      requestedCover.backgroundImage = clone(image);
    }
    const localPage = local.pagesById[page.id];
    if (localPage?.layoutId !== 'cover') {
      continue;
    }
    const localCover = localPage.controlValues.cover;
    const localSource = (localCover.backgroundImageUrl ?? localCover.backgroundImage?.sourceUrl ?? '').trim();
    if (localSource === requestedSource) {
      if (image === undefined) {
        delete localCover.backgroundImage;
      } else {
        localCover.backgroundImage = clone(image);
      }
    }
  }
  return { acknowledged, local };
}

function sameSettings(left: RulebookSettings | undefined, right: RulebookSettings | undefined) {
  return stableFingerprint(left ?? DEFAULT_RULEBOOK_SETTINGS) === stableFingerprint(right ?? DEFAULT_RULEBOOK_SETTINGS);
}

function receiveSettings(state: ReadyState, saved: SavedRulebookRevision, acknowledged = false) {
  const incoming = saved.settings ?? DEFAULT_RULEBOOK_SETTINGS;
  if (acknowledged) {
    if (sameSettings(state.settings, state.saveInFlight?.settings)) {
      state.settings = clone(incoming);
    }
    state.settingsBaseline = clone(incoming);
  } else if (sameSettings(state.settings, state.settingsBaseline) || sameSettings(state.settings, incoming)) {
    state.settings = clone(incoming);
    state.settingsBaseline = clone(incoming);
  }
}

function dispatchReady(
  state: ReadyState,
  action: RulebookEditorAction,
  authoritativeRevision?: SavedRulebookRevision
): Reconciliation | undefined {
  state.operationError = undefined;
  if (action.kind === 'save-failed') {
    state.isSaving = false;
    state.saveInFlight = undefined;
    state.operationError = action.message;
    return undefined;
  }
  if (action.kind === 'receive-latest' || action.kind === 'save-stale') {
    if (!authoritativeRevision) {
      throw new Error('The incoming saved revision was not validated');
    }
    if (action.kind === 'receive-latest' && state.saveInFlight) {
      const { acknowledged, local } = acknowledgeSavedCoverImages(
        state.saveInFlight.contents,
        state.draft,
        authoritativeRevision.contents
      );
      /* The subscription can acknowledge this Save before its reply, including a local edit back to the old value. */
      if (stableFingerprint(acknowledged) === stableFingerprint(authoritativeRevision.contents)) {
        state.patch = diffContents(acknowledged, local, state.saveInFlight.revision);
        state.baseline = { revision: state.saveInFlight.revision, contents: acknowledged };
        state.draft = local;
      }
    }
    receiveSettings(
      state,
      authoritativeRevision,
      Boolean(state.saveInFlight && sameSettings(state.saveInFlight.settings, authoritativeRevision.settings))
    );
    state.latest = clone(authoritativeRevision);
    if (action.kind === 'save-stale') {
      state.isSaving = false;
      state.saveInFlight = undefined;
    }
    rememberPageLayouts(state, state.latest.contents);
    return stabilize(state);
  }
  if (action.kind === 'save-succeeded') {
    if (!authoritativeRevision) {
      throw new Error('The saved result was not validated');
    }
    const saved = clone(authoritativeRevision);
    const saveInFlight = state.saveInFlight;
    receiveSettings(state, saved, Boolean(saveInFlight));
    if (saveInFlight) {
      const { acknowledged, local } = acknowledgeSavedCoverImages(saveInFlight.contents, state.draft, saved.contents);
      state.patch = diffContents(acknowledged, local, saveInFlight.revision);
      state.baseline = { revision: saveInFlight.revision, contents: acknowledged };
      state.draft = local;
      state.latest = clone(saved);
    } else {
      state.baseline = clone(saved);
      state.latest = clone(saved);
      state.draft = clone(saved.contents) as RulebookContentsDraftV1;
      state.patch = emptyPatch(saved.revision);
    }
    state.ledger = [];
    state.isSaving = false;
    state.saveInFlight = undefined;
    rememberPageLayouts(state, state.draft);
    return stabilize(state);
  }
  if (action.kind === 'begin-save') {
    const result = readyResult(state);
    if (!result.canSave || !result.saveRequest) {
      throw new Error('Save is not available for the current Rulebook draft');
    }
    state.saveInFlight = {
      revision: result.saveRequest.expectedRevision,
      settings: clone(result.saveRequest.settings),
      contents: clone(result.saveRequest.contents),
    };
    state.isSaving = true;
    return undefined;
  }
  if (action.kind === 'resolve') {
    state.ledger = [
      ...state.ledger.filter((approval) => approval.incompatibilityId !== action.approval.incompatibilityId),
      clone(action.approval),
    ];
    return stabilize(state);
  }

  if (action.kind === 'replace-settings') {
    state.settings = rulebookSettingsSchema.parse(action.settings);
    return undefined;
  }
  if (action.kind === 'discard-draft') {
    if (state.isSaving) {
      throw new Error('Wait for Save before discarding this draft.');
    }
    state.baseline = clone(state.latest);
    state.draft = clone(state.latest.contents);
    state.settings = clone(state.latest.settings ?? DEFAULT_RULEBOOK_SETTINGS);
    state.settingsBaseline = clone(state.settings);
    state.patch = emptyPatch(state.latest.revision);
    state.ledger = [];
    return stabilize(state);
  }
  if (action.kind === 'resolve-settings') {
    if (action.choice === 'saved') {
      state.settings = clone(state.latest.settings ?? DEFAULT_RULEBOOK_SETTINGS);
    }
    state.settingsBaseline = clone(state.latest.settings ?? DEFAULT_RULEBOOK_SETTINGS);
    return undefined;
  }
  if (action.kind === 'replace-draft') {
    if (action.settings) {
      state.settings = rulebookSettingsSchema.parse(action.settings);
    }
    const layoutIssue = immutableLayoutError(state.knownPageLayouts, action.draft);
    if (layoutIssue) {
      throw new Error(layoutIssue);
    }
  }
  const nextDraft = action.kind === 'replace-draft' ? copyChangedPages(state.draft, action.draft) : clone(state.draft);
  if (action.kind === 'create') {
    const target = addEntityData(nextDraft, action.entity);
    const failures = applyPlacementBatch(nextDraft, [{ target, destination: action.placement }]);
    if (failures.length > 0) {
      throw new Error('The new entity needs a valid destination gap');
    }
  } else if (action.kind === 'delete') {
    const closure = ownedClosure(nextDraft, action.root);
    if (closure.length === 0) {
      throw new Error('The entity to delete does not exist');
    }
    deleteExact(nextDraft, closure);
  } else if (action.kind === 'place') {
    const failures = applyPlacementBatch(nextDraft, [{ target: action.target, destination: action.destination }]);
    if (failures.length > 0) {
      throw new Error('The destination gap is not valid for this entity');
    }
  }

  const structuralIssue = structuralError(nextDraft);
  if (structuralIssue) {
    throw new Error(structuralIssue);
  }
  state.draft = nextDraft;
  rememberPageLayouts(state, state.draft);
  state.patch = diffContents(state.baseline.contents, state.draft, state.baseline.revision, {
    restorationRoots: state.patch.restorations.map(({ root }) => root),
    reviewedDeletions: state.patch.deletes,
  });
  return stabilize(state);
}

function unsupportedManager(unsupported: { received: unknown; message: string }): RulebookEditorStateManager {
  const result = (): RulebookEditorResult => ({
    status: 'unsupported',
    received: clone(unsupported.received),
    message: unsupported.message,
    canSave: false,
    isSaving: false,
  });
  return {
    get result() {
      return result();
    },
    replacementIssue() {
      return unsupported.message;
    },
    dispatch() {
      return result();
    },
  };
}

function operationErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'The Rulebook edit could not be applied.';
}

function failedReadyResult(state: ReadyState): RulebookEditorReadyResult {
  return {
    status: 'ready',
    settings: clone(state.settings),
    settingsConflict: false,
    hasLocalChanges: true,
    draft: clone(state.draft),
    comparisonDraft: clone(state.draft),
    latest: clone(state.latest),
    diagnostics: [],
    incompatibilities: [],
    resolutionLedger: clone(state.ledger),
    rebasedPatch: clone(state.patch),
    canSave: false,
    isSaving: state.isSaving,
    operationError: state.operationError,
  };
}

function safeReadyResult(state: ReadyState): RulebookEditorReadyResult {
  try {
    return readyResult(state);
  } catch (error) {
    state.operationError = operationErrorMessage(error);
    return failedReadyResult(state);
  }
}

function schemaVersionOf(value: unknown): unknown {
  return value && typeof value === 'object' && 'schemaVersion' in value
    ? (value as { schemaVersion?: unknown }).schemaVersion
    : undefined;
}

/**
 * The browser editor membrane.
 * Callers provide one saved revision, then dispatch semantic editor or save-lifecycle actions;
 * reconciliation, patch compaction, approvals, and eligibility stay inside.
 */
export function createRulebookEditorStateManager(saved: SavedRulebookRevision): RulebookEditorStateManager {
  const contents = rulebookContentsV1Schema.safeParse(saved.contents);
  if (!contents.success) {
    const version = schemaVersionOf(saved.contents);
    return unsupportedManager({
      received: saved,
      message:
        version !== undefined && version !== 1
          ? 'This Rulebook uses a schema version this application does not support. Reload or use a compatible application version.'
          : 'This Rulebook contains invalid saved data and cannot be edited or saved. Reload without discarding the received data.',
    });
  }

  const settings = rulebookSettingsSchema.parse(saved.settings ?? DEFAULT_RULEBOOK_SETTINGS);
  const baseline = { revision: saved.revision, contents: contents.data, settings };
  let core: ReadyState = {
    settings: clone(settings),
    settingsBaseline: clone(settings),
    baseline,
    latest: clone(baseline),
    draft: clone(contents.data),
    patch: emptyPatch(saved.revision),
    ledger: [],
    knownPageLayouts: pageLayoutMemory(contents.data),
    isSaving: false,
  };
  let unsupported: { received: unknown; message: string } | undefined;
  let cachedResult = safeReadyResult(core);

  return {
    get result() {
      return unsupported ? unsupportedManager(unsupported).result : cachedResult;
    },
    replacementIssue(contents) {
      return unsupported?.message ?? immutableLayoutError(core.knownPageLayouts, contents);
    },
    dispatch(action) {
      if (unsupported) {
        return unsupportedManager(unsupported).result;
      }
      const receivedRevision =
        action.kind === 'receive-latest' || action.kind === 'save-stale'
          ? action.latest
          : action.kind === 'save-succeeded'
            ? action.saved
            : undefined;
      let authoritativeRevision: SavedRulebookRevision | undefined;
      if (receivedRevision) {
        const incoming = rulebookContentsV1Schema.safeParse(receivedRevision.contents);
        const layoutIssue = incoming.success ? immutableLayoutError(core.knownPageLayouts, incoming.data) : undefined;
        if (!incoming.success || layoutIssue) {
          unsupported = {
            received: receivedRevision,
            message:
              layoutIssue ??
              'This saved Rulebook revision is unsupported or invalid. Reload or use a compatible application version before editing.',
          };
          return unsupportedManager(unsupported).result;
        }
        authoritativeRevision = {
          revision: receivedRevision.revision,
          contents: incoming.data,
          settings: rulebookSettingsSchema.parse(
            receivedRevision.settings ?? core.latest.settings ?? DEFAULT_RULEBOOK_SETTINGS
          ),
        };
      }
      /* State operations replace top-level values and mutate only working copies, so failure can discard the candidate. */
      const candidate = { ...core };
      try {
        const reconciliation = dispatchReady(candidate, action, authoritativeRevision);
        const result = readyResult(candidate, reconciliation);
        core = candidate;
        cachedResult = result;
        return cachedResult;
      } catch (error) {
        core = { ...core, operationError: operationErrorMessage(error) };
        cachedResult = safeReadyResult(core);
        return cachedResult;
      }
    },
  };
}
