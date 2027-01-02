import type { Label } from './letterFit';
import type { Kit as OpeningKit } from './openingSteps';
import type { PhaseEntry } from './phaseTrack';
import type { Kit as PredictionKit } from './predictionState';
import type { Library } from './rulebooksEditions';
import type { SetupState } from './sessionCatalogue';
import type { SessionModules } from './sessionModules';
import type { Session } from './sessionSave';
import { loadSupplies } from './sessionSupplies';
import type { BuildRequest, LoadActions, SupplyKit, SupplyState } from './sessionSupplies';

type Plan = Parameters<SessionModules['placement']['layout']['plan']>;
type Declaration = Omit<Extract<PhaseEntry, { before: string }>, 'seat' | 'order'>;
type PhaseKit = { seat: number; definition: { data: { extraPhases?: Declaration[] } } };
type Kit = Plan[1][number] &
  Parameters<SessionModules['decks']['prepare']>[0][number] &
  OpeningKit &
  PredictionKit &
  PhaseKit &
  SupplyKit;
export type BuildBoard = Plan[0] & {
  id: string;
  front?: string;
  skinFingerprint?: string;
  labels: (Label & { key: string })[];
};
export type BuildState = SupplyState & {
  showFactionSheets?: boolean;
  busy?: boolean | object;
  play?: undefined;
  board?: { id: string; slug: string; name: string };
  skin?: SetupState['skin'];
  skins?: SetupState['skins'];
  skinFingerprint?: string;
  catalogue: { phases: PhaseEntry[] };
  picks: ((Kit['variant'] & { id: string }) | undefined)[];
  rules: { ruleset: { name: string }; battleDialing?: NonNullable<Plan[5]> };
  lookup?: NonNullable<Parameters<SessionModules['order']['prepare']>[1]>;
  library?: Library;
};

export function composePhases(standards: PhaseEntry[], kits: PhaseKit[]) {
  const extra: PhaseEntry[] = [];
  for (const kit of kits) {
    for (const entry of kit.definition.data.extraPhases ?? []) {
      if (entry.before !== 'traitors' && entry.before !== 'forces') {
        extra.push(Object.assign(entry, { seat: kit.seat, order: extra.length + 1 }));
      }
    }
  }
  const phases: PhaseEntry[] = [];
  for (const standard of standards) {
    for (const entry of extra) {
      if (entry.before === standard.id) {
        phases.push(entry);
      }
    }
    phases.push(standard);
  }
  return phases;
}

type Supplies = {
  shared: Parameters<SessionModules['kit']['discoveries']['plan']>[1];
  spice: Plan[3];
  issues: string[];
};

function prepareTable(
  modules: SessionModules,
  state: BuildState,
  seats: PlayerSeatColor[],
  board: BuildBoard,
  kits: Kit[],
  { shared, spice, issues }: Supplies
) {
  const {
    placement: { layout },
    kit: { discoveries, inlay, forces },
    opening,
    stations,
  } = modules;
  const [plan, roster, warnings] = layout.plan(board, kits, shared, spice, state.skin, state.rules.battleDialing);
  const discoveryCases = discoveries.plan(plan, shared);
  const phases = composePhases(state.catalogue.phases, kits);
  const setup = opening.prepare(kits, plan, issues);
  board.territories.forEach((part, i) => {
    if (part.type === 'polar' && board.labels[i]) {
      board.labels[i].polar = true;
    }
  });
  for (const issue of issues) {
    warnings.push(issue);
  }
  const play = {
    count: seats.length,
    openSheetsOnDeal: state.showFactionSheets ? kits.map(({ seat, variant }) => ({ seat, id: variant.id })) : undefined,
    seats,
    inlays: inlay.prepare(kits),
    storm: 5,
    sectors: board.sectors,
    labels: board.labels,
    roster,
    queue: plan,
    phases,
    tanks: stations.tanks.roster(kits, plan),
    boardId: board.id,
    opening: setup,
    predictions: modules.prediction.prepare(kits),
    order: modules.order.prepare(kits, state.lookup),
    auction: modules.decks.prepare(kits),
    dials: forces.prepare(kits),
    previews: stations.plan.prepare(plan),
    details: board.details,
    skin: state.skin,
    territories: board.territories,
    mapOptions: { board: state.board, front: board.front, skinFingerprint: board.skinFingerprint, skins: state.skins },
    library: state.library,
    discoveryCases,
    title: state.rules.ruleset.name + ' / ' + board.name,
  };
  modules.phase.order(phases, play.storm, play.count);
  const base = plan.shift()!;
  opening.order(play);
  const [queue] = layout.batch(play, plan);
  play.queue = queue;
  base.GMNotes = 'dz:map';
  if (layout.beforeForces(play)) {
    /* A guest can render the spawn before it receives setInvisibleTo. */
    base.Transform.posY -= 5;
    base.Transform.scaleX = 0.02;
    base.Transform.scaleZ = 0.02;
  }
  base.Description = play.title + '\n' + roster.join('\n') + '\n' + warnings.join('\n');
  return { play, base, warnings };
}

type BuildPlay = ReturnType<typeof prepareTable>['play'] & { map: string };
type Actions = LoadActions & {
  building: (this: void, attempt: object) => boolean;
  checkSkins: (this: void, board: BuildBoard) => void;
  protect: (this: void, callback: (this: void) => void) => void;
  prepareMap: (this: void, play: BuildPlay) => void;
  startStations: (this: void, play: BuildPlay) => void;
  deal: (this: void, play: BuildPlay) => void;
};

export function createSessionBuild(modules: SessionModules, session: Session, actions: Actions) {
  const {
    kit: { pieces, table, discoveries },
    placement: { layout },
    swapping,
    setupProgress,
    decks,
  } = modules;
  const { building, fail } = actions;
  /* Only the active attempt's callbacks run while setup still owns the session. */
  const current = () => session.state as BuildState;

  function spawn(prepared: ReturnType<typeof prepareTable>, attempt: object) {
    const { play, base, warnings } = prepared;
    const support = spawnObjectData({
      data: base,
      callback_function: (map) => {
        if (!building(attempt)) {
          return map.destruct();
        }
        const game = Object.assign(play, { map: map.getGUID() });
        session.state = { play: game };
        swapping.clear(true);
        table.privacy(session.seats);
        discoveries.start(game, decks.stage(game) === 'all');
        actions.prepareMap(game);
        for (const issue of warnings) {
          printToAll(issue, [1, 0.72, 0.32] as const);
        }
        /* Give the phase track and revival stations a frame before setting out trays and private zones. */
        Wait.frames(() => {
          if (session.state.play === game) {
            actions.startStations(game);
            actions.deal(game);
          }
        }, 1);
        return undefined;
      },
    });
    if (!support && session.state.busy === attempt) {
      fail('Could not place the board. Click Start to retry.');
      return;
    }
    if (support && layout.beforeForces(play)) {
      table.onlyFor(support);
    }
  }

  function buildRequests(board: NonNullable<BuildState['board']>, picks: BuildState['picks']) {
    const requests: BuildRequest[] = [{ path: 'boards/' + board.slug, name: board.name }];
    for (let i = 0; i < session.seats.length; i++) {
      const item = picks[i];
      /* The trade step decides when setup may start; the last open seat needs no confirmation. */
      if (item) {
        requests.push({ path: 'factions/' + item.id, name: item.name, seat: i + 1 });
      }
    }
    if (requests.length !== session.seats.length + 1) {
      fail('Redraft to fill every seat.');
      return undefined;
    }
    return requests;
  }

  function factionKits(data: Record<string, unknown>) {
    const kits: Kit[] = [];
    for (let i = 0; i < session.seats.length; i++) {
      const variant = current().picks[i];
      if (variant) {
        const definition = data['factions/' + variant.id] as Kit['definition'];
        kits.push({ seat: i + 1, variant, definition, extras: [] });
      }
    }
    return kits;
  }

  function checkSkin(attempt: object, supplies: (this: void) => void) {
    const { skin } = current();
    if (!skin) {
      supplies();
      return;
    }
    swapping.preparing('Checking board skin');
    setupProgress.stage('Checking board skin');
    WebRequest.head(pieces.skin(skin), (request) => {
      if (!building(attempt)) {
        return;
      }
      if (request.is_error || request.response_code !== 200) {
        printToAll('Skin unavailable. Using the classic board.');
        current().skin = undefined;
      }
      actions.protect(supplies);
    });
  }

  function build() {
    const { board, picks } = current();
    if (!board) {
      fail('No board. Open Options to change rulesets.');
      return;
    }
    const requests = buildRequests(board, picks);
    if (!requests) {
      return;
    }
    const attempt = {};
    current().busy = attempt;
    swapping.loading(true);
    actions.batch(requests, 'Loading factions and board', (data) => {
      const kits = factionKits(data);
      const map = data[requests[0].path] as BuildBoard;
      if (map.id !== board.id) {
        fail('Board changed. Reload the catalogue.');
        return;
      }
      actions.checkSkins(map);
      function supplies() {
        loadSupplies(modules, current, actions, kits, (shared, spice, issues) => {
          swapping.preparing('Preparing the table');
          setupProgress.stage('Preparing the table');
          spawn(prepareTable(modules, current(), session.seats, map, kits, { shared, spice, issues }), attempt);
        });
      }
      checkSkin(attempt, supplies);
    });
  }
  return { build };
}
