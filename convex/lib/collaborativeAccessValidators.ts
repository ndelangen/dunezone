import { zodToConvex } from 'convex-helpers/server/zod4';
import { v } from 'convex/values';
import type { Infer } from 'convex/values';

import { assetCaptureStatusSchema } from '../../src/shared/asset-publishing/captureStatus';
import { cardFrontPresetSchema } from '../../src/shared/assets/cardFrontPresets';
import { backgroundPresetSchema } from '../../src/shared/backgrounds/schema';
import schema from '../schema';
import { catalogueFactionDataValidator, factionCardImagesValidator, factionDataValidator } from './factionData';
import { rulebookListEntryValidator } from './rulebookList';
import { videoCardValidator } from './videoCards';

/**
 * Document validators derive from their authority, 'convex/schema.ts' (ADR-0002);
 * faction 'data' derives from the canonical faction Zod schema.
 * Do not restate table shapes by hand here.
 */
export function docValidator<Table extends keyof typeof schema.tables>(table: Table) {
  return schema.doc(table);
}

const groupValidator = docValidator('groups');

export const groupMemberValidator = docValidator('group_members');

export const membershipCommandAcknowledgementValidator = v.object({
  membershipId: v.id('group_members'),
  status: v.union(v.literal('pending'), v.literal('active'), v.literal('removed'), v.literal('invited')),
});

const profileValidator = docValidator('profiles');

const factionValidator = docValidator('factions').extend({ data: factionDataValidator });

const rulesetValidator = docValidator('rulesets');

const publicViewerValidator = v.union(
  v.object({ kind: v.literal('anonymous') }),
  v.object({
    kind: v.literal('authenticated'),
    membership: v.union(v.literal('none'), v.literal('pending'), v.literal('active')),
  })
);

const assignedGroupSummaryValidator = v.object({
  id: v.id('groups'),
  name: v.string(),
  slug: v.string(),
});

/** The viewer's membership of one Group, as `groups.viewerMembership` returns it. `removed` reads as `none`. */
export const viewerMembershipStateValidator = v.union(v.literal('none'), v.literal('pending'), v.literal('active'));

const rulesetSummaryValidator = v.object({
  id: v.id('rulesets'),
  name: v.string(),
  slug: v.string(),
});

/** A ruleset's question count and how many of them have an accepted answer. */
export const rulesetFaqCountsValidator = v.object({ questions: v.number(), answered: v.number() });

/*
 * A ruleset cited with its picture, on a faction card or in someone's FAQ activity: the summary plus one folded cover URL, never the fields it was folded from.
 * How a cover is stored stays a server concern, so retiring the legacy column changes the fold and not this shape.
 * The plain summary above stays as it is: the faction page and the catalogue's toolbar use it and cite no cover.
 */
export const rulesetCitationValidator = v.object({
  id: v.id('rulesets'),
  name: v.string(),
  slug: v.string(),
  coverThumbUrl: v.union(v.string(), v.null()),
});

const profileSummaryValidator = v.object({
  id: v.id('profiles'),
  slug: v.string(),
  username: v.union(v.string(), v.null()),
  avatar_url: v.union(v.string(), v.null()),
});

/** The Profile summary chip (see CONTEXT.md); derive from this, never restate. */
export type ProfileSummary = Infer<typeof profileSummaryValidator>;

/** One invitation as the Group's active members see it: who was invited, by whom, and when. */
export const groupInvitationValidator = v.object({
  membershipId: v.id('group_members'),
  user: profileSummaryValidator,
  invitedBy: v.union(profileSummaryValidator, v.null()),
  invitedAt: v.string(),
});

/** One invitation as the invited person sees it: the Group that asked, who asked, and when. */
export const viewerInvitationValidator = v.object({
  membershipId: v.id('group_members'),
  group: assignedGroupSummaryValidator,
  invitedBy: v.union(profileSummaryValidator, v.null()),
  invitedAt: v.string(),
});

/** A profile an active member may invite into a Group, or that may take over a deleting account's ownership: enough to pick it. */
export const pickableProfileValidator = v.object({
  profileId: v.id('profiles'),
  userId: v.id('users'),
  slug: v.string(),
  username: v.string(),
  avatarUrl: v.union(v.string(), v.null()),
});

const groupViewerAccessValidator = v.object({
  kind: v.literal('group'),
  viewer: publicViewerValidator,
  capabilities: v.object({
    requestMembership: v.boolean(),
    rename: v.boolean(),
    delete: v.boolean(),
    addMember: v.boolean(),
  }),
});

const factionViewerAccessValidator = groupAssociatedViewerAccessValidator('faction');
const rulesetViewerAccessValidator = groupAssociatedViewerAccessValidator('ruleset');
const assetViewerAccessValidator = groupAssociatedViewerAccessValidator('asset');

/** One member as the Group page lists them, the same for every viewer. */
const rosterMemberValidator = v.object({
  membershipId: v.id('group_members'),
  user: profileSummaryValidator,
  status: v.union(v.literal('pending'), v.literal('active')),
  requestedAt: v.string(),
  isGroupOwner: v.boolean(),
});

/** One capability surface for every Group-associated asset kind (see CONTEXT.md): factions, rulesets, and community Assets. */
function groupAssociatedViewerAccessValidator<Kind extends 'faction' | 'ruleset' | 'asset'>(kind: Kind) {
  return v.object({
    kind: v.literal(kind),
    assignedGroup: v.union(assignedGroupSummaryValidator, v.null()),
    viewer: publicViewerValidator,
    capabilities: v.object({
      requestMembership: v.boolean(),
      edit: v.boolean(),
      rename: v.boolean(),
      changeGroup: v.boolean(),
      delete: v.boolean(),
    }),
  });
}

export const assetPublishingValidator = v.object({
  status: v.union(v.literal('current'), v.null()),
  captureStatus: v.union(zodToConvex(assetCaptureStatusSchema), v.null()),
  publicationHref: v.union(v.string(), v.null()),
  lastPublishedAt: v.union(v.number(), v.null()),
});

/**
 * The faction page, the same for every viewer.
 * `assignedGroup` is the faction's live Group or null;
 * the browser combines it and `faction.owner_id` with the viewer to decide what they may do.
 */
export const factionDetailPageValidator = v.object({
  cardFrontPresets: v.optional(v.array(zodToConvex(cardFrontPresetSchema))),
  backgrounds: v.optional(v.array(zodToConvex(backgroundPresetSchema))),
  faction: factionValidator,
  owner: v.union(profileValidator, v.null()),
  assetPublishing: assetPublishingValidator,
  assignedGroup: v.union(assignedGroupSummaryValidator, v.null()),
  /** The Faction the variant belongs to, as its access facts: who maintains the shared fields. Null until the variant is given one. */
  family: v.union(
    docValidator('faction_families')
      .pick('_id', 'owner_id', 'is_deleted')
      .extend({ assignedGroup: v.union(assignedGroupSummaryValidator, v.null()) }),
    v.null()
  ),
  rulesets: v.array(rulesetSummaryValidator),
});

/**
 * A catalogue-shaped faction row: what '/factions', a ruleset's faction rail and a profile's faction list put on the wire.
 * Deliberately not a whole faction.
 * It carries what 'FactionCard' draws, what links and sorts the row, and the rulesets that caption it;
 * 'factions.pageBySlug' remains the contract for anything that needs the authored blob.
 */
export const catalogueFactionValidator = schema.tables.factions.validator
  .pick('slug', 'created_at', 'updated_at')
  .extend({
    _id: v.id('factions'),
    data: catalogueFactionDataValidator,
    rulesets: v.array(rulesetCitationValidator),
    /** The addresses of the pictures the card draws; members are keyed by member id (see `faction_cards.images`). */
    images: factionCardImagesValidator,
  });

/** The ruleset and its factions, the same for every viewer. */
export const rulesetPageValidator = v.object({
  ruleset: rulesetValidator,
  factions: v.array(catalogueFactionValidator),
});

const faqAnswerValidator = docValidator('faq_answers');

const faqItemValidator = docValidator('faq_items');

export const faqListDetailsValidator = v.object({
  accepted_answer: v.union(v.object({ excerpt: v.string() }), v.null()),
  answerers: v.array(v.union(profileSummaryValidator, v.null())),
  references: v.array(
    v.union(
      v.object({ kind: v.literal('faction'), name: v.string(), slug: v.string() }),
      v.object({ kind: v.literal('asset'), name: v.string(), slug: v.string(), type: v.string() })
    )
  ),
  has_more_references: v.boolean(),
  has_more_answers: v.boolean(),
});

export type FaqListDetails = Infer<typeof faqListDetailsValidator>;

const faqQuestionWithAnswersValidator = faqItemValidator.extend({
  faq_answers: v.array(faqAnswerValidator),
  asker_profile: v.union(profileSummaryValidator, v.null()),
});

export const faqListItemValidator = faqQuestionWithAnswersValidator.extend({
  list_details: faqListDetailsValidator,
});

export const relatedFaqItemValidator = faqListItemValidator.extend({
  ruleset: v.object({ id: v.id('rulesets'), name: v.string(), slug: v.string() }),
});

const profileFaqQuestionValidator = faqItemValidator.extend({
  ruleset: rulesetCitationValidator,
});

const profileFaqAnswerValidator = faqAnswerValidator.extend({
  faq_item: v.object({
    id: v.id('faq_items'),
    slug: v.string(),
    question: v.string(),
    ruleset_id: v.id('rulesets'),
    asked_by: v.id('users'),
    accepted_answer_id: v.union(v.id('faq_answers'), v.null()),
  }),
  asker_profile: v.union(profileSummaryValidator, v.null()),
  ruleset: rulesetCitationValidator,
});

const profileFaqListPageValidator = v.object({
  items: v.array(relatedFaqItemValidator),
  page: v.number(),
  pageCount: v.number(),
});

/** A profile page, the same for every viewer. */
export const profilePageValidator = v.object({
  profile: profileValidator,
  noindex: v.optional(v.literal(true)),
  faqAsked: v.array(profileFaqQuestionValidator),
  faqAnswers: v.array(profileFaqAnswerValidator),
  faqLists: v.object({ asked: profileFaqListPageValidator, answered: profileFaqListPageValidator }),
  /** The newest few of the member's factions; the catalogue narrowed to the member holds the rest. */
  factionPreview: v.array(catalogueFactionValidator),
  /** How many live factions the member has, counted from the catalogue's list for them. */
  factionCount: v.number(),
  /** How many of them the catalogue already lists for the member; below `factionCount` only until its backfill has run. */
  listedFactionCount: v.number(),
  groupSummaries: v.array(assignedGroupSummaryValidator),
  /** The reviewed videos the member plays in, latest recording first. */
  playedVideos: v.array(videoCardValidator),
});

/** One slotted asset: enough to name it and link to it, and deliberately not enough to draw it. A slot list is not a catalogue. */
export const rulesetAssetSlotValidator = v.object({
  slot: v.string(),
  asset: v.object({
    id: v.id('assets'),
    type: v.string(),
    slug: v.string(),
    name: v.string(),
  }),
});

/**
 * The ruleset detail page, the same for every viewer.
 * `assignedGroup` is the ruleset's live Group or null;
 * the browser combines it and `ruleset.owner_id` with the viewer.
 */
export const rulesetPublicDetailPageValidator = v.union(
  v.object({
    ruleset: rulesetValidator,
    assignedGroup: v.union(assignedGroupSummaryValidator, v.null()),
    /** The first few factions in the ruleset's own order; the rest are in the catalogue under this ruleset's filter. */
    factionPreview: v.array(catalogueFactionValidator),
    /** Live factions in this ruleset, from the catalogue's list for it. */
    factionCount: v.number(),
    /** The newest few questions; the rest are on the ruleset's FAQ page. */
    faqPreview: v.array(faqListItemValidator),
    faqCounts: rulesetFaqCountsValidator,
    owner: v.union(profileSummaryValidator, v.null()),
    assetSlots: v.array(rulesetAssetSlotValidator),
    board: v.union(
      v.object({
        id: v.id('assets'),
        type: v.string(),
        slug: v.string(),
        name: v.string(),
        previewHref: v.union(v.string(), v.null()),
      }),
      v.null()
    ),
    rulebooks: v.array(rulebookListEntryValidator),
    /** The latest few videos that teach this ruleset. */
    teachings: v.array(videoCardValidator),
  }),
  v.null()
);

/**
 * The Group page, the same for every viewer.
 * The browser combines `group.created_by` and each member's `isGroupOwner` with the viewer to decide what they may do.
 */
export const groupPageValidator = v.object({
  group: groupValidator,
  factions: v.array(factionValidator),
  /** The address of each faction's published token, by faction id. */
  faction_tokens: v.record(v.id('factions'), v.string()),
  rulesets: v.array(rulesetValidator),
  owner: v.union(profileSummaryValidator, v.null()),
  roster: v.array(rosterMemberValidator),
});

export {
  factionValidator,
  factionViewerAccessValidator,
  rulesetViewerAccessValidator,
  rulesetSummaryValidator,
  assignedGroupSummaryValidator,
  assetViewerAccessValidator,
  groupValidator,
  groupViewerAccessValidator,
  profileValidator,
  profileSummaryValidator,
  publicViewerValidator,
  rulesetValidator,
};
