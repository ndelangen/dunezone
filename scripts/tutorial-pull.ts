import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { ConvexHttpClient } from 'convex/browser';

import { api } from '../convex/_generated/api';
import { assetSupplySchema, factionDefinitionSchema, rulesetSupplySchema } from '../src/shared/play/capture';
import { playDraftableFactionsSchema } from '../src/shared/play/drafting';
import { TUTORIAL_RECIPE } from '../src/shared/tutorial/recipe';
import { tutorialSpiceBlows } from './lib/tutorialSpiceBlows';

/*
 * Copies the tutorial's content from the public catalogue: the answers the game Worker reads when it creates the tutorial game.
 * Only public queries, the same ones a signed-out visitor's game reads. Writes the catalogue and its small spice-blow lookup beside it.
 * Usage: TUTORIAL_CONVEX_URL=<the site's Convex URL> bun run tutorial:pull
 */

const OUTPUT = path.join(import.meta.dirname, '../src/app/routes/_app/tutorial/setup/catalogue.json');

const url = process.env.TUTORIAL_CONVEX_URL;
if (!url) {
  throw new Error('Set TUTORIAL_CONVEX_URL to the Convex deployment whose public catalogue the tutorial copies.');
}
const client = new ConvexHttpClient(url);
/* This short-lived client pins every read to one timestamp so a catalogue edit cannot split the pull across revisions. */
const query = client.consistentQuery.bind(client);
const { ruleset } = TUTORIAL_RECIPE;
/* Each answer is checked as the Worker will read it, and kept exactly as the catalogue sent it, since the Worker parses it again. */
const checked = <Value>(schema: { parse: (value: unknown) => Value }, raw: unknown) => ({
  raw,
  value: schema.parse(raw),
});

const { raw: rulesetSupply, value: supply } = checked(
  rulesetSupplySchema.nullable(),
  await query(api.playCatalogue.rulesetSupply, { rulesetId: ruleset.id })
);
if (supply?.ruleset.slug !== ruleset.slug) {
  throw new Error(`The catalogue has no ruleset ${ruleset.slug} at ${ruleset.id}.`);
}
const assets: Record<string, unknown> = {};
const suppliedAssets = supply.slots.map(({ asset }) => asset);
if (supply.defaultStorm) {
  suppliedAssets.push(supply.defaultStorm);
}
for (const { type, slug } of suppliedAssets) {
  const key = `${type}/${slug}`;
  if (Object.hasOwn(assets, key)) {
    continue;
  }
  const { raw, value } = checked(
    assetSupplySchema.nullable(),
    await query(api.playCatalogue.assetSupply, { type, slug })
  );
  if (!value) {
    throw new Error(`The ruleset uses ${key}, which the catalogue does not supply.`);
  }
  assets[key] = raw;
}
const { raw: draftableFactions, value: draftable } = checked(
  playDraftableFactionsSchema,
  await query(api.playCatalogue.draftableFactions, { rulesetId: ruleset.id })
);
/* The recipe names each Faction by its own address; a draft row is a variant, so the row is found through its Faction, preferring a variant the ruleset links. */
const addresses = new Set<string>(TUTORIAL_RECIPE.factions.map(({ address }) => address));
const byFaction = new Map<string, (typeof draftable.factions)[number]>();
const seenFamilies = new Set<string>();
for (const faction of [...draftable.factions].sort((a, b) => Number(b.linked) - Number(a.linked))) {
  const familyId = faction.familyId ?? faction.id;
  if (seenFamilies.has(familyId)) {
    continue;
  }
  seenFamilies.add(familyId);
  const address = await query(api.factions.pageSlug, { id: familyId });
  if (address && addresses.delete(address)) {
    byFaction.set(address, faction);
  }
  if (addresses.size === 0) {
    break;
  }
}
const factions: Record<string, unknown> = {};
/* Kept by the recording's name for each, so the recording finds its draft row through the definition's id. */
for (const { slug, address } of TUTORIAL_RECIPE.factions) {
  const entry = byFaction.get(address);
  if (!entry?.published) {
    throw new Error(`The faction ${address} is not in the draft, or its token is not published.`);
  }
  factions[slug] = checked(
    factionDefinitionSchema,
    await query(api.playCatalogue.factionDefinition, { factionId: entry.id })
  ).raw;
}

await mkdir(path.dirname(OUTPUT), { recursive: true });
await writeFile(
  OUTPUT,
  `${JSON.stringify(
    {
      pulledFrom: new URL(url).hostname,
      pulledAt: new Date().toISOString(),
      rulesetSupply,
      assetSupply: assets,
      draftableFactions,
      factionDefinitions: factions,
    },
    null,
    2
  )}\n`
);
await writeFile(
  path.join(path.dirname(OUTPUT), 'spiceBlows.json'),
  `${JSON.stringify(tutorialSpiceBlows(assets['deck/dreamrules-spice-deck']), null, 2)}\n`
);
console.log(
  `Wrote ${path.relative(process.cwd(), OUTPUT)}: ${Object.keys(assets).length} assets, ${Object.keys(factions).length} factions.`
);
