import { factionOf } from '@shared/play/drafting';
import type { GameSnapshot } from '@shared/play/protocol';
import { TUTORIAL_RECIPE } from '@shared/tutorial/recipe';

import type { GuideTask } from '@app/widgets/tutorial-guide/TutorialGuide';

import type { ChapterScript, TablePlayers } from './chapterScript';
import { element, task } from './guideChecks';

/*
 * "Draft and trade": the table from the moment the last seat is taken, before anyone has drafted.
 * The learner searches the catalogue, drafts Space Orks and bans the Ixians, the others draft the rest of the official six, and once everyone is ready
 * the table deals each player a faction and a station, as the recording dealt them. Then four minutes of trading:
 * the learner offers a trade, takes it back, and readies with the rest, which ends trading and starts the setup.
 */

const LEARNER = TUTORIAL_RECIPE.learner;
const DRAFT = 'Space Orks';
const allFactionsSwitch = () => document.querySelector<HTMLInputElement>('[data-drafting-panel] [role="switch"]');
const allFactions = () => allFactionsSwitch()?.checked === true;
const SEARCH = '[data-drafting-panel] input[aria-label="Search factions"]';
const search = () => document.querySelector<HTMLInputElement>(SEARCH);
const searched = (text: string) => search()?.value.trim().toLowerCase() === text.toLowerCase();
const BAN = 'Ixians';

/*
 * A button in the drafting list's row for a faction, by the button's own word. The row's name must be the faction's whole name,
 * its first text, before the " · Variant" span after it, so a search that also lists "Ixians (In Progress)" still finds the Ixians.
 */
const rowName = (name: Element) => name.firstChild?.textContent?.trim();
const draftButton =
  (faction: string, word: 'Draft' | 'Ban', linked = true) =>
  () => {
    const row = [...document.querySelectorAll('[data-drafting-panel] li')].find(
      (item) =>
        [...item.querySelectorAll('p')].some((name) => rowName(name) === faction) &&
        (!linked ||
          [...item.querySelectorAll('p')].some((note) => note.textContent?.trim() === 'suitable for this ruleset'))
    );
    return (
      [...(row?.querySelectorAll('button') ?? [])].find((button) => button.textContent?.trim().startsWith(word)) ?? null
    );
  };

/* The header's Ready toggle, in the draft and while trading. */
const readyButton = () =>
  [...document.querySelectorAll('header button')].find((button) => button.textContent?.trim().startsWith('Ready')) ??
  null;

const factionId = (snapshot: () => GameSnapshot, name: string, linked = true) =>
  snapshot().draft?.factions.find((faction) => (!linked || faction.linked) && faction.name === name)?.id;

/* The others draft the factions the recording dealt them and declare themselves ready, as players at a real table would. */
function othersDraft(snapshot: () => GameSnapshot, players: TablePlayers, selected: string) {
  const seats = snapshot().roster?.seats ?? [];
  const official = ['Bene Gesserit', 'Fremen', 'Atreides', 'Harkonnen', 'Emperor', 'Spacing Guild'].filter(
    (name) => name !== selected
  );
  players.others().forEach((seat, index) => {
    const name = official[index];
    const id = name && factionId(snapshot, name);
    if (id && seats.some((entry) => entry.id === seat)) {
      players.act(seat, { kind: 'draft-pick', factionId: id });
    }
  });
  return keepOthersReady(snapshot, players);
}

/*
 * A change to a pick or ban clears everyone's readiness, so the others ready up again whenever they find themselves not ready.
 * Once the deal ends the draft there is nothing left to be ready for, so they stop rather than send what the table refuses.
 */
export function keepOthersReady(snapshot: () => GameSnapshot, players: TablePlayers) {
  const readyUp = () => {
    const { stage, draft } = snapshot();
    if (stage !== 'drafting' || !draft) {
      clearInterval(watch);
      return;
    }
    const ready = draft.ready;
    for (const seat of players.others()) {
      if (!ready.includes(seat)) {
        players.act(seat, { kind: 'draft-ready', ready: true });
      }
    }
  };
  const watch = setInterval(readyUp, 500);
  readyUp();
  return () => clearInterval(watch);
}

/* The others declare themselves ready to start, which ends trading once the learner is ready too. */
function othersReady(players: TablePlayers) {
  for (const seat of players.others()) {
    const round = players.viewOf(seat).swapping?.round;
    if (round) {
      players.act(seat, { kind: 'swap-ready', round, seat, ready: true });
    }
  }
}

const myOffer = (snapshot: () => GameSnapshot) =>
  snapshot().swapping?.offers.some((offer) => offer.origin === LEARNER) ?? false;

/* Trading ends once everyone is ready or its four minutes run out; a learner who lets them run out has nothing left to trade, so the trade tasks count as passed. */
const tradingOver = (snapshot: () => GameSnapshot) =>
  snapshot().swapping?.closed === true || snapshot().stage !== 'swapping';

/*
 * What the deal gave the learner, and whom to offer a trade. The deal follows the recording only when the draft matches it;
 * a learner who drafts or bans more is dealt at random, so the text names what the table actually dealt.
 */
const dealt = (snapshot: () => GameSnapshot) =>
  snapshot().roster?.seats.find((entry) => entry.id === LEARNER)?.faction?.name ?? 'your faction';
const PARTNER = 'Atreides';
const partner = (snapshot: () => GameSnapshot) => {
  const others = (snapshot().roster?.seats ?? [])
    .filter((entry) => entry.id !== LEARNER)
    .flatMap((entry) => (entry.faction ? [entry.faction.name] : []));
  return others.includes(PARTNER) ? PARTNER : (others[0] ?? PARTNER);
};

function tasks(snapshot: () => GameSnapshot, players: TablePlayers): GuideTask[] {
  return [
    task({
      id: 'search',
      task: 'Find a faction',
      detail:
        "Everyone's here! Before factions are dealt, you choose which ones go into the pool together.\n\nThe search box helps you find them. Type atr to look for Atreides.",
      anchor: { kind: 'page', element: element(SEARCH) },
      begin: () => undefined,
      done: () => searched('atr'),
    }),
    task({
      id: 'suitability',
      task: 'Find a suitable faction',
      detail:
        'Search starts with factions from your ruleset, labelled "suitable for this ruleset".\n\nMany factions come in several variants, shown after the name. A game takes one variant of each faction, so once one is drafted, its other variants show "Drafted as …".\n\nWant something less conventional? Turn on Show all factions.',
      anchor: {
        kind: 'page',
        element: () => allFactionsSwitch()?.labels?.[0]?.querySelector('.mantine-Switch-track') ?? null,
      },
      begin: () => undefined,
      done: allFactions,
    }),
    task({
      id: 'search-orks',
      task: 'Find the Space Orks',
      detail: 'Now you can search the whole catalogue. Replace atr with ork in the search box.',
      anchor: { kind: 'page', element: element(SEARCH) },
      begin: () => undefined,
      done: () => allFactions() && searched('ork'),
    }),
    task({
      id: 'draft',
      task: 'Draft Space Orks',
      detail:
        'Space Orks on Arrakis? Why not! Press Draft to add them to the pool.\n\nAnyone could be dealt this faction, including you.',
      anchor: { kind: 'page', element: () => draftButton(DRAFT, 'Draft', false)() ?? search() },
      begin: () => undefined,
      done: () => {
        const id = factionId(snapshot, DRAFT, false);
        return Boolean(id && snapshot().draft?.picks[LEARNER]?.includes(id));
      },
    }),
    task({
      id: 'ban',
      task: `Ban the ${BAN}`,
      detail: `Not keen on playing against the ${BAN}? Search for Ixians, then press Ban.\n\nA ban covers every variant of a faction, and a banned faction can't be dealt, even if another player drafts it.`,
      anchor: { kind: 'page', element: () => draftButton(BAN, 'Ban')() ?? search() },
      begin: () => undefined,
      /* A ban on any variant of the Faction bans all of it, so any of them counts. */
      done: () => {
        const draft = snapshot().draft;
        const id = factionId(snapshot, BAN);
        return Boolean(
          draft && id && draft.bans[LEARNER]?.some((banned) => factionOf(draft, banned) === factionOf(draft, id))
        );
      },
    }),
    task({
      id: 'ready',
      task: 'Ready for the deal',
      detail:
        'The other players have made their picks. Press Ready in the top right.\n\nWhen everyone is ready, each player gets a random faction and seat.',
      anchor: { kind: 'page', element: readyButton },
      begin: () => othersDraft(snapshot, players, DRAFT),
      done: () => snapshot().stage === 'swapping',
      finish: (stop: () => void) => stop(),
    }),
    task({
      id: 'offer',
      task: 'Offer a trade',
      get detail() {
        return `You got ${dealt(snapshot)}! You have four minutes to agree on a trade, which swaps both factions and seats.\n\nWant to try? Click the ${partner(snapshot)} token below the table, then press the Offer trade icon (two arrows) in its toolbar. They can choose whether to accept.`;
      },
      anchor: {
        kind: 'page',
        element: () =>
          document.querySelector('button[aria-label^="Offer trade to"]') ??
          document.querySelector(`nav[aria-label="Chats"] button[aria-label*=", ${CSS.escape(partner(snapshot))}"]`),
      },
      begin: () => undefined,
      done: () => myOffer(snapshot) || tradingOver(snapshot),
    }),
    task({
      id: 'cancel',
      task: 'Cancel your offer',
      get detail() {
        return `Changed your mind? Press the hourglass, Cancel offer, in the same panel to keep ${dealt(snapshot)}.`;
      },
      anchor: { kind: 'page', element: element('button[aria-label^="Cancel offer to"]') },
      begin: () => undefined,
      done: () => !myOffer(snapshot) || tradingOver(snapshot),
    }),
    task({
      id: 'start',
      task: 'Start the game',
      detail:
        'Press Ready in the top right. Setup begins when everyone is ready or the four-minute trading period ends.',
      anchor: { kind: 'page', element: readyButton },
      begin: () => othersReady(players),
      done: () => tradingOver(snapshot),
    }),
  ];
}

/* One line for each part of the chapter, in the order it was played. */
const learned = [
  'Search for a faction and check whether it suits the ruleset',
  'Draft one variant of each faction you want in the pool',
  'Ban a faction to rule out all its variants',
  'Press Ready. When everyone is ready, each player gets a random faction and seat',
  'Offer a trade. If the other player accepts, you swap factions and seats',
  'Setup starts after four minutes of trading or when everyone presses Ready',
];

export const draftAndTrade: ChapterScript = {
  slug: 'draft-and-trade',
  checkpoint: 'drafting',
  tasks,
  example:
    'Your group wants Space Orks in the draft. Turn on Show all factions, search for "ork" and press Draft. If someone else gets the Orks, click their token below the table and choose Offer trade.',
  learned,
};
