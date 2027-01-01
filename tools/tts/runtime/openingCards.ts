import { start as deal } from './deal';
import { hasHolder } from './hands';
import { home } from './motion';
import { createPiles, shuffle } from './openingPiles';
import type { PileServices } from './openingPiles';
import { createSources } from './openingSources';
import type { Sources } from './openingSources';
import { fate, skills, traitors } from './openingState';
import type { Opening, OpeningPlay, Print } from './openingState';
import type { createSharedCase } from './sharedCase';
import { treacherySpot } from './supplyLayout';
import { role as treachery } from './treachery';

type Done = (this: void, problem?: string) => void;
type Services = Sources &
  PileServices & {
    shared: Pick<ReturnType<typeof createSharedCase>, 'ensure' | 'store' | 'withdraw'>;
  };
type Setup = OpeningPlay & { opening: Opening };
type Job = { role: string; count: number };
type Key = 'traitors' | 'treachery' | 'fate';
type Deck = { key: Key; role: string; source: Print[] };
type Replacement = { key: Key; old: GObject[]; data: GObjectData };

function complete(source?: Print[], count?: number): source is Print[] {
  return !!source && source.length > 0 && source.length === count;
}

function startingDecks(s: Opening): Deck[] | undefined {
  const decks: Deck[] = [];
  if ((s.treachery ?? 0) > 0) {
    if (!complete(s.treacherySource, s.treachery)) {
      return undefined;
    }
    decks.push({ key: 'treachery', role: treachery, source: s.treacherySource });
  }
  if (s.fate) {
    if (!complete(s.fateSource, s.fateCount)) {
      return undefined;
    }
    decks.push({ key: 'fate', role: fate, source: s.fateSource });
  }
  if (decks.length > 0) {
    return decks;
  }
  return undefined;
}

function resetDecks(s: Opening): Deck[] | undefined {
  const step = s.steps[s.index - 1];
  if (step?.kind === 'traitors' && complete(s.traitorSource, s.traitors)) {
    return [{ key: 'traitors', role: traitors, source: s.traitorSource }];
  }
  if (step?.kind === 'treachery') {
    return startingDecks(s);
  }
  return undefined;
}

function canReset(s: Opening) {
  return resetDecks(s) !== undefined;
}

function spawn(data: GObjectData) {
  try {
    return spawnObjectData({ data });
  } catch {
    /* The caller can still discard a partial replacement and keep every original. */
    return undefined;
  }
}

function spawnReplacements(replacements: Replacement[]) {
  const spawned: GObject[] = [];
  for (const { data } of replacements) {
    const pile = spawn(data);
    if (!pile) {
      for (const other of spawned) {
        other.destruct();
      }
      return undefined;
    }
    spawned.push(pile);
  }
  return spawned;
}

function ledgerFor(s: Opening): NonNullable<Opening['dealt']> {
  s.dealt ??= { traitors: {}, treachery: {} };
  return s.dealt;
}

/* A completed deal in an old save may already have left the hand. */
function restoreLedger(s: Opening) {
  const legacy = !s.dealt;
  const ledger = ledgerFor(s);
  ledger.skills ??= {};
  ledger.fate ??= {};
  if (legacy) {
    const complete = Math.min(s.steps?.length ?? 0, s.index - 1);
    for (let i = 0; i < complete; i++) {
      const { kind } = s.steps[i];
      if (kind === 'traitors' || kind === 'treachery' || kind === 'skills' || kind === 'fate') {
        const row = (ledger[kind] ??= {});
        for (const player of s.players) {
          row[String(player.seat)] = kind === 'traitors' ? s.count : player.count;
        }
      }
    }
  }
}

export function createOpeningCards(services: Services) {
  const { extras, returns, shared, seats } = services;
  const { scan, stack, count, kept } = createPiles(services);
  const { prepare, centralize, restore, freshDeck, center } = createSources(services, count);

  function start(play: OpeningPlay) {
    if (play.opening && !play.queue) {
      restoreLedger(play.opening);
      returns.restore(play);
      restore(play.opening);
    }
  }

  function stage(play: OpeningPlay) {
    const s = play.opening;
    shared.ensure();
    if (!s?.dealt || s.traitorsPlaced || Object.keys(s.dealt.traitors).length > 0 || (s.traitors ?? 0) === 0) {
      return;
    }
    const cards = scan(traitors, 'deal', !s.centralTraitors, s.returned);
    if (typeof cards === 'string' || cards.count !== s.traitors || Object.keys(cards.held).length > 0) {
      return;
    }
    if (s.centralTraitors) {
      if (cards.piles.length === 1) {
        shuffle(cards.piles[0]);
        s.traitorsPlaced = true;
        s.centralTraitors = undefined;
      }
      return;
    }
    const pile = stack(cards, traitors);
    if (pile) {
      s.traitorsPlaced = true;
      shuffle(pile);
      home(pile, center(s), [0, 180, 180]);
    }
  }

  function remaining(box: GObject, roles: string[]): Job[] | string {
    if (box.isDestroyed()) {
      return 'Check the deck case.';
    }
    const jobs: Job[] = [];
    const contents = box.getData().ContainedObjects ?? [];
    for (const role of roles) {
      const cards = scan(role, 'pack');
      if (typeof cards === 'string') {
        return cards;
      }
      const stored = contents.filter((item) => extras.matches(item, role)).length;
      if (cards.count > 0 || stored > 1) {
        jobs.push({ count: cards.count, role });
      }
    }
    return jobs;
  }

  function storePile(box: GObject, s: Opening, job: Job, done: Done) {
    if (box.isDestroyed()) {
      done('Check the deck case.');
      return;
    }
    const { role } = job;
    const spot = center(s, role);
    spot[1] = 3;
    /* A previous attempt may have stored a pile before a late return or a reload. */
    shared.withdraw(
      box,
      (data) => extras.matches(data, role),
      spot,
      (previous) => {
        if (!previous) {
          done('Check the cards beside the case.');
          return;
        }
        const total = previous.reduce((n, piece) => n + Math.max(1, piece.getQuantity()), job.count);
        const current = scan(role, 'pack');
        if (typeof current === 'string') {
          done(current);
          return;
        }
        if (current.count !== total) {
          done('Check the remaining cards.');
          return;
        }
        const pile = stack(current, role);
        if (!pile) {
          done('Stack the remaining cards by type first.');
          return;
        }
        shuffle(pile);
        shared.store(box, pile, role, extras.titles[role], done);
      }
    );
  }

  function pack(play: Setup, done: Done) {
    const s = play.opening;
    if (s.skillsJoining) {
      done('Wait for the deck to land.');
      return;
    }
    const roles = s.steps[s.index - 1].kind === 'treachery' ? [fate] : [traitors, skills];
    const box = shared.ensure();
    if (!box || hasHolder(box.held_by_color)) {
      done('Set the deck case down first.');
      return;
    }

    /* Let a simultaneous drop register in its destination zone before counting. */
    Wait.frames(() => {
      const jobs = remaining(box, roles);
      if (typeof jobs === 'string') {
        done(jobs);
        return;
      }
      const store = (i: number): void => {
        const job = jobs[i];
        if (!job) {
          const late = remaining(box, roles);
          if (typeof late === 'string') {
            done(late);
            return;
          }
          if (late.length > 0) {
            done('More cards arrived. Advance again to pack them.');
            return;
          }
          returns.leave(play);
          done();
          return;
        }
        storePile(box, s, job, (problem) => {
          if (problem) {
            done(problem);
            return;
          }
          store(i + 1);
        });
        return undefined;
      };
      store(0);
    }, 3);
  }

  function reset(play: Setup, done: Done) {
    const s = play.opening;
    const originals = resetDecks(s);
    if (!originals) {
      done('This save needs the original cards to restore the deck.');
      return;
    }
    /* A mixed Fate pile or failed second spawn must leave the original Treachery cards untouched. */
    const replacements: Replacement[] = [];
    for (const { key, role, source } of originals) {
      const cards = scan(role, 'reset');
      if (typeof cards === 'string') {
        done(cards);
        return;
      }
      const spot = role === treachery ? treacherySpot(play) : center(s, role);
      replacements.push({ key, old: cards.piles, data: freshDeck(role, source, spot) });
    }
    const spawned = spawnReplacements(replacements);
    if (!spawned) {
      done('Could not restore the cards. The original cards are still in place.');
      return;
    }
    if (originals[0].role === traitors) {
      returns.leave(play);
      s.traitorsPlaced = true;
      s.centralTraitors = undefined;
    }
    for (const { key, old } of replacements) {
      for (const piece of old) {
        piece.destruct();
      }
      ledgerFor(s)[key] = {};
    }
    Wait.frames(() => {
      for (const pile of spawned) {
        if (pile.isDestroyed()) {
          done('Check the restored deck.');
          return;
        }
        shuffle(pile);
      }
      done();
    }, 12);
  }

  function act(play: Setup, action: string, seat: number | undefined, done: Done) {
    const s = play.opening;
    if (s.skillsJoining) {
      done('Wait for the deck to land.');
      return;
    }
    if (action === 'reset') {
      reset(play, done);
      return;
    }
    if (action !== 'deal' && action !== 'skills' && action !== 'treachery' && !(action === 'fate' && s.fate)) {
      done('Choose a setup action.');
      return;
    }
    if (action === 'deal' && s.manualTraitors) {
      done('Deal this traitor deck by hand.');
      return;
    }
    const kind = action === 'deal' ? 'traitors' : action;
    const role = { traitors, skills, treachery, fate }[kind];
    const dealt = (ledgerFor(s)[kind] ??= {});
    const original = !s.traitorsPlaced && Object.keys(dealt).length === 0;
    const cards = scan(role, action, original, s.returned);
    if (typeof cards === 'string') {
      done(cards);
      return;
    }
    deal({
      opening: s,
      seat,
      seats: seats(),
      kind,
      role,
      dealt,
      cards,
      stack,
      count,
      done,
      rescan: () => scan(role, action, false, s.returned),
      home: (pile, landed) => home(pile, center(s, role), [0, 180, 180], landed),
    });
  }

  return { prepare, centralize, kept, start, stage, pack, canReset, act };
}
