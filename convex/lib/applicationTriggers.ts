import { Triggers } from 'convex-helpers/server/triggers';

import type { DataModel } from '../_generated/dataModel';
import type { MutationCtx } from '../_generated/server';
import { registerBackgroundUseTriggers } from './backgroundUses';
import { registerBoardReadinessTriggers } from './boardReadiness';
import { registerCatalogueTriggers } from './catalogueEntries';
import { registerCustomBoardSkinTriggers } from './customBoardSkins';
import { registerFactionCardTriggers } from './factionCards';
import { registerFactionFamilyTriggers } from './factionFamilies';
import { registerPlayGameEntryTriggers } from './playSeatPass';
import { registerProfileActivityTriggers } from './profileActivity';
import { registerProfileDiscoveryTriggers } from './profileDiscovery';
import { registerPublicationJobListingTriggers } from './publicationJobListings';
import { registerStandingsTriggers } from './standings';
import { registerStatisticsTriggers } from './statistics';

export const applicationTriggers = new Triggers<DataModel, MutationCtx>();

registerStatisticsTriggers(applicationTriggers);
registerProfileActivityTriggers(applicationTriggers);
registerProfileDiscoveryTriggers(applicationTriggers);
/* After the activity triggers, whose counts a person's standing reads. */
registerStandingsTriggers(applicationTriggers);

registerBoardReadinessTriggers(applicationTriggers);
registerCustomBoardSkinTriggers(applicationTriggers);
registerCatalogueTriggers(applicationTriggers);
registerFactionCardTriggers(applicationTriggers);
registerFactionFamilyTriggers(applicationTriggers);

registerBackgroundUseTriggers(applicationTriggers);
registerPublicationJobListingTriggers(applicationTriggers);
registerPlayGameEntryTriggers(applicationTriggers);
