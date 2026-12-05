import { phaseDeclarationSchema } from '@shared/factions/extraPhases';
import { assetSupplySchema, factionDefinitionSchema } from '@shared/play/capture';
import { composeTurn, phaseAt, STANDARD_PHASES } from '@shared/play/phases';
import { isTroopStack } from '@shared/play/troop';
import { TUTORIAL_CHECKPOINTS, TUTORIAL_RECIPE } from '@shared/tutorial/recipe';
import { describe, expect, test } from 'vite-plus/test';

import { LocalTable } from '../table/localTable';
import catalogue from './catalogue.json';
import setup from './setup.json';
import { startAt } from './tutorialSetup';
import type { TutorialSetup } from './tutorialSetup';

/*
 * Every chapter starts from a checkpoint of the recorded setup, through the game Worker's own table.
 * A change to the Worker that the recording can no longer open fails here: re-record with `bun run tutorial:record`.
 */
describe('the tutorial setup', () => {
  test('was recorded from the checked-in catalogue pull', () => {
    expect(setup.catalogue, 'Run bun run tutorial:record after refreshing the tutorial catalogue.').toBe(
      catalogue.pulledAt
    );
  });

  test.each(TUTORIAL_CHECKPOINTS)('opens %s on the table, as the learner sees it', (checkpoint) => {
    const table = new LocalTable(startAt(setup as unknown as TutorialSetup, checkpoint, 'https://dune.zone'));
    const { snapshot, viewer } = table.frame();
    expect(viewer.viewerSeat).toBe(TUTORIAL_RECIPE.learner);
    /* Before the deal the learner has a seat but no faction yet, and the table is still bare. */
    if (snapshot.stage !== 'drafting') {
      expect(snapshot.spiceReserve?.factionId).toBeTruthy();
      expect(snapshot.table.pieces.length).toBeGreaterThan(0);
    }
    table.dispose();
  });

  test('lays out the stock Storm Deck from the Dreamrules catalogue', () => {
    const stock = catalogue.rulesetSupply.defaultStorm;
    const assets: Record<string, unknown> = catalogue.assetSupply;
    const deck = assetSupplySchema.parse(assets[`${stock.type}/${stock.slug}`]);
    const { stored } = startAt(setup as unknown as TutorialSetup, 'turn-1-storm', 'https://dune.zone');
    const stack = stored.table.pieces.find((piece) => piece.stackKey === `deck:${deck.asset.id}`);
    const names = deck.members.flatMap(({ asset, count }) => Array<string>(count).fill(asset.name));
    expect(names.length).toBeGreaterThan(0);
    expect(stack?.items.map((item) => item.artwork?.name).sort()).toEqual(names.sort());
  });

  test('takes only the troop stacks off a chapter without troops', () => {
    const recorded = setup as unknown as TutorialSetup;
    const full = startAt(recorded, 'turn-1-storm', 'https://dune.zone').stored;
    const bare = startAt(recorded, 'turn-1-storm', 'https://dune.zone', { withoutTroops: true }).stored;
    const others = full.table.pieces.filter((piece) => !isTroopStack(piece));
    expect(full.table.pieces.length).toBeGreaterThan(others.length);
    expect(bare.table.pieces).toEqual(others);
    expect(Object.keys(bare.versions).sort()).toEqual(others.map((piece) => piece.id).sort());
  });

  test('refuses a chapter without troops before the deal', () => {
    expect(() =>
      startAt(setup as unknown as TutorialSetup, 'drafting', 'https://dune.zone', { withoutTroops: true })
    ).toThrow(/before the deal/);
  });

  test('shows only the site’s own published images', () => {
    const addresses = JSON.stringify(setup).match(/"[^"]*\/published\/[^"]*"/g) ?? [];
    expect(addresses.length).toBeGreaterThan(0);
    expect(addresses.filter((address) => !address.startsWith('"{{origin}}/published/'))).toEqual([]);
  });

  /*
   * The page composes the turn as a game room does, but with no faction captures behind it, so from no declarations:
   * the standard turn. A room composes the recipe cast's declarations, and that is the same turn only while none of them
   * lands among the turn's phases (the Bene Gesserit prediction lands in setup). If a re-recorded cast's does, the page
   * has to be given the cast's declarations before the tutorial can show those phases.
   */
  test('plays the turn the recording played', () => {
    /* Parsed with the schema a game room reads them with, so the shape comes from its owner. */
    const cast = Object.values(catalogue.factionDefinitions).map((entry) => factionDefinitionSchema.parse(entry));
    expect(cast.length).toBe(TUTORIAL_RECIPE.factions.length);
    const declared = cast.map(({ faction, data }) => ({
      factionId: faction.id,
      declarations: (data?.extraPhases ?? []).flatMap((row) => {
        const parsed = phaseDeclarationSchema.safeParse(row);
        return parsed.success ? [parsed.data] : [];
      }),
    }));
    expect(declared.some(({ declarations }) => declarations.length > 0)).toBe(true);
    expect(
      composeTurn(
        declared,
        declared.map(({ factionId }) => factionId)
      )
    ).toEqual(STANDARD_PHASES);
    for (const checkpoint of TUTORIAL_CHECKPOINTS) {
      const { stored } = startAt(setup as unknown as TutorialSetup, checkpoint, 'https://dune.zone');
      expect([undefined, STANDARD_PHASES], checkpoint).toContainEqual(stored.phases);
      const table = new LocalTable(startAt(setup as unknown as TutorialSetup, checkpoint, 'https://dune.zone'));
      try {
        const { snapshot } = table.frame();
        expect(phaseAt(snapshot.phase, snapshot.phases).id, checkpoint).toBe(phaseAt(stored.phase, stored.phases).id);
      } finally {
        table.close();
      }
    }
  });
});
