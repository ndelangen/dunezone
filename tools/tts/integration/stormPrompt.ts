import { DOMParser } from 'linkedom';
import { expect } from 'vite-plus/test';

import type { Data } from './fakeTable';
/*
 * The opening storm's private number steppers on a four-seat table, ported from the FIXTURE in
 * test-first-storm.py. The storm marker and the medallion are stand-ins that record what the
 * prompt asks of them. With prompts, the UI also records its fades, as test-prompt.py did.
 */
import { playState } from './fixtures';
import { createTestSession } from './session';

export const byText = (a: unknown, b: unknown) => String(a).localeCompare(String(b));
const COLORS = ['White', 'Red', 'Orange', 'Blue', 'Grey'];

export type StormTable = ReturnType<typeof createStormTable>;

export function createStormTable({ prompts = false } = {}) {
  const s = createTestSession(undefined, { host: false });
  const g = s.game;
  const m = () => s.modules();
  const ui = g.UI as Data;

  const t = {
    s,
    g,
    play: {} as Data,
    descriptions: [] as string[],
    messages: [] as { message: string; color: PlayerColor | 'all' }[],
    holds: [] as boolean[],
    distances: [] as number[],
    finished: 0,
    markerReady: true,
    panelXml: '',
    updatedValues: {} as Record<string, string>,
    landed: undefined as (() => void) | undefined,
    medal: {} as Data,
    /* The prompt mixin's records. */
    mounts: 0,
    shown: [] as string[],
    hidden: [] as string[],
    attributes: {} as Record<string, Record<string, unknown>>,
    uiAssets: undefined as unknown,

    /* Runs the script and the fixture again, as the Python probes did on a reload. */
    run() {
      s.start();
      const seats = s.session().session.seats as string[];
      seats.length = 0;
      seats.push('White', 'Red', 'Orange', 'Blue');
      t.play = { count: seats.length, storm: 0, ring: [0, 17, 1, 8], opening: { index: 5 } };
      Object.assign(t, {
        descriptions: [],
        messages: [],
        holds: [],
        distances: [],
        finished: 0,
        markerReady: true,
        panelXml: '',
        updatedValues: {},
      });
      ui.setXml = (xml: string) => {
        t.panelXml = xml;
        t.updatedValues = {};
      };
      ui.setValue = (id: string, text: unknown) => {
        t.updatedValues[id] = String(text);
      };
      g.Player.Grey = { seated: false, color: 'Grey' };
      for (const color of COLORS) {
        const player = g.Player[color];
        player.seated = color !== 'Grey';
        player.steam_id = 'account-' + color;
        player.showInputDialog = () => {
          throw new Error('Expected a number stepper');
        };
      }
      g.printToColor = (message: string, color: PlayerColor) => t.messages.push({ message, color });
      g.printToAll = (message: string) => t.messages.push({ message, color: 'all' });
      t.medal = {
        isDestroyed: () => false,
        setLock: (value: boolean) => {
          t.medal.locked = value;
        },
        setDescription: (value: string) => t.descriptions.push(value),
      };
      const storm = m().Storm;
      storm.hold = (_: unknown, value: boolean) => t.holds.push(value);
      storm.spin = (play: Data, distance: number, done: () => void) => {
        if (!t.markerReady) {
          return false;
        }
        t.distances.push(distance);
        play.storm = (((play.storm - distance) % 18) + 18) % 18;
        t.landed = done;
        return true;
      };
      if (prompts) {
        t.installPrompts();
      }
    },
    installPrompts() {
      /* The harness advances Wait.time and Wait.frames at 60 fps. TTS can take several frames to load a panel and its art. */
      const condition = (done: () => void, ready: () => boolean) => {
        if (ready()) {
          done();
          return;
        }
        g.Wait.frames(() => condition(done, ready), 1);
      };
      g.Wait.condition = condition;
      ui.loading = false;
      Object.assign(t, { mounts: 0, shown: [], hidden: [], attributes: {} });
      const replace = ui.setXml;
      ui.getXml = () => t.panelXml;
      ui.setXml = (xml: string, assets?: unknown) => {
        t.mounts += 1;
        if (assets) {
          t.uiAssets = assets;
        }
        replace(xml);
      };
      const check = (id: string) => {
        if (ui.loading) {
          throw new Error('UI still loading');
        }
        if (!t.panelXml.includes(`id="${id}"`)) {
          throw new Error('No such panel ' + id);
        }
      };
      ui.show = (id: string) => {
        check(id);
        t.shown.push(id);
      };
      ui.hide = (id: string) => {
        check(id);
        t.hidden.push(id);
      };
      ui.setAttribute = (id: string, key: string, value: unknown) => {
        check(id);
        t.attributes[id] ??= {};
        t.attributes[id]![key] = value;
      };
    },
    start() {
      s.session().session.state.play = playState(t.play);
      m().FirstStorm.start(playState(t.play), t.medal as GObject, () => {
        t.finished += 1;
        t.play.opening.index += 1;
      });
    },
    /* The bid and prediction prompts from test-prompt.py, on the same table. */
    bidding() {
      Object.assign(t.play, { auction: { lotStep: 1 }, phaseStep: 1 });
      m().BidJournal.update(t.play, {});
    },
    history: (color: PlayerColor, action = 'bidHistoryOpen') => m().BidJournal.click(t.play, color, action),
    openOptions: (color: PlayerColor) => m().BidModerator.open(playState(t.play), color),
    closeOptions: (color: PlayerColor, id: string) => m().BidJournal.takeOption(t.play, color, id),
    pay(open: boolean) {
      const picker = {
        xml: '<Panel id="bidPayment" visibility="Orange" />',
        assets: [{ name: 'crest', url: 'crest.png' }],
      };
      m().BidJournal.update(t.play, {}, open ? picker : undefined);
    },
    predict() {
      const token = '/published/faction-tokens/Amber/token.jpg';
      const row = {
        seat: 1,
        owner: 'White',
        id: 'guess',
        order: 1,
        turn: 1,
        token,
        front: '/published/cards/test/prediction.jpg',
        back: '/published/cards/test/back.jpg',
      };
      const step = { kind: 'prediction', seat: 1, id: 'guess', order: 1 };
      const session = s.session().session;
      const play = {
        count: session.seats.length,
        opening: { index: 1, steps: [step], ordered: true },
        predictions: {
          rows: [row],
          roster: [
            { name: 'Amber', owner: 'White', token },
            { name: 'Blue', owner: 'Red', token: '/published/faction-tokens/Blue/token.jpg' },
          ],
        },
      };
      session.state.play = playState(play);
      m().Prediction.start(playState(play));
    },
    reopen: (color: PlayerColor) => m().FirstStorm.again(playState(t.play), color),
    changed: () => m().FirstStorm.changed(playState(t.play)),

    /* The panels as a player sees them, with each value the prompt updated in place. */
    panels() {
      const root = new DOMParser().parseFromString(`<UI>${t.panelXml}</UI>`, 'text/xml').querySelector('UI')!;
      for (const [id, text] of Object.entries(t.updatedValues)) {
        const found = [...root.querySelectorAll('*')].filter((node) => node.getAttribute('id') === id);
        expect(found, id).toHaveLength(1);
        found[0]!.textContent = text;
      }
      return [...root.children];
    },
    pad(color: string) {
      const pad = t
        .panels()
        .find((node) => node.tagName === 'Panel' && node.getAttribute('id') === `stormPad_${color}`);
      expect(pad, color).toBeDefined();
      return pad!;
    },
    buttons(color: string) {
      const ids = [...t.pad(color).querySelectorAll('Button')].map((button) => button.getAttribute('id')!);
      return Object.fromEntries(ids.map((id) => [id.slice(id.lastIndexOf('_') + 1), id])) as Record<string, string>;
    },
    expectVisibleTo(...colors: string[]) {
      const panels = t.panels();
      expect(panels.map((pad) => pad.getAttribute('id')).sort(byText)).toEqual(
        colors.map((c) => `stormPad_${c}`).sort(byText)
      );
      expect(panels.flatMap((pad) => [...pad.querySelectorAll('InputField')])).toHaveLength(0);
      for (const color of colors) {
        const pad = t.pad(color);
        expect(pad.getAttribute('visibility')).toBe(color);
        const buttons = [...pad.querySelectorAll('Button')];
        expect(buttons).toHaveLength(4);
        expect(Object.keys(t.buttons(color)).sort(byText)).toEqual(['confirm', 'minus', 'plus', 'random']);
        for (const button of buttons) {
          expect(button.getAttribute('onClick')).toBe('chooseStormNumber');
          expect(button.getAttribute('id')).toMatch(new RegExp(`^storm_\\d+_${color}_[a-z]+$`));
        }
        const values = [...pad.querySelectorAll('Text')]
          .map((item) => item.getAttribute('id') ?? '')
          .filter((id) => id.startsWith('stormValue_'));
        expect(values).toEqual([`stormValue_${color}`]);
      }
    },
    draft(color: PlayerColor) {
      const value = [...t.pad(color).querySelectorAll('Text')].find(
        (node) => node.getAttribute('id') === `stormValue_${color}`
      )!;
      return Number.parseInt(value.textContent || value.getAttribute('text')!, 10);
    },
    click(color: string, id: string) {
      g.chooseStormNumber(g.Player[color], '', id);
    },
    adjust(color: PlayerColor, value: number) {
      const difference = value - t.draft(color);
      const button = t.buttons(color)[difference > 0 ? 'plus' : 'minus']!;
      for (let i = 0; i < Math.abs(difference); i += 1) {
        t.click(color, button);
      }
      expect(t.draft(color)).toBe(value);
    },
    choose(color: PlayerColor, value: number) {
      t.adjust(color, value);
      t.click(color, t.buttons(color).confirm!);
    },
  };
  t.run();
  return t;
}
