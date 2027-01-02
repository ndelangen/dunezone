import { stormDistance, TABLE_SECTOR_COUNT } from '../../../src/shared/play/turnOrder';
import { modal, modalFrame, modalHeader, modalRule } from './modal';
import * as prompt from './prompt';
import { digits } from './spiceTags';

export const stormRandomHint =
  'To skip the choices, rotate the gold phase icon (E) or right-click it and choose Place storm at random.';

type Play = { count: number; storm: number; ring?: number[]; opening: { index: number; spinning?: boolean } };
type Done = (this: void) => void;
type Services = {
  seats: (this: void) => readonly PlayerSeatColor[];
  initial: (this: void, seat: number, count: number) => number;
  occupant: (this: void, color: PlayerSeatColor) => string | number | boolean;
  random: (this: void, low: number, high: number) => number;
  table: {
    participating: (this: void, color?: PlayerColor) => boolean;
    notify: (this: void, message: string, color: PlayerSeatColor) => void;
  };
  storm: {
    hold: (this: void, play: Play, locked: boolean) => void;
    spin: (this: void, play: Play, distance: number, done: Done) => boolean;
  };
};
type Candidate = { color: PlayerSeatColor; player: string | number | true; ahead: number; distance: number };
type Choice = Candidate & { draft: number; value?: number };
type Round = {
  play: Play;
  index: number;
  medal: GObject;
  done: Done;
  description?: string;
  choices?: [Choice, Choice];
  /* A random placement commits its total. Roster changes while the marker is held must not redraw it. */
  total?: number;
};

function same(entry: Choice, candidate: Candidate) {
  return entry.color === candidate.color && entry.player === candidate.player;
}

function samePair({ choices }: Round, [first, second]: Candidate[]) {
  return (
    choices &&
    first &&
    second &&
    ((same(choices[0], first) && same(choices[1], second)) || (same(choices[1], first) && same(choices[0], second)))
  );
}

/* Deleting the medallion leaves the two private prompts in play. */
function describe(round: Round, text: string) {
  round.description = text;
  if (!round.medal.isDestroyed()) {
    round.medal.setDescription(text);
  }
}

function clearPads(round: Round) {
  if (round.choices?.some((choice) => prompt.owns('stormPad_' + choice.color))) {
    prompt.clear();
  }
}

function panel(entry: Choice, id: string, version: number) {
  const prefix = `storm_${version}_${entry.color}_`;
  const content = `${modalHeader(344, 118, 'Opening storm', 'Choose a number from 0 to 20 in private.')}
    <Button id="${prefix}minus" onClick="chooseStormNumber" position="-105 -6 0" width="44" height="42"
        ${modal.neutral.xml} fontSize="26">−</Button>
    <Text id="stormValue_${entry.color}" visibility="${entry.color}" position="0 -6 0" width="100" height="60"
        fontSize="40" color="${modal.gold}" raycastTarget="false">${entry.draft}</Text>
    <Button id="${prefix}plus" onClick="chooseStormNumber" position="105 -6 0" width="44" height="42"
        ${modal.neutral.xml} fontSize="26">+</Button>
    ${modalRule(344, -52)}
    <Button id="${prefix}random" onClick="chooseStormNumber" position="-67 -86 0" width="210" height="36"
        ${modal.neutral.xml} fontSize="17">Choose random number</Button>
    <Button id="${prefix}confirm" onClick="chooseStormNumber" position="113 -86 0" width="118" height="36"
        ${modal.accent.xml} fontSize="17">Confirm</Button>`;
  /* Keep the phase icon available for random placement outside the dialog. */
  return `<Panel id="${id}" visibility="${entry.color}" width="100%" height="100%" color="${modal.backdrop}" raycastTarget="false">
    ${modalFrame(400, 236, content)}</Panel>`;
}

export function createFirstStorm({ seats, initial, occupant, random, table, storm }: Services) {
  let active: Round | undefined;
  let version = 0;

  /* Here the crest under the marker is nearest. A tie goes to the next crest in the direction of travel. */
  function nearest(play: Play) {
    const candidates: Candidate[] = [];
    let seat = 0;
    for (const color of seats()) {
      seat++;
      const player = occupant(color);
      if (player) {
        const sector = play.ring?.[seat - 1] ?? initial(seat, play.count);
        const ahead = stormDistance(play.storm, sector) % TABLE_SECTOR_COUNT;
        candidates.push({ color, player, ahead, distance: Math.min(ahead, TABLE_SECTOR_COUNT - ahead) });
      }
    }
    return candidates.sort((a, b) => (a.distance === b.distance ? a.ahead - b.ahead : a.distance - b.distance));
  }

  function current(round: Round) {
    return active === round && round.play.opening.index === round.index;
  }

  function complete(round: Round) {
    if (!current(round)) {
      return;
    }
    active = undefined;
    /* Players can open Options while the storm spins, so leave the current prompt alone. */
    round.play.opening.spinning = undefined;
    if (!round.medal.isDestroyed()) {
      round.medal.setLock(false);
    }
    round.done();
    storm.hold(round.play, false);
  }

  /* Keep each confirmation independent so one panel can fade during a click on the other. */
  function show(round: Round, animate = true) {
    if (!prompt.setupAvailable()) {
      return;
    }
    const ids: string[] = [];
    const xml: string[] = [];
    for (const entry of round.choices ?? []) {
      if (entry.value === undefined) {
        const id = 'stormPad_' + entry.color;
        ids.push(id);
        xml.push(panel(entry, id, version));
      }
    }
    if (ids.length === 0) {
      clearPads(round);
    } else {
      prompt.mount(xml.join(''), animate && ids);
    }
  }

  function refresh(round: Round, mode: 'enter' | 'restore' | 'check' = 'check') {
    if (!current(round) || round.play.opening.spinning || round.total !== undefined) {
      return;
    }
    const candidates = nearest(round.play);
    if (samePair(round, candidates)) {
      const missing = round.choices?.some(
        (entry) => entry.value === undefined && !prompt.owns('stormPad_' + entry.color)
      );
      if (mode !== 'check' || missing) {
        show(round, mode === 'enter');
      }
      return;
    }
    const [first, second] = candidates;
    if (!second && !round.choices && round.description) {
      return;
    }
    /* A new pair retires both answers, pending spin retries and every outstanding button. */
    version++;
    const { play, medal, index, done } = round;
    const next: Round = { play, medal, index, done };
    active = next;
    if (!second) {
      clearPads(round);
      describe(
        next,
        'Two seated players choose the storm in private. With fewer seats taken, place it at random. ' + stormRandomHint
      );
      return;
    }
    next.choices = [
      { ...first, draft: 10 },
      { ...second, draft: 10 },
    ];
    describe(
      next,
      `${first.color} and ${second.color} each choose 0 to 20 in private. The storm moves by their total. Right-click to reopen the prompt. ${stormRandomHint}`
    );
    show(next, mode === 'enter');
  }

  function spin(round: Round) {
    if (!round.choices || !samePair(round, nearest(round.play))) {
      refresh(round);
      return;
    }
    const [first, second] = round.choices;
    if (first.value === undefined || second.value === undefined) {
      return;
    }
    move(round, first.value + second.value, 'Both choices are in. Watch the storm.', () => spin(round));
  }

  function move(round: Round, total: number, text: string, retry: Done) {
    if (!storm.spin(round.play, total, () => complete(round))) {
      describe(round, 'Waiting for the storm marker. Release it to start the spin.');
      Wait.frames(() => {
        if (current(round) && !round.play.opening.spinning) {
          retry();
        }
      }, 15);
      return;
    }
    /* Storm commits the destination before animating. Only that destination belongs in a save. */
    round.play.opening.spinning = true;
    describe(round, text);
    round.choices = undefined;
  }

  /* Skipping the dials draws every missing number. A confirmed number stays, and two draws keep the odds of two dials.
   * Returns how many numbers were drawn. */
  function place(play: Play) {
    let round = active;
    if (round?.play !== play || !current(round) || play.opening.spinning || round.total !== undefined) {
      return 0;
    }
    if (round.choices && !samePair(round, nearest(play))) {
      refresh(round);
      round = active ?? round;
    }
    let drawn = 0;
    let total = 0;
    for (const entry of round.choices ?? [{ value: undefined }, { value: undefined }]) {
      drawn += entry.value === undefined ? 1 : 0;
      total += entry.value ?? random(0, 20);
    }
    const committed = round;
    committed.total = total;
    clearPads(committed);
    committed.choices = undefined;
    const retry = () => move(committed, total, 'The storm moves a random distance. Watch the storm.', retry);
    retry();
    return drawn;
  }

  function pendingChoice(choices: Choice[], player: Pick<Player, 'color'>, id: string) {
    const parts = id.split('_');
    if (parts.length !== 4 || parts[0] !== 'storm' || digits(parts[1]) !== version || parts[2] !== player.color) {
      return undefined;
    }
    const entry = choices.find((candidate) => candidate.color === player.color);
    if (!entry || entry.value !== undefined || occupant(entry.color) !== entry.player) {
      return undefined;
    }
    return { entry, action: parts[3] };
  }

  /* Confirm and random commit a number, including zero. Plus and minus only edit the draft. */
  function applyChoice(entry: Choice, action: string) {
    if (action === 'plus' || action === 'minus') {
      const delta = action === 'plus' ? 1 : -1;
      entry.draft = Math.max(0, Math.min(20, entry.draft + delta));
      UI.setValue('stormValue_' + entry.color, String(entry.draft));
      return false;
    }
    if (action === 'random') {
      entry.value = random(0, 20);
    } else if (action === 'confirm') {
      entry.value = entry.draft;
    } else {
      return false;
    }
    return true;
  }

  function choose(player?: Pick<Player, 'color'>, id = '') {
    const round = active;
    if (!round?.choices || !player || !current(round) || round.play.opening.spinning) {
      return;
    }
    const choice = pendingChoice(round.choices, player, id);
    if (!choice || !applyChoice(choice.entry, choice.action)) {
      return;
    }
    const { entry } = choice;
    const both = round.choices.every((candidate) => candidate.value !== undefined);
    if (!prompt.dismiss('stormPad_' + entry.color, both)) {
      show(round);
    }
    if (both) {
      spin(round);
    } else {
      table.notify('Your choice is in. Waiting for the other player.', entry.color);
    }
  }

  function start(play: Play, medal: GObject, done: Done, resuming?: boolean) {
    if (active?.play === play && current(active) && active.medal.isDestroyed()) {
      active.medal = medal;
      active.done = done;
      if (active.description) {
        medal.setDescription(active.description);
      }
      return;
    }
    const round = { play, medal, index: play.opening.index, done };
    active = round;
    storm.hold(play, true);
    if (play.opening.spinning) {
      complete(round);
    } else {
      refresh(round, resuming ? 'restore' : 'enter');
    }
  }

  function again(play: Play, color: PlayerColor) {
    if (active?.play === play) {
      refresh(active, table.participating(color) ? 'restore' : 'check');
    }
  }

  function retire(play: Play, color: PlayerColor, moved: boolean) {
    if (active?.play !== play || !active.choices || play.opening.spinning) {
      return;
    }
    if (active.choices.some((entry) => entry.color === color)) {
      clearPads(active);
      active.choices = undefined;
      active.description = undefined;
    } else if (moved) {
      version++;
      refresh(active, 'restore');
    }
  }

  function reconcile(play: Play, hotseat = false) {
    if (active?.play === play) {
      refresh(active, hotseat ? 'enter' : 'check');
    }
  }

  /* The physical crests can still be landing after a swap. */
  function changed(play: Play) {
    if (active?.play === play) {
      Wait.frames(() => reconcile(play), 2);
    }
  }

  return { start, choose, again, changed, place, reconcile, retire };
}
