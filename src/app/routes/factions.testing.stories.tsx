import { testingPreview } from '@sb/preview';
import { waitForFrame } from '@sb/storyWaits';
import { FACTION_CATALOGUE_PAGE_SIZE } from '@shared/factions/catalogueSearch';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { loadFaction } from '@db/factions';
import { db, faction, refText, SEED_REF_TOKEN, ref } from '@db/storybook';

import { expectToolbarOnOneLine } from './authoringToolbarPlay';
import {
  craftLinearAngle,
  currentLayerMode,
  expectFreshLinear,
  flipAwayToRadial,
  layerModeControl,
  openLayerEditor,
  resetAndSettle,
} from './backgroundMemoryPlay';
import { spaceOrks } from './factionPlanets.stories.fixture';
import {
  seedAnotherMember,
  memoryHistory,
  pageHistory,
  gridCards,
  withRulesetCovers,
  withTroopDetails,
  withPlanets,
  expectLeaderLane,
  currentSheetWithAFailedReplacement,
  variantMaintainerOutsideTheFactionGroup,
  openFactionSeenFromOutsideItsGroup,
  DREAMRULES_PATH,
  withAChildVariant,
  withABrokenChildVariant,
  withFourVariants,
  expectVariantSwitcher,
  findVariantsCard,
  openFactionSettings,
  expectFactionSettings,
  settingsRows,
} from './factions.stories.fixture';
import { expectFieldValue, expectWithinWidth } from './pagePlay';
import { StorybookPage } from './storybook';
import { pageStoryMeta } from './storybookConfig';

const meta = testingPreview.meta({
  title: 'Factions',
  ...pageStoryMeta,
});

/** The signed-out reader's notice and its status badge, both found once the page has loaded; returns the page to query further. */
async function findReaderNotice(canvasElement: HTMLElement, notice: string, status: string) {
  const page = within(canvasElement.ownerDocument.body);
  await expect(page.findByText(notice, {}, { timeout: 30_000 })).resolves.toBeVisible();
  await expect(page.findByText(status)).resolves.toBeVisible();
  return page;
}

/**
 * Back to a member's list from a ruleset's keeps the member in the address and narrows the grid to their factions again;
 * Forward widens both.
 * The router moves the address before the loader answers, so the catalogue first judges the member on the ruleset's answer, which asked for nobody, and a member that answer never asked about must stay until their own answer arrives.
 * The catalogue's filters replace their history entry (CatalogueRulesetLeavesTheMembersList), so the two lists sit in history as a reader's browser holds them after a link to the ruleset's list;
 * the story seeds that pair.
 */
export const CatalogueBackToAMembersList = meta.story({
  args: { path: '/factions?ruleset=classicrules' },
  parameters: { database: db(seedAnotherMember) },
  loaders: [memoryHistory('/factions?owner=central', '/factions?ruleset=classicrules')],
  render: (args, { loaded }) => <StorybookPage {...args} history={pageHistory(loaded)} />,
  play: async ({ canvasElement, loaded }) => {
    const history = pageHistory(loaded);
    const page = within(canvasElement.ownerDocument.body);
    await waitFor(() => expect(gridCards(page, /Sietch Tabr/)).toHaveLength(1), { timeout: 30_000 });
    await expect(gridCards(page, /House Atreides/)).toHaveLength(1);

    history.back();
    /* A slow loader shows the pending page, whose empty grid also has no Sietch Tabr, so the member's list is waited for whole. */
    await waitFor(
      async () => {
        await expect(gridCards(page, /Sietch Tabr/)).toHaveLength(0);
        await expect(gridCards(page, /House Atreides/)).toHaveLength(1);
      },
      { timeout: 30_000 }
    );
    await expect(history.location.search).toBe('?owner=central');
    await expect(page.getByRole('button', { name: 'Refine factions by member, ruleset and complexity' })).toBeVisible();

    history.forward();
    await waitFor(() => expect(gridCards(page, /Sietch Tabr/)).toHaveLength(1), { timeout: 30_000 });
    await expect(gridCards(page, /House Atreides/)).toHaveLength(1);
    await expect(history.location.search).toBe('?ruleset=classicrules');
    await expect(page.getByRole('button', { name: 'Refine factions by ruleset and complexity' })).toBeVisible();
  },
});

/** The catalogue's cards, each named by the faction it opens. */
function factionCards(main: ReturnType<typeof within>, name: RegExp) {
  return main.getAllByRole('link', { name });
}

/**
 * A search shows its best matches and loads more in place: no pages, no count, and the sort is best match alone.
 * An old link's page and order are dropped, so it opens the search's first matches.
 * "Load more" lengthens the grid until every match is shown, and hands focus to the first new card.
 */
export const CatalogueSearched = meta.story({
  args: { path: '/factions?q=sietch&page=2&sort=created' },
  parameters: {
    database: db((baseline) => {
      /* One past the first step: the smallest search that has more to load. */
      for (let index = 1; index <= FACTION_CATALOGUE_PAGE_SIZE + 1; index += 1) {
        baseline.factions.push(faction({ name: `Sietch ${String(index).padStart(2, '0')}` }));
      }
    }),
  },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    /* Found on the body, not within a `main` found earlier: the pending frame has a `main` of its own, which the loaded page replaces. */
    const loadMore = await page.findByRole('button', { name: 'Load more' }, { timeout: 60_000 });
    const main = within(page.getByRole('main'));
    await expect(factionCards(main, /Sietch/)).toHaveLength(FACTION_CATALOGUE_PAGE_SIZE);
    await expect(main.queryByRole('link', { name: /House Atreides/ })).toBeNull();
    await expect(page.queryByLabelText('Faction catalogue pages')).toBeNull();
    await expect(page.queryByText(/of \d+ factions/)).toBeNull();
    await expect(page.getByRole('textbox', { name: 'Search factions' })).toHaveValue('sietch');
    const sort = page.getByRole('combobox', { name: 'Sort factions' });
    await expect(sort).toHaveValue('Best match');
    await expect(sort).toBeDisabled();

    await userEvent.click(loadMore);
    await waitFor(() => expect(factionCards(main, /Sietch/)).toHaveLength(FACTION_CATALOGUE_PAGE_SIZE + 1), {
      timeout: 60_000,
    });
    await expect(factionCards(main, /Sietch/)[FACTION_CATALOGUE_PAGE_SIZE]).toHaveFocus();
    await expect(main.getByRole('status')).toHaveTextContent('More factions loaded');
    await expect(main.queryByRole('button', { name: 'Load more' })).toBeNull();
  },
});

export const DetailWithTroopStrengths = meta.story({
  args: { path: '/factions/house-atreides' },
  parameters: { database: withTroopDetails, identity: null },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const troops = within(await page.findByRole('region', { name: 'Troops' }));
    const soldiers = within(troops.getByRole('article', { name: 'Soldiers' }));
    await expect(
      soldiers.getByRole('img', { name: 'Strength per troop: 0.5 unsupported | 1 supported' })
    ).toBeVisible();
    await expect(soldiers.getByRole('img', { name: 'Support cost: 1 spice per supported troop' })).toBeVisible();
    await expect(soldiers.getByRole('img', { name: 'Cannot participate in battle' })).toBeVisible();
    await expect(soldiers.getByRole('img', { name: '15 troop tokens' })).toBeVisible();
    const reverse = soldiers.getByRole('img', { name: 'Advisors, reverse side' });
    await expect(reverse).toHaveAccessibleDescription('The reverse side supports the faction without joining battles.');
    await expect(
      within(troops.getByRole('article', { name: 'Recruits' })).getByRole('img', {
        name: 'Battle strengths have not been set. This side is unavailable in battle plans.',
      })
    ).toBeVisible();
    reverse.focus();
    await userEvent.tab({ shift: true });
    await userEvent.tab();
    await expect(reverse).toHaveFocus();
  },
});

export const DetailWithPlanets = meta.story({
  args: { path: '/factions/space-orks' },
  parameters: { database: withPlanets(), identity: null },
  play: async ({ canvasElement }) => {
    await expectLeaderLane(canvasElement);
    const page = within(canvasElement.ownerDocument.body);
    const sidebar = await page.findByRole('complementary', { name: 'Faction details' });
    const planets = within(sidebar).getByRole('region', { name: 'Planets' });
    const planet = within(planets).getByRole('listitem', { name: 'Space Hulk Leviathan' });
    await expect(planet).toHaveAccessibleDescription(spaceOrks.planet[0].description);
    planet.focus();
    await userEvent.tab({ shift: true });
    await userEvent.tab();
    await expect(planet).toHaveFocus();
  },
});

export const DetailWithUndescribedPlanet = meta.story({
  args: { path: '/factions/space-orks' },
  parameters: { database: withPlanets(false), identity: null },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const planet = await page.findByRole('listitem', { name: 'Space Hulk Leviathan' });
    await expect(planet).not.toHaveAccessibleDescription();
    await expect(planet.tabIndex).toBe(-1);
  },
});

/**
 * Escape closes the sheet review opened from the toolbar, while the pointer still rests on the button that opened it.
 * That button's tooltip is open then, and Mantine's tooltip stops the keydown on the document, so the review listens in the capture phase.
 */
export const EditEscapeClosesTheSheetReview = meta.story({
  args: { path: '/factions/house-atreides/edit' },
  globals: { viewport: { value: 'appLarge' } },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const review = () => canvasElement.ownerDocument.querySelector('[data-faction-sheet-review]');
    await userEvent.click(await page.findByRole('button', { name: 'Review faction sheet' }, { timeout: 30_000 }));
    /* The review plane opens from inside a second animation-frame callback, so each poll runs the waiting frames itself. */
    await waitForFrame(() => expect(review()?.hasAttribute('data-review-open')).toBe(true), { timeout: 30_000 });
    /* oxlint-disable-next-line local/story-owns-its-states -- The open tooltip is this story's precondition, not its subject: Mantine's tooltip stops Escape on the document. */
    await expect(page.findByRole('tooltip', { name: 'Review faction sheet' })).resolves.toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(review()?.hasAttribute('data-review-open')).toBe(false));
  },
});

/* A faction with no published sheet whose first capture failed (#1385). */
const noSheetWithAFailedCapture = db((baseline) => {
  baseline.publication_jobs.push({
    asset_type: 'faction_sheet',
    asset_id: refText('faction:house-atreides', SEED_REF_TOKEN),
    asset_data: {},
    status: 'error',
    attempt_counter: 10,
    error: 'Storybook capture failure',
    created_at: Date.parse('2026-01-01T13:00:00.000Z'),
    updated_at: Date.parse('2026-01-01T13:10:00.000Z'),
  });
});

/**
 * With no sheet published yet, a failed capture was not an update, so the badge says the publish failed (#1385).
 */
export const DetailTellsReadersTheFirstPublishFailed = meta.story({
  args: { path: '/factions/house-atreides' },
  parameters: { database: noSheetWithAFailedCapture, identity: null },
  play: async ({ canvasElement }) => {
    const page = await findReaderNotice(
      canvasElement,
      'The latest changes were not captured, so no faction sheet is published yet.',
      'Publish failed'
    );
    await expect(page.queryByText('Update failed')).toBeNull();
    await expect(page.queryByRole('link', { name: 'Open published PDF' })).toBeNull();
  },
});

/* The faction leader's name is a field `factionAuthoringWarnings` answers for.
   The faction's own name is not: an empty one is `isNameBlank`, which drives the toolbar and an inline
   field error and contributes nothing to the header's list, so a regression written against it would
   pass whatever the header did. */
async function raiseAWarning(page: ReturnType<typeof within>) {
  await userEvent.click(await page.findByRole('tab', { name: 'Faction leader' }, { timeout: 30_000 }));
  const leaderName = await page.findByRole('textbox', { name: 'Faction leader name' }, { timeout: 30_000 });
  await userEvent.clear(leaderName);
  await expect(page.findByText('Needs attention', {}, { timeout: 30_000 })).resolves.toBeVisible();
}

/**
 * Reset closes the band it opened, rather than leaving the strip standing with nothing in it.
 *
 * Reset is a settle: discrete, deliberate, and exactly as much a "the draft has stopped moving" signal as the chapter switch that already counts as one.
 * The blur that comes from clicking Reset does not save it, because it lands one render too early, so this only passes if the reset itself releases the header.
 * Asserting the chip first is what stops this passing when no band ever opened.
 *
 * The band's own attribute is what closure is read from, not the absence of the strip's words.
 * Those two used to mean the same thing.
 * Since #897 the strip renders nothing whenever the warnings are empty, so an absent "Needs attention" now says only that the count reached zero, which it does on the keystroke, and a version of this page that never released the header would still satisfy it.
 */
export const EditResetClosesTheValidationBand = meta.story({
  args: { path: '/factions/house-atreides/edit' },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const body = canvasElement.ownerDocument.body;
    await raiseAWarning(page);
    await expect(body.querySelector('[data-page-layout-header-size]')).not.toBeNull();
    await userEvent.click(page.getByRole('button', { name: 'Reset unsaved edits' }));
    await waitFor(() => expect(body.querySelector('[data-page-layout-header-size]')).toBeNull(), { timeout: 30_000 });
  },
});

/**
 * Reset discards the manual complexity rating the editor was holding for you (#894, graded breaks-rule under #608).
 *
 * Switching the rating off keeps it, so switching back on restores what you set rather than snapping to the calculated one.
 * That keep used to be `useState` inside the form fields, which a Reset arriving through TanStack Form does not remount, so a discarded rating was written back into a fresh draft.
 * It lives in the authoring session now, cleared on the same wrapper every replace path passes through.
 *
 * The inactive slider is the assertion because it already shows the keep: it reads the retained rating when there is one and the calculated rating when there is not, so the two outcomes differ without touching the switch again.
 * The rating is moved off the calculated value first, since a keep equal to the calculation would be invisible whichever way this went.
 *
 * The wait between Reset and the re-read reads the band's own attribute, for the reason given on EditResetClosesTheValidationBand.
 * Since #897 an absent "Needs attention" says only that the count reached zero, which happens a settle before the band closes, so a page that never released the header would clear this wait and the re-read would run against a draft mid-reset.
 */
export const EditResetDiscardsTheRetainedComplexity = meta.story({
  args: { path: '/factions/house-atreides/edit' },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const body = canvasElement.ownerDocument.body;
    const openComplexity = async () =>
      await userEvent.click(await page.findByRole('tab', { name: 'Complexity' }, { timeout: 30_000 }));
    const manualSwitch = async () =>
      await page.findByRole('switch', { name: 'Set the rating manually' }, { timeout: 30_000 });
    /* Read only while the switch is on: Mantine hides the thumb with `display: none` while the slider is disabled, and that is what takes it out of the accessibility tree rather than the disabled state itself. */
    const thumb = async () =>
      await page.findByRole('slider', { name: 'Manual complexity rating' }, { timeout: 30_000 });
    /* Pinned non-null: `Number(null)` is 0, which would silently pick a direction rather than fail. */
    const rating = async () => (await thumb()).getAttribute('aria-valuenow') ?? '';

    await openComplexity();
    await userEvent.click(await manualSwitch());
    const calculated = await rating();

    /*
     * Away from the calculated value, in whichever direction the scale has room for.
     * The thumb is driven by focus plus a key rather than by typing into it: it is a div with
     * `role="slider"`, so it takes keydown but has no value to type into.
     */
    (await thumb()).focus();
    await userEvent.keyboard(Number(calculated) >= 5 ? '{ArrowLeft>3/}' : '{ArrowRight>3/}');
    /* Read where it landed rather than predicting it: the scale clamps at both ends and the step is the widget's business. */
    await waitFor(async () => expect(await rating()).not.toBe(calculated), { timeout: 30_000 });
    /* Three steps away is far enough for the chapter to advise a second look. */
    await expect(page.findByText(/sits far from the rules-text estimate/)).resolves.toBeVisible();

    /* Switching off is what files the rating, and returns the draft to its stored shape. */
    await userEvent.click(await manualSwitch());
    /* So something else has to arm the Reset. */
    await raiseAWarning(page);
    await userEvent.click(page.getByRole('button', { name: 'Reset unsaved edits' }));
    await waitFor(() => expect(body.querySelector('[data-page-layout-header-size]')).toBeNull(), { timeout: 30_000 });

    await openComplexity();
    await userEvent.click(await manualSwitch());
    await expect(await rating()).toBe(calculated);
  },
});

/**
 * A random recipe files the gradient it replaces, because it changes a layer's mode without any flip.
 *
 * The mode memory is written where a layer's mode is about to change, and for a long time that meant the flip control alone.
 * Random colours applies one of six recipes and four of them carry a gradient, so a click routinely swaps a layer from linear to solid with no flip to file the outgoing value, and the crafted gradient went with it.
 *
 * The recipe is drawn at random and one of the six leaves the pattern layer linear, which is the one draw this cannot read: there would be no mode to flip back from.
 * So it re-crafts and draws again, bounded, and fails loudly rather than passing on a draw that proves nothing.
 */
export const EditRandomColorsFilesTheGradientItReplaces = meta.story({
  args: { path: '/factions/house-atreides/edit' },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await openLayerEditor(page, 'pattern');

    /*
     * The bound is what makes this safe to keep rather than cruft to delete: one recipe in six is the
     * unreadable draw, so eight draws put a false failure near one in 1.7 million, and the hard
     * assertion sits outside the loop so an exhausted search fails rather than passes quietly.
     * If this ever does fail on that assertion, the probability argument has been beaten and the fix
     * is a seed seam in the randomizers, not a rerun.
     */
    let landed = 'linear';
    for (let draw = 0; draw < 8 && landed === 'linear'; draw += 1) {
      await craftLinearAngle(page, 'pattern', '135');
      await userEvent.click(page.getByRole('button', { name: 'Random colors' }));
      await waitFor(async () => expect(await currentLayerMode(page, 'pattern')).not.toBe('linear'), {
        timeout: 2000,
      }).catch(() => undefined);
      landed = await currentLayerMode(page, 'pattern');
    }
    await expect(landed).not.toBe('linear');

    /* The recipe replaced a linear gradient with no flip, so the memory is the only place 135 still exists. */
    await userEvent.click((await layerModeControl(page, 'pattern')).getByRole('radio', { name: 'Linear' }));
    await expect(page.findByRole('textbox', { name: 'Gradient angle' }, { timeout: 30_000 })).resolves.toHaveValue(
      '135°'
    );
  },
});

/**
 * Reset discards the gradient the composer was keeping for you, the mechanism PR #850 removed from the token widgets.
 *
 * `BackgroundComposer` remembered the last value per colour mode so flipping solid/linear/radial and back restored what you had.
 * The memory was a ref, and a Reset arriving through TanStack Form replaces the draft without remounting the composer, so the ref stood and a flip afterwards restored a gradient the author had already discarded.
 *
 * The angle is the assertion rather than the mode, because both outcomes land on a linear gradient;
 * only its shape tells them apart.
 * With the memory discarded, Linear is derived afresh from the restored solid and opens at 90 degrees.
 * With the memory surviving, it reopens at the 135 typed before the Reset.
 */
export const EditResetDiscardsTheKeptGradient = meta.story({
  args: { path: '/factions/house-atreides/edit' },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await openLayerEditor(page, 'pattern');
    /* The stored pattern layer is a solid, so choosing Linear is what gives the composer a gradient to keep. */
    await craftLinearAngle(page, 'pattern', '135');
    await flipAwayToRadial(page, 'pattern');
    await resetAndSettle(page);
    await expectFreshLinear(page, 'pattern');
  },
});

/**
 * Reset closes the create page's band, now that create gates its header like every other editor (#921).
 *
 * This page used to be the exception whose band carried the title and stayed mounted either way, so its stories asserted the masthead's words returning.
 * With the masthead gone the band-attribute assertion stops being vacuous here and becomes the same closure read the edit twin uses, for the reason given on EditResetClosesTheValidationBand.
 */
export const CreateResetClosesTheValidationBand = meta.story({
  args: { path: '/factions/create' },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const body = canvasElement.ownerDocument.body;
    /* Anchor on the rendered page before the null read, or the empty shell satisfies it (the zero-count trap). */
    await page.findByRole('textbox', { name: 'Faction name' }, { timeout: 30_000 });
    await expect(body.querySelector('[data-page-layout-header-size]')).toBeNull();
    await raiseAWarning(page);
    await expect(body.querySelector('[data-page-layout-header-size]')).not.toBeNull();
    await userEvent.click(page.getByRole('button', { name: 'Reset unsaved edits' }));
    await waitFor(() => expect(body.querySelector('[data-page-layout-header-size]')).toBeNull(), { timeout: 30_000 });
  },
});

/**
 * Loading a draft over the current one clears the band as well, which Reset alone would not have covered.
 *
 * Load replaces the draft from the toolbar, outside the editor's blur capture entirely, so no settle reaches the header on its own.
 * It is the second release the browser pass found, and the reason the release belongs to the settle counter rather than to twelve reset handlers.
 *
 * This runs on the create page because the story database holds one faction and the edit page's picker excludes the faction being edited, so there is nothing to load there.
 * Since #921 removed the masthead gate that used to clear the strip regardless, the band closing here rides the release alone, which makes this the end-to-end check of it rather than a shadow of the page's own structure.
 */
export const CreateLoadClosesTheValidationBand = meta.story({
  args: { path: '/factions/create' },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const body = canvasElement.ownerDocument.body;
    await raiseAWarning(page);
    await expect(body.querySelector('[data-page-layout-header-size]')).not.toBeNull();
    await userEvent.click(page.getByRole('button', { name: 'Load existing faction' }));
    await userEvent.click((await waitForFrame(() => page.getAllByRole('option'), { timeout: 30_000 }))[0]!);
    await userEvent.click(await page.findByRole('button', { name: 'Load faction' }, { timeout: 30_000 }));
    await waitFor(() => expect(body.querySelector('[data-page-layout-header-size]')).toBeNull(), { timeout: 30_000 });
  },
});

/**
 * The faction editor with its name cleared (#1423): Save is held, and its description says why, after the unsaved changes and before the publication.
 * No caller puts a wider row in the bar: the complexity ring and every kind of action ending in Save.
 */
export const EditToolbarWithBlankNameAt552 = meta.story({
  args: { path: '/factions/house-atreides/edit' },
  globals: { viewport: { value: 'appAuthoringToolbarUnfolded' } },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.clear(await page.findByRole('textbox', { name: 'Faction name' }, { timeout: 30_000 }));
    await expectToolbarOnOneLine(canvasElement, {
      statusDescribes: [
        'Unsaved changes',
        'Add a faction name before saving; it determines the faction URL.',
        'The public asset will be available soon.',
      ],
    });
  },
});

export const RawJsonKeepsComponentIdentities = meta.story({
  args: { path: '/factions/house-atreides/edit' },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await page.findByRole('textbox', { name: 'Faction name' });
    const before = await loadFaction('house-atreides');
    const value = { ...before.faction.data, name: 'Reviewed Atreides' };
    await userEvent.click(await page.findByRole('button', { name: 'Load existing faction' }));
    await userEvent.click(await page.findByRole('button', { name: 'Paste JSON' }));
    await userEvent.click(page.getByRole('textbox', { name: 'Writable JSON' }));
    await userEvent.paste(JSON.stringify(value));
    await waitFor(() =>
      expect(page.getByRole('button', { name: 'Load faction' })).not.toHaveAttribute('aria-disabled', 'true')
    );
    await expect(page.getByRole('checkbox', { name: 'Also rename' })).not.toBeChecked();
    await userEvent.click(page.getByRole('checkbox', { name: 'Also rename' }));
    await userEvent.click(page.getByRole('button', { name: 'Load faction' }));
    await expect((await loadFaction('house-atreides')).faction.data.name).toBe(before.faction.data.name);
    await userEvent.click(page.getByRole('button', { name: 'Save faction' }));
    await waitFor(async () => expect((await loadFaction('reviewed-atreides')).faction._id).toBe(before.faction._id));
    const saved = (await loadFaction('reviewed-atreides')).faction;
    await expect(saved.data.factionLeader.memberId).toBe(before.faction.data.factionLeader.memberId);
    await expect(saved.data.leaders.map((member) => member.memberId)).toEqual(
      before.faction.data.leaders.map((member) => member.memberId)
    );
    await expect(saved.data.troops.map((troop) => troop.troopId)).toEqual(
      before.faction.data.troops.map((troop) => troop.troopId)
    );
    await expect(saved.group_id).toBe(before.faction.group_id);
  },
});

const FACTION_EDIT_STATUSES = ['No unsaved changes', 'The public asset will be available soon.'];

/**
 * The faction editor's toolbar at a phone, tablet, laptop and desktop width, on one line at each (#1423).
 * The seeded faction states two things at rest, both behind the Status action: nothing unsaved, and no publication yet.
 */
export const EditToolbarAt360 = meta.story({
  args: { path: '/factions/house-atreides/edit' },
  globals: { viewport: { value: 'appMobileNarrow' } },
  play: async ({ canvasElement }) =>
    await expectToolbarOnOneLine(canvasElement, { statusDescribes: FACTION_EDIT_STATUSES }),
});
export const EditToolbarAt768 = meta.story({
  args: { path: '/factions/house-atreides/edit' },
  globals: { viewport: { value: 'appTablet' } },
  play: async ({ canvasElement }) =>
    await expectToolbarOnOneLine(canvasElement, { statusDescribes: FACTION_EDIT_STATUSES }),
});
export const EditToolbarAt1100 = meta.story({
  args: { path: '/factions/house-atreides/edit' },
  globals: { viewport: { value: 'appLaptop' } },
  play: async ({ canvasElement }) =>
    await expectToolbarOnOneLine(canvasElement, { statusDescribes: FACTION_EDIT_STATUSES }),
});

/** Past one page the catalogue numbers its pages as real links, and `?page=2` opens the second page directly. */
export const CataloguePaged = meta.story({
  args: { path: '/factions?page=2' },
  parameters: {
    database: db((baseline) => {
      for (let index = 1; index <= 60; index += 1) {
        baseline.factions.push(faction({ name: `Sietch ${String(index).padStart(2, '0')}` }));
      }
    }),
  },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await expect(page.findByText(/^49–61 of 61 factions$/, {}, { timeout: 30_000 })).resolves.toBeVisible();
    const pages = await page.findByLabelText('Faction catalogue pages');
    await expect(within(pages).getByRole('link', { name: '1' })).toHaveAttribute('href', '/factions');
  },
});

/**
 * The catalogue narrowed to one member, as a profile's "All N factions" opens it: their factions alone, the member named among the refinements, and a way back to everyone's.
 */
export const CatalogueByOwner = meta.story({
  args: { path: '/factions?owner=central' },
  parameters: { database: db(seedAnotherMember) },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const main = within(await page.findByRole('main', {}, { timeout: 30_000 }));
    await expect(main.findAllByRole('link', { name: /House Atreides/ }, { timeout: 30_000 })).resolves.toHaveLength(1);
    await expect(main.queryByRole('link', { name: /Sietch Tabr/ })).toBeNull();
    await userEvent.click(page.getByRole('button', { name: 'Refine factions by member, ruleset and complexity' }));
    /* The popover fades in, so its words are in the document a moment before they are visible. */
    await waitFor(() => expect(page.getByRole('group', { name: 'Member' })).toBeVisible());
    await expect(page.getByText('By Central')).toBeVisible();
    await expect(page.getByText('1 of 2 factions')).toBeVisible();
    await userEvent.click(page.getByRole('button', { name: "Show every member's factions" }));
    await waitFor(() => expect(main.getByRole('link', { name: /Sietch Tabr/ })).toBeVisible(), { timeout: 30_000 });
  },
});

/**
 * Choosing a ruleset while a member is set leaves the member's list: the member goes from the address and the grid widens to the ruleset's factions.
 * The change replaces the history entry, as every filter does, so Back from here would leave the catalogue.
 */
export const CatalogueRulesetLeavesTheMembersList = meta.story({
  args: { path: '/factions?owner=central' },
  parameters: { database: db(seedAnotherMember) },
  loaders: [memoryHistory('/factions?owner=central')],
  render: (args, { loaded }) => <StorybookPage {...args} history={pageHistory(loaded)} />,
  play: async ({ canvasElement, loaded }) => {
    const history = pageHistory(loaded);
    const page = within(canvasElement.ownerDocument.body);
    await waitFor(() => expect(gridCards(page, /House Atreides/)).toHaveLength(1), { timeout: 30_000 });
    await expect(gridCards(page, /Sietch Tabr/)).toHaveLength(0);
    await expect(history.location.search).toBe('?owner=central');

    await userEvent.click(page.getByRole('button', { name: 'Refine factions by member, ruleset and complexity' }));
    const rulesets = await page.findByRole('group', { name: 'Filter factions by ruleset' });
    await userEvent.click(within(rulesets).getByRole('button', { name: /ClassicRules/ }));
    await waitFor(() => expect(gridCards(page, /Sietch Tabr/)).toHaveLength(1), { timeout: 30_000 });
    await expect(gridCards(page, /House Atreides/)).toHaveLength(1);
    await expect(history.location.search).toBe('?ruleset=classicrules');
    await expect(history.length).toBe(1);
    await waitFor(() => expect(page.queryByRole('group', { name: 'Member' })).toBeNull());
  },
});

/** A member nobody answers to leaves the address, and the grid is everyone's. */
export const CatalogueByUnknownOwner = meta.story({
  args: { path: '/factions?owner=nobody' },
  parameters: { database: db(seedAnotherMember) },
  loaders: [memoryHistory('/factions?owner=nobody')],
  render: (args, { loaded }) => <StorybookPage {...args} history={pageHistory(loaded)} />,
  play: async ({ canvasElement, loaded }) => {
    const history = pageHistory(loaded);
    const page = within(canvasElement.ownerDocument.body);
    await waitFor(() => expect(gridCards(page, /Sietch Tabr/)).toHaveLength(1), { timeout: 30_000 });
    await expect(gridCards(page, /House Atreides/)).toHaveLength(1);
    await waitFor(() => expect(history.location.search).toBe(''), { timeout: 30_000 });
    await expect(history.location.pathname).toBe('/factions');
    await expect(page.getByRole('button', { name: 'Refine factions by ruleset and complexity' })).toBeVisible();
  },
});

/**
 * An old "All N factions" link from before the member's rename: the address moves on to their current slug, as the profile page's does, and the grid is theirs.
 */
export const CatalogueByFormerOwnerSlug = meta.story({
  args: { path: '/factions?owner=storybook-reader' },
  parameters: {
    database: db((baseline) => {
      seedAnotherMember(baseline);
      baseline.former_slugs.push({
        kind: 'profile',
        scope: '',
        slug: 'storybook-reader',
        record_id: ref('storybook-viewer-profile'),
      });
    }),
  },
  loaders: [memoryHistory('/factions?owner=storybook-reader')],
  render: (args, { loaded }) => <StorybookPage {...args} history={pageHistory(loaded)} />,
  play: async ({ canvasElement, loaded }) => {
    const history = pageHistory(loaded);
    const page = within(canvasElement.ownerDocument.body);
    await waitFor(() => expect(gridCards(page, /House Atreides/)).toHaveLength(1), { timeout: 30_000 });
    await expect(gridCards(page, /Sietch Tabr/)).toHaveLength(0);
    await waitFor(() => expect(history.location.search).toBe('?owner=central'), { timeout: 30_000 });
    await userEvent.click(page.getByRole('button', { name: 'Refine factions by member, ruleset and complexity' }));
    await waitFor(() => expect(page.getByText('By Central')).toBeVisible());
  },
});

export const DetailWithIndependentTroopFaces = meta.story({
  args: { path: '/factions/house-atreides' },
  parameters: {
    identity: null,
    database: db((baseline) => {
      const data = baseline.factions[0]!.data;
      const art = data.troops[0]!;
      data.troops = [
        {
          ...art,
          name: 'A troop with a long authored name',
          count: 1,
          combat: { strength: 0, supportedStrength: 1.5, supportCost: 0 },
          back: {
            image: art.image,
            description: 'The reverse has its own battle values.',
            name: 'An independently authored reverse',
            combat: { strength: 0.5, supportedStrength: 1, supportCost: 2 },
          },
        },
      ];
    }),
  },
  globals: { viewport: { value: 'appMobileNarrow' } },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const troops = within(await page.findByRole('region', { name: 'Troops' }));
    await expect(troops.getByRole('img', { name: 'Strength per troop: 0 unsupported | 1.5 supported' })).toBeVisible();
    await expect(troops.getByRole('img', { name: 'Support cost: 0 spice per supported troop' })).toBeVisible();
    await expect(troops.getByRole('img', { name: 'Strength per troop: 0.5 unsupported | 1 supported' })).toBeVisible();
    const card = troops.getByRole('article');
    await expect(card.scrollWidth).toBeLessThanOrEqual(card.clientWidth);
    const flip = troops
      .getByRole('img', { name: 'Flip side: An independently authored reverse' })
      .getBoundingClientRect();
    const frontCost = troops
      .getByRole('img', { name: 'Support cost: 0 spice per supported troop' })
      .getBoundingClientRect();
    const backCost = troops
      .getByRole('img', { name: 'Support cost: 2 spice per supported troop' })
      .getBoundingClientRect();
    const count = troops.getByRole('img', { name: '1 troop token' }).getBoundingClientRect();
    await expect(frontCost.right).toBeLessThanOrEqual(flip.left);
    await expect(backCost.right).toBeLessThanOrEqual(count.left);
  },
});

export const DetailWithOverflowingLeadersMobile = meta.story({
  args: { path: '/factions/space-orks' },
  parameters: { database: withPlanets(), identity: null },
  globals: { viewport: { value: 'appMobileNarrow' } },
  play: async ({ canvasElement }) => {
    await expectLeaderLane(canvasElement);
  },
});

export const DetailWithPlanetsMobile = meta.story({
  args: { path: '/factions/space-orks' },
  parameters: { database: withPlanets(), identity: null },
  globals: { viewport: { value: 'appMobile' } },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const planets = await page.findByRole('region', { name: 'Planets' }, { timeout: 30_000 });
    await expectWithinWidth(canvasElement, [planets, ...within(planets).getAllByRole('listitem')]);
  },
});
/** An editor at rest is mounted once its Name field reads what the page loaded. */
export const Create = meta.story({
  args: { path: '/factions/create' },
  play: ({ canvasElement }) => expectFieldValue(canvasElement, 'Faction name', 'New faction'),
});

/**
 * A reader is told the same, since the sheet they download may be out of date (#1385).
 * The published PDF stays on offer beside it.
 */
export const DetailTellsReadersAReplacementFailed = meta.story({
  args: { path: '/factions/house-atreides' },
  parameters: { database: currentSheetWithAFailedReplacement, identity: null },
  play: async ({ canvasElement }) => {
    const page = await findReaderNotice(
      canvasElement,
      'The published faction sheet may be out of date because the latest changes were not captured.',
      'Update failed'
    );
    await expect(page.queryByText('Current')).toBeNull();
    await expect(page.queryByRole('link', { name: 'Edit faction' })).toBeNull();
    await expect(page.findByRole('link', { name: 'Open published PDF' })).resolves.toBeVisible();
  },
});

/**
 * A faction that is not there answers with the site's not-found page, as the live site does: the loader turns the server's NOT_FOUND refusal into a 404.
 * Storybook used to show the faction's own error frame here instead, because its Convex worker lost the refusal's data and the loader could not recognise it (#1892).
 */
export const DetailNotFoundIsThePageNotFound = meta.story({
  args: { path: '/factions/no-such-faction' },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await expect(page.findByRole('heading', { name: 'Page not found' }, { timeout: 30_000 })).resolves.toBeVisible();
    await expect(page.queryByText('Back to factions')).toBeNull();
  },
});

/** A variant Group member outside the Faction's Group may not change the shared fields, yet the variant's own chapters stay theirs (#2926). */
export const EditVariantChaptersOutsideTheFactionGroup = meta.story({
  args: { path: '/factions/house-atreides/edit' },
  parameters: { database: variantMaintainerOutsideTheFactionGroup },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await expect(page.findByRole('textbox', { name: 'Faction name' }, { timeout: 30_000 })).resolves.toBeDisabled();
    await userEvent.click(page.getByRole('tab', { name: /^Faction leader/ }));
    await expect(page.findByRole('textbox', { name: 'Faction leader name' })).resolves.toBeEnabled();
  },
});

const DREAMRULES_SLUG = DREAMRULES_PATH.replace('/factions/', '');

/**
 * Switching a custom field to the parent and saving stores the parent's value and the choice (#2927).
 * Switching another to custom leaves it holding the parent's value, now the variant's own to change.
 */
export const EditVariantSavesWhichFieldsFollowTheParent = meta.story({
  args: { path: `${DREAMRULES_PATH}/edit` },
  parameters: { database: withAChildVariant },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.click(await page.findByRole('tab', { name: /Rules/ }, { timeout: 30_000 }));
    const rules = within(await page.findByRole('tabpanel', { name: /Rules/ }, { timeout: 30_000 }));
    const original = await loadFaction('house-atreides');
    const save = page.getByRole('button', { name: 'Save faction' });
    await expect(save).toHaveAccessibleDescription(/^No unsaved changes/);

    /* A custom field starts from the parent's value, so the choice alone is the unsaved change. */
    const spice = rules.getByRole('checkbox', { name: 'Use parent variant for Starting spice' });
    await expect(spice).toBeChecked();
    await userEvent.click(spice);
    await expect(rules.findByRole('textbox', { name: 'Starting spice' })).resolves.toHaveValue(
      String(original.faction.data.rules.spiceCount)
    );
    await expect(save).toHaveAccessibleDescription(/^Unsaved changes/);

    const revival = rules.getByRole('checkbox', { name: 'Use parent variant for Revival instructions' });
    await expect(revival).not.toBeChecked();
    await userEvent.click(revival);
    await expect(
      rules.findByRole('group', { name: 'Revival instructions, from Original, read-only' })
    ).resolves.toBeVisible();
    await expect(rules.queryByRole('textbox', { name: 'Revival instructions' })).toBeNull();

    await userEvent.click(save);
    await waitFor(
      async () => {
        const saved = (await loadFaction(DREAMRULES_SLUG)).faction;
        await expect(saved.inherited).toContain('rules.revivalText');
        await expect(saved.inherited).not.toContain('rules.spiceCount');
        await expect(saved.data.rules.revivalText).toBe(original.faction.data.rules.revivalText);
      },
      { timeout: 30_000 }
    );
    /* The saved choices are what the editor now shows, with nothing left to save. */
    await waitFor(() => expect(save).toHaveAccessibleDescription(/^Saved/));
    await expect(
      rules.findByRole('group', { name: 'Revival instructions, from Original, read-only' }, { timeout: 30_000 })
    ).resolves.toBeVisible();
    await expect(rules.findByRole('textbox', { name: 'Starting spice' }, { timeout: 30_000 })).resolves.toBeVisible();
  },
});

/** Reset puts back the saved choices along with the saved values. */
export const EditVariantResetRestoresWhichFieldsFollowTheParent = meta.story({
  args: { path: `${DREAMRULES_PATH}/edit` },
  parameters: { database: withAChildVariant },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.click(await page.findByRole('tab', { name: /Rules/ }, { timeout: 30_000 }));
    const rules = within(await page.findByRole('tabpanel', { name: /Rules/ }, { timeout: 30_000 }));
    const start = rules.getByRole('checkbox', { name: 'Use parent variant for Starting instructions' });
    await expect(start).toBeChecked();
    await userEvent.click(start);
    await expect(rules.findByRole('textbox', { name: 'Starting instructions' })).resolves.toBeVisible();
    await userEvent.click(page.getByRole('button', { name: 'Reset unsaved edits' }));
    await expect(
      rules.findByRole('group', { name: 'Starting instructions, from Original, read-only' })
    ).resolves.toBeVisible();
    await expect(rules.queryByRole('textbox', { name: 'Starting instructions' })).toBeNull();
  },
});

/** The parent's value opens from its one line, and shuts again from the same line. */
export const EditVariantOpensAndShutsTheParentValue = meta.story({
  args: { path: `${DREAMRULES_PATH}/edit` },
  parameters: { database: withAChildVariant },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.click(await page.findByRole('tab', { name: /Rules/ }, { timeout: 30_000 }));
    const rules = within(await page.findByRole('tabpanel', { name: /Rules/ }, { timeout: 30_000 }));
    const inherited = within(
      await rules.findByRole('group', { name: 'Starting instructions, from Original, read-only' }, { timeout: 30_000 })
    );
    const toggle = inherited.getByRole('button', { name: 'From Original, the parent variant. Read-only here.' });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(inherited.queryByRole('region')).toBeNull();

    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const value = await inherited.findByRole('region');
    await expect(value).toBeVisible();
    await expect(value).not.toBeEmptyDOMElement();

    /* The whole dashed box is the toggle: a press in its padding shuts it, and another opens it. */
    const box = toggle.closest('[role="group"]');
    await expect(box).not.toBeNull();
    const padding = () => {
      box!.scrollIntoView({ block: 'center' });
      const { left, bottom } = box!.getBoundingClientRect();
      return box!.ownerDocument.elementFromPoint(left + 3, bottom - 3);
    };
    await expect(padding()).toBe(toggle);
    await userEvent.click(padding()!);
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await waitFor(() => expect(inherited.queryByRole('region')).toBeNull());
    await expect(padding()).toBe(toggle);
    await userEvent.click(padding()!);
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');

    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await waitFor(() => expect(inherited.queryByRole('region')).toBeNull());
  },
});

/** A variant without a parent has no choice to offer: every field is its own. */
export const EditVariantWithoutAParentOffersNoChoice = meta.story({
  args: { path: '/factions/house-atreides/edit' },
  parameters: { database: withAChildVariant },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.click(await page.findByRole('tab', { name: /Rules/ }, { timeout: 30_000 }));
    const rules = within(await page.findByRole('tabpanel', { name: /Rules/ }, { timeout: 30_000 }));
    await expect(rules.findByRole('textbox', { name: 'Starting instructions' })).resolves.toBeVisible();
    await expect(rules.queryByRole('checkbox', { name: /^Use parent variant/ })).toBeNull();
  },
});

/** Creating a variant stores it under the chosen parent and opens its page, at its own address. */
export const DetailCreatesAVariantAndOpensIt = meta.story({
  args: { path: DREAMRULES_PATH },
  parameters: { database: withAChildVariant },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.click(await page.findByRole('button', { name: 'Create variant' }, { timeout: 30_000 }));
    const form = within(await page.findByRole('form', { name: 'Create variant' }, { timeout: 30_000 }));
    const name = form.getByRole('textbox', { name: 'Variant name' });
    const create = form.getByRole('button', { name: 'Create variant' });
    await expect(create).toHaveAttribute('aria-disabled', 'true');
    /* The server refuses a name another variant has, and its words show in the popover. */
    await userEvent.type(name, 'Dreamrules');
    await userEvent.click(create);
    /* The alert fades in, so its words are in the page a moment before they are visible. */
    await waitFor(
      () => expect(form.getByText('This faction already has a variant called “Dreamrules”.')).toBeVisible(),
      { timeout: 30_000 }
    );
    await userEvent.clear(name);
    await userEvent.type(name, 'Tournament');
    await userEvent.click(form.getByRole('radio', { name: 'Original' }));
    await userEvent.click(create);

    const original = (await loadFaction('house-atreides')).faction;
    await waitFor(
      async () => {
        const created = (await loadFaction('house-atreides-tournament')).faction;
        await expect(created.parent_id).toBe(original._id);
        await expect(created.variant_name).toBe('Tournament');
      },
      { timeout: 30_000 }
    );
    await waitFor(
      () =>
        expect(page.getByRole('link', { name: 'Edit faction' })).toHaveAttribute(
          'href',
          '/factions/house-atreides-tournament/edit'
        ),
      { timeout: 30_000 }
    );
    await expect(page.queryByRole('form', { name: 'Create variant' })).toBeNull();
  },
});

/** Someone outside an open Faction's Group adds a variant of their own to it, and lands on its page as its editor (#2928). */
export const DetailOpenFactionTakesAnyonesVariant = meta.story({
  args: { path: '/factions/house-atreides' },
  parameters: { database: openFactionSeenFromOutsideItsGroup },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.click(await page.findByRole('button', { name: 'Create variant' }, { timeout: 30_000 }));
    const form = within(await page.findByRole('form', { name: 'Create variant' }, { timeout: 30_000 }));
    await userEvent.type(form.getByRole('textbox', { name: 'Variant name' }), 'Tournament');
    await userEvent.click(form.getByRole('button', { name: 'Create variant' }));
    await waitFor(
      () =>
        expect(page.getByRole('link', { name: 'Edit faction' })).toHaveAttribute(
          'href',
          '/factions/house-atreides-tournament/edit'
        ),
      { timeout: 30_000 }
    );
  },
});

/** The problems notice opens to the list, the parent's first, and shuts again (#2908). */
export const DetailVariantProblemsOpenAndShut = meta.story({
  args: { path: DREAMRULES_PATH },
  parameters: { database: withABrokenChildVariant },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const toggle = await page.findByRole('button', { name: '4 problems to fix in this variant' }, { timeout: 30_000 });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const problems = within(await page.findByRole('list', { name: 'Problems' })).getAllByRole('listitem');
    await expect(problems.map((problem) => problem.textContent)).toEqual([
      'The troop "Fedaykin" names the planet "Caladan", which this variant does not have.',
      'The troop "House guard" names the planet "Caladan", which this variant does not have.',
      'Fedaykin: battle strengths have not been set, so this side is unavailable in battle plans.',
      'House guard: battle strengths have not been set, so this side is unavailable in battle plans.',
    ]);
    await expect(
      page.findByText(/The first 2 came from changes to Original/, undefined, { timeout: 30_000 })
    ).resolves.toBeVisible();
    /* Leave the story as a reader first meets it: one line, closed. */
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  },
});

/** A reader who cannot edit the variant is told it is not ready for play, and sees neither its problems nor the way to add a variant. */
export const DetailKeepsProblemsFromReaders = meta.story({
  args: { path: DREAMRULES_PATH },
  parameters: { database: withABrokenChildVariant, identity: null },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await expect(
      page.findByRole('heading', { name: 'House Atreides · Dreamrules' }, { timeout: 30_000 })
    ).resolves.toBeVisible();
    await expect(page.findByRole('region', { name: 'Troops' })).resolves.toBeVisible();
    await expect(page.findByText('Not ready for play', undefined, { timeout: 30_000 })).resolves.toBeVisible();
    await expect(page.queryByRole('button', { name: /to fix in this variant/ })).toBeNull();
    await expect(page.queryByRole('list', { name: 'Problems' })).toBeNull();
    await expect(page.queryByRole('button', { name: 'Create variant' })).toBeNull();
  },
});

/** On a laptop the details column is at its narrowest beside the content, and the switcher still shows every name whole. */
export const DetailVariantSwitcherLaptop = meta.story({
  args: { path: DREAMRULES_PATH },
  parameters: { database: withFourVariants },
  globals: { viewport: { value: 'appLaptop' } },
  play: async ({ canvasElement }) => {
    await expectVariantSwitcher(canvasElement, 'Dreamrules');
    await expectWithinWidth(canvasElement, [await findVariantsCard(canvasElement)]);
  },
});

/** On a phone the details column runs the page's width, and the switcher fits it with every name whole. */
export const DetailVariantSwitcherMobile = meta.story({
  args: { path: DREAMRULES_PATH },
  parameters: { database: withFourVariants },
  globals: { viewport: { value: 'appMobile' } },
  play: async ({ canvasElement }) => {
    await expectVariantSwitcher(canvasElement, 'Dreamrules');
    await expectWithinWidth(canvasElement, [await findVariantsCard(canvasElement)]);
  },
});

/** A Faction with one variant has nothing to switch to, so its page carries no Variants card. */
export const DetailWithOneVariantHasNoSwitcher = meta.story({
  args: { path: '/factions/house-atreides' },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await page.findByRole('region', { name: 'Rulesets' }, { timeout: 30_000 });
    await expect(page.queryByRole('region', { name: 'Variants' })).toBeNull();
  },
});

/**
 * A maintainer opens the Faction from its settings: one tick, kept by the server, and one more closes it again.
 * The default's row carries no eviction hold;
 * every other row does.
 */
export const DetailFactionSettingsOpenTheFaction = meta.story({
  args: { path: DREAMRULES_PATH },
  parameters: { database: withFourVariants },
  play: async ({ canvasElement }) => {
    const settings = await openFactionSettings(canvasElement);
    await expectFactionSettings(settings);
    const open = within(settings).getByRole('checkbox', { name: 'Anyone signed in may add a variant' });
    await userEvent.click(open);
    /* The checkbox reads the Faction, so it ticks once the server has kept the change. */
    await waitFor(() => expect(open).toBeChecked());
    /* Shut and opened again, the settings read what the server kept. */
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.click(page.getByRole('button', { name: 'Faction settings' }));
    await waitFor(() => expect(page.queryByRole('dialog')).toBeNull());
    const reopened = await openFactionSettings(canvasElement);
    await waitFor(() =>
      expect(within(reopened).getByRole('checkbox', { name: 'Anyone signed in may add a variant' })).toBeChecked()
    );
    await userEvent.click(within(reopened).getByRole('checkbox', { name: 'Anyone signed in may add a variant' }));
    await waitFor(() =>
      expect(within(reopened).getByRole('checkbox', { name: 'Anyone signed in may add a variant' })).not.toBeChecked()
    );
  },
});

/**
 * Moving a variant to the top makes it the default, in the settings and in the Variants card alike.
 * The new default and the parent it follows then carry no eviction, since the default's branch stays.
 */
export const DetailFactionSettingsReorder = meta.story({
  args: { path: DREAMRULES_PATH },
  parameters: { database: withFourVariants },
  play: async ({ canvasElement }) => {
    const settings = await openFactionSettings(canvasElement);
    await expectFactionSettings(settings);
    const handle = within(settings).getByRole('button', { name: 'Reorder Dreamrules' });
    const names = () => settingsRows(settings).map((row) => row.name);
    /* dnd-kit cancels a drag on any window resize (#2309), and this page can still be resizing in CI, so a cancelled drag is tried again. */
    for (let attempt = 1; attempt <= 3 && names()[0] !== 'Dreamrules'; attempt++) {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      handle.focus();
      await userEvent.keyboard('[Space]');
      await waitFor(() => expect(handle).toHaveAttribute('aria-pressed', 'true'));
      await userEvent.keyboard('[ArrowUp]');
      await new Promise<void>((resolve) => setTimeout(resolve, 300));
      await userEvent.keyboard('[Space]');
      await new Promise<void>((resolve) => setTimeout(resolve, 300));
    }
    await waitFor(
      () =>
        expect(settingsRows(settings)).toEqual([
          { name: 'Dreamrules', evicts: false, whole: true },
          { name: 'Original', evicts: false, whole: true },
          { name: 'Tournament', evicts: true, whole: true },
          { name: 'Two players', evicts: true, whole: true },
        ]),
      { timeout: 30_000 }
    );
    const card = within(await findVariantsCard(canvasElement));
    await waitFor(() =>
      expect(card.getAllByRole('listitem').map((row) => within(row).getByRole('paragraph').textContent)).toEqual([
        'Dreamrules',
        'Original',
        'Tournament',
        'Two players',
      ])
    );
  },
});

/** On a laptop the settings open under the toolbar inside the page, with every name whole. */
export const DetailFactionSettingsLaptop = meta.story({
  args: { path: DREAMRULES_PATH },
  parameters: { database: withFourVariants },
  globals: { viewport: { value: 'appLaptop' } },
  play: async ({ canvasElement }) => {
    const settings = await openFactionSettings(canvasElement);
    await expectFactionSettings(settings);
    await expectWithinWidth(canvasElement, [settings]);
  },
});

/** On a narrow phone the settings still fit the page, with every name whole. */
export const DetailFactionSettingsMobile = meta.story({
  args: { path: DREAMRULES_PATH },
  parameters: { database: withFourVariants },
  globals: { viewport: { value: 'appMobileNarrow' } },
  play: async ({ canvasElement }) => {
    const settings = await openFactionSettings(canvasElement);
    await expectFactionSettings(settings);
    await expectWithinWidth(canvasElement, [settings]);
  },
});

/** A signed-out reader of a Faction with several variants sees the switcher, and no Faction settings. */
export const DetailKeepsFactionSettingsFromReaders = meta.story({
  args: { path: DREAMRULES_PATH },
  parameters: { database: withFourVariants, identity: null },
  play: async ({ canvasElement }) => {
    await expectVariantSwitcher(canvasElement, 'Dreamrules');
    const page = within(canvasElement.ownerDocument.body);
    await expect(page.queryByRole('button', { name: 'Faction settings' })).toBeNull();
  },
});

/** While the Faction has other live variants, the editor's hold deletes the variant alone and says only that. */
export const EditVariantAmongOthersDeletesOnlyTheVariant = meta.story({
  args: { path: `${DREAMRULES_PATH}/edit` },
  parameters: { database: withFourVariants },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await expect(page.findByRole('button', { name: 'Delete variant' }, { timeout: 30_000 })).resolves.toBeVisible();
    await expect(page.queryByRole('button', { name: 'Delete variant and faction' })).toBeNull();
  },
});

/**
 * Someone who maintains a variant and not its Faction edits the variant, and is offered neither the Faction settings nor a new variant while the Faction is closed.
 */
export const DetailWithoutFactionSettings = meta.story({
  args: { path: '/factions/house-atreides' },
  parameters: { database: variantMaintainerOutsideTheFactionGroup },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await expect(page.findByRole('link', { name: 'Edit faction' }, { timeout: 30_000 })).resolves.toBeVisible();
    await expect(page.queryByRole('button', { name: 'Faction settings' })).toBeNull();
    await expect(page.queryByRole('button', { name: 'Create variant' })).toBeNull();
  },
});

/**
 * The Faction's owner editing its last live variant: the delete hold says it takes the Faction too (#2928).
 */
export const EditLastVariantDeletesTheFaction = meta.story({
  args: { path: '/factions/house-atreides/edit' },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await expect(
      page.findByRole('button', { name: 'Delete variant and faction' }, { timeout: 30_000 })
    ).resolves.toBeVisible();
  },
});

/**
 * A card cites its faction's rulesets as their covers under its name: up to four, or three and a count of the rest.
 * A ruleset without a cover shows its initial, and a faction in no ruleset shows no row.
 */
export const CatalogueRulesetCovers = meta.story({
  args: { path: '/factions' },
  parameters: { database: withRulesetCovers },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await page.findAllByRole('link', { name: /House Atreides/ }, { timeout: 30_000 });
    const covers = (name: RegExp) => within(gridCards(page, name)[0]!).queryByRole('group', { name: /^Rulesets:/ });
    const atreides = covers(/House Atreides/)!;
    await expect(atreides).toHaveAccessibleName(
      'Rulesets: ClassicRules, Dreamrules, Landsraad, Sietch house rules, Spring Cup, Two players'
    );
    await expect(atreides.children).toHaveLength(4);
    await expect(within(atreides).getByText('+3')).toBeVisible();
    await waitFor(() => expect(atreides.querySelectorAll('img')).toHaveLength(3));
    /* Sietch house rules has no cover, so the Fremen's row holds two pictures and an initial. */
    const fremen = covers(/Fremen of the Deep Desert/)!;
    await expect(fremen).toHaveAccessibleName('Rulesets: Dreamrules, Sietch house rules, Spring Cup');
    await expect(within(fremen).getByText('S')).toBeVisible();
    await expect(covers(/Spacing Guild/)!.children).toHaveLength(1);
    await expect(covers(/Bene Tleilax/)).toBeNull();
  },
});
