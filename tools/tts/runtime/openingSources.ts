import { sheetById } from './extras';
import type { createExtras, Pieces } from './extras';
import { fate, halfCard, skills, traitors } from './openingState';
import type { Opening, Print } from './openingState';
import type { createSharedCase } from './sharedCase';
import { dealSpot } from './supplyLayout';
import { role as treachery } from './treachery';

export type Sources = {
  api: string;
  pieces: Pieces & {
    battlePriority: (this: void, card: { memo?: string }) => number;
    deck: (this: void, name: string, cards: Print[]) => GObjectData;
  };
  extras: Pick<ReturnType<typeof createExtras>, 'matches'> & { titles: Partial<Record<string, string>> };
  shared: Pick<ReturnType<typeof createSharedCase>, 'size' | 'shared'>;
};

function includeFate(data: GObjectData, piles: GObjectData[]) {
  for (const deck of data.ContainedObjects ?? []) {
    if (deck.GMNotes === fate) {
      piles.push(deck);
    }
  }
}

function center(s: Opening, role?: string) {
  if (role === fate) {
    return dealSpot(s, s.treachery === 0 ? 0 : 1.38);
  }
  if (role === skills) {
    return dealSpot(s, 1.38);
  }
  return dealSpot(s, s.skillBeside ? -1.38 : 0);
}

export function createSources(
  { api, pieces, extras, shared }: Sources,
  count: (piece: GObject, role: string) => number
) {
  const prefix = api + 'images/';

  function publication(url?: string) {
    if (typeof url === 'string' && url.startsWith(prefix)) {
      const [path, query] = pieces.jpgPath(url);
      return '/published/' + path.slice(prefix.length) + query;
    }
    return undefined;
  }

  function originalPrint(card: GObjectData, pile: GObjectData): Print | undefined {
    const sheet = card.CardID === undefined ? undefined : sheetById(card, card.CardID, pile.CustomDeck);
    const [face, reverse] = pieces.cardFaces(card, sheet);
    const front = publication(face);
    const back = publication(reverse);
    if (!front || !back) {
      return undefined;
    }
    const print: Print = { front, back };
    const battlePriority = pieces.battlePriority({ memo: card.Memo });
    if (battlePriority < 3) {
      print.asset = { data: { battlePriority } };
    }
    return print;
  }

  /* Keep the original prints and battle ranks. Never save GUIDs, hands or the shuffle order. */
  function snapshot(piles: GObjectData[], role: string, expected?: number) {
    const source: Print[] = [];
    for (const pile of piles) {
      for (const card of pile.ContainedObjects ?? [pile]) {
        if (card.GMNotes === role && !card.ContainedObjects) {
          const print = originalPrint(card, pile);
          if (!print) {
            return undefined;
          }
          source.push(print);
        }
      }
    }
    if (source.length === 0 || (expected !== undefined && source.length !== expected)) {
      return undefined;
    }
    return source.sort((a, b) => (a.front < b.front ? -1 : 1));
  }

  function prepare(s: Opening, plan: GObjectData[]) {
    s.dealt = { traitors: {}, treachery: {}, skills: {}, fate: {} };
    const supply: GObjectData[] = [];
    for (const pile of plan) {
      if (pile.Memo === 'dz:shared') {
        includeFate(pile, supply);
      }
    }
    for (const deck of supply) {
      s.fate = true;
      s.fateCount = (s.fateCount ?? 0) + shared.size(deck);
    }
    s.traitorSource = snapshot(plan, traitors, s.traitors);
    s.treacherySource = snapshot(plan, treachery, s.treachery);
    s.fateSource = snapshot(supply, fate, s.fateCount);
  }

  function freshDeck(role: string, source: Print[], spot: VectorTuple) {
    const data = pieces.deck(extras.titles[role] ?? 'Treachery', source);
    data.GMNotes = role;
    for (const card of data.ContainedObjects ?? [data]) {
      card.GMNotes = role;
    }
    const t = data.Transform;
    t.posX = spot[0];
    t.posY = 0.57 + halfCard * source.length;
    t.posZ = spot[2];
    t.rotZ = 180;
    return data;
  }

  /* Replace scaled seat packs before spawning. A manual deal keeps its original backs. */
  function centralize(s: Opening, plan: GObjectData[]) {
    if (s.manualTraitors || !s.traitorSource) {
      return;
    }
    for (let i = plan.length - 1; i >= 0; i--) {
      const data = plan[i];
      if (data.GMNotes === traitors) {
        plan.splice(i, 1);
      } else if (data.Memo === 'dz:shared' && data.ContainedObjects?.some((deck) => extras.matches(deck, skills))) {
        s.skillBeside = true;
      }
    }
    plan.push(freshDeck(traitors, s.traitorSource, center(s)));
    s.centralTraitors = true;
  }

  function recover(role: string, expected?: number) {
    const data: GObjectData[] = [];
    for (const piece of getObjects()) {
      if (count(piece, role) > 0) {
        if (expected === undefined) {
          return undefined;
        }
        data.push(piece.getData());
      }
      if (role === fate && shared.shared(piece)) {
        includeFate(piece.getData(), data);
      }
    }
    return snapshot(data, role, expected);
  }

  function restore(s: Opening) {
    if (!s.traitorSource && (s.traitors ?? 0) > 0) {
      s.traitorSource = recover(traitors, s.traitors);
    }
    if (!s.treacherySource && (s.treachery ?? 0) > 0) {
      s.treacherySource = recover(treachery, s.treachery);
    }
    /* Without an original count only the unopened case can prove a complete Fate deck. */
    const unopened = !s.fateShown && Object.keys(s.dealt?.fate ?? {}).length === 0;
    if (s.fate && !s.fateSource && (s.fateCount !== undefined || unopened)) {
      s.fateSource = recover(fate, s.fateCount);
      if (s.fateSource) {
        s.fateCount = s.fateSource.length;
      }
    }
  }

  return { prepare, centralize, restore, freshDeck, center };
}
