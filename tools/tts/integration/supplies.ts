/*
 * Deck selection on a full starter session, ported from SuppliesTest in test-supplies.py. Each
 * begin() loads a fresh table from a two-faction swap save and records every catalogue request;
 * missing and failing keys answer with an HTTP error one frame later.
 */
import { expect } from 'vite-plus/test';

import { expectControl } from './controls';
import type { Data, FakeObject } from './fakeTable';
import { createTestSession, responses } from './session';
import type { TestSession } from './session';

export const CARD_IMAGES = 'https://dune.zone/api/tts/v1/images/cards';
export const CASE = 'More decks and tokens';

export type SuppliesTable = ReturnType<typeof createSuppliesTable>;
export type CardEntry = [id: number, notes: string | undefined, face: string, back: string];

export function createSuppliesTable() {
  const data = responses();
  const rules = data['rulesets/r'];
  const slots = rules.slots as Data[];
  for (const entry of slots) {
    entry.asset.id = entry.asset.slug;
  }
  const requests: string[] = [];
  const failures: Record<string, number> = {};
  let s: TestSession | undefined;

  function deck(slug: string, kind = 'storm') {
    const supply = responses()['assets/deck/' + kind];
    Object.assign(supply.asset, { id: slug, slug, name: slug });
    supply.members[0].front = `/published/cards/test/${slug}.jpg`;
    data['assets/deck/' + slug] = supply;
    return supply.asset as Data;
  }
  rules.defaultStorm = deck('stock');

  const game = () => s!;
  const objects = () => game().objects();

  const table = {
    data,
    rules,
    slots,
    requests,
    failures,
    deck,
    get s() {
      return game();
    },
    get g() {
      return game().game;
    },
    /* A fresh table, loaded from a swap save, with the deal started. */
    begin(supplement?: Data[], before?: (s: TestSession) => void) {
      s?.uninstall();
      s = createTestSession(data);
      const g = s.game;
      const get = g.WebRequest.get;
      g.WebRequest.get = (url: string, callback: (response: Data) => void) => {
        const key = url
          .split('/v1/')[1]!
          .replace(/\?files=1(?:&paths=csv)?$/, '')
          .replace(/\.json$/, '');
        requests.push(key);
        if (key in failures || !(key in data)) {
          const status = failures[key] ?? 404;
          g.Wait.frames(() => callback({ response_code: status }));
          return undefined;
        }
        return get(url, callback);
      };
      before?.(s);
      const picks = ['a', 'b'].map((prefix, i) => ({ id: prefix.repeat(32), seat: i + 1, ready: true }));
      const saved: Data = { stage: 'swap', count: 2, rule: 'kiss', picks };
      if (supplement) {
        const rule = { id: 's', slug: 'more', name: 'More', ready: false };
        data.catalogue.rulesets.push(rule);
        data['rulesets/s'] = { ruleset: rule, slots: supplement };
        saved.extra = 'more';
      }
      s.load(JSON.stringify(saved));
      s.flip(s.find('dz:swap:start'));
      return s;
    },
    uninstall: () => s?.uninstall(),
    showSupplies() {
      for (let i = 0; i < 5; i += 1) {
        if (objects().some((o) => o.getGMNotes() === 'dz:bay:tray:storm')) {
          return;
        }
        game().turn(game().find('dz:setup:coin'), 15);
      }
      throw new Error('Setup did not reach the deck wells');
    },
    expectStorm(name: string) {
      table.showSupplies();
      const storm = objects().filter((o) => o.getGMNotes().startsWith('dz:supply:storm'));
      expect(storm).toHaveLength(1);
      expect(JSON.parse(storm[0]!.getGMNotes().split('|')[1]!)).toEqual({ effect: 5 });
      expect((Object.values(storm[0]!.data.CustomDeck)[0] as Data).FaceURL).toBe(`${CARD_IMAGES}/test/${name}.jpg`);
    },
    expectRetry(name: string) {
      const g = game();
      expect(g.state().stage).toBe('swap');
      expect(g.find('dz:swap:status').data.Text.Text).toContain(name);
      expect(g.find('dz:swap:help').data.Text.Text).toContain('reopen');
      for (const [action, label] of [
        ['start', 'startTitle'],
        ['redraft', 'back'],
      ] as const) {
        expectControl(
          g.find('dz:swap:' + action),
          g.find('dz:swap:' + label),
          action[0]!.toUpperCase() + action.slice(1)
        );
      }
      expect(objects().some((o) => o.getGMNotes() === 'dz:map')).toBe(false);
    },
    cardOrder(pile: Data): CardEntry[] {
      return ((pile.ContainedObjects?.length ? pile.ContainedObjects : [pile]) as Data[]).map((card) => {
        const sheet = card.CustomDeck[String(Math.floor(card.CardID / 100))];
        return [card.CardID, card.GMNotes, sheet.FaceURL, sheet.BackURL];
      });
    },
    /* A case holds one face-down deck with a double back under the real cards. */
    protected(bag: FakeObject, size: number) {
      const contents = Object.values(bag.data.ContainedObjects) as Data[];
      expect(contents).toHaveLength(1);
      const pile = contents[0]!;
      expect(pile.Name).toBe('Deck');
      expect(pile.Transform.rotZ).toBe(180);
      const cards = table.cardOrder(pile);
      expect(cards).toHaveLength(size + 1);
      expect(Object.values(pile.DeckIDs)).toEqual(cards.map((card) => card[0]));
      expect(cards.flatMap((card, i) => (card[1] === 'dz:double-back' ? [i] : []))).toEqual([size]);
      expect(cards.at(-1)![2]).toBe(cards.at(-2)![3]);
      expect(cards.at(-1)![3]).toBe(cards.at(-2)![3]);
      expect(cards.slice(0, -1).map((card) => card[0])).not.toContain(cards.at(-1)![0]);
      return [pile.Nickname ?? '', pile.GMNotes, cards.slice(0, -1)] as const;
    },
    /* Takes the deck out as TTS Search does and checks its cover comes off. */
    search(bag: FakeObject, size: number) {
      const expected = table.protected(bag, size);
      const pack = bag.takeObject();
      table.g.onObjectLeaveContainer(bag, pack);
      game().flush();
      const piece = (size === 1 ? pack.remainder : pack) as FakeObject;
      expect(piece.type).toBe(size === 1 ? 'Card' : 'Deck');
      expect(piece.isDestroyed()).toBe(false);
      expect(piece.is_face_down).toBe(true);
      expect([piece.data.Nickname ?? '', piece.getGMNotes(), table.cardOrder(piece.data)]).toEqual(expected);
      expect(objects().some((o) => o.getGMNotes() === 'dz:double-back')).toBe(false);
      return piece;
    },
    returnToCase(bag: FakeObject, piece: FakeObject) {
      const order = table.cardOrder(piece.data);
      const expected = [piece.data.Nickname ?? '', piece.getGMNotes(), order];
      /* TTS must wait for the back before it can list this deck in Search. */
      expect(table.g.tryObjectEnterContainer(bag, piece)).toBe(false);
      expect(bag.getQuantity()).toBe(0);
      game().flush();
      expect(piece.isDestroyed()).toBe(true);
      expect(table.protected(bag, order.length)).toEqual(expected);
    },
  };
  return table;
}
