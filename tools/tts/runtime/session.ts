import { createSessionBuild } from './sessionBuild';
import { createSessionDeal } from './sessionDeal';
import { createSessionEvents } from './sessionEvents';
import { createSessionModules } from './sessionModules';
import { createSessionRequests } from './sessionRequests';
import { createSessionSave } from './sessionSave';
import type { Play, Session } from './sessionSave';
import { createSessionSetup } from './sessionSetup';

export function createSession(options: Parameters<typeof createSessionModules>[0]) {
  const session: Session = { state: { stage: 'welcome', page: 1 }, seats: [] };
  // Each phase controller sees its own part of the same table. Resolve its callbacks
  // only when the player starts the next step, after all controllers exist.
  const modules = createSessionModules(options, session, {
    request: (play, coin, color, delta) => events.request(play as Play, coin, color, delta),
    beginPlay: (play) => events.beginPlay(play as Play),
    loadStep: (play, done) => deal.loadStep(play as Play, done),
  });
  const requests = createSessionRequests(modules, session);
  const deal = createSessionDeal(modules, session, requests.get);
  const setup = createSessionSetup(modules, session, { ...requests, build: () => build.build() });
  const build = createSessionBuild(modules, session, {
    ...requests,
    checkSkins: (map) => setup.checkSkins(session.state, map),
    prepareMap: deal.prepareMap,
    startStations: deal.startStations,
    deal: deal.deal,
  });
  const events = createSessionEvents(modules, session, { ...requests, ...setup });
  const save = createSessionSave(modules, session, setup, deal);
  const { beginPlay: _begin, request: _request, ...handlers } = events;
  const callbacks = Object.assign(handlers, save);
  Object.assign(globalThis, callbacks);
  return { session, modules, setup, events, callbacks };
}
