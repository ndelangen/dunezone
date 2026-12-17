import { ScrollArea, TextInput, UnstyledButton } from '@mantine/core';
import { ClientOnly, createFileRoute } from '@tanstack/react-router';
import { FormError } from '@ui/block/FormError';
import { Notice } from '@ui/block/Notice';
import { PageTitle } from '@ui/block/PageTitle';
import { Pending } from '@ui/content/Pending';
import { IconAction } from '@ui/control/IconAction';
import { LabeledAction } from '@ui/control/LabeledAction';
import { PageLayout } from '@ui/layout/PageLayout';
import { TouchSurface, useTouchActionSize } from '@ui/surface/TouchSheet';
import { ChevronRight, Eye, Lock, LockOpen, MapPin, Minus, Plus, RotateCcw, Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentType, ReactNode } from 'react';

import { useTrackerToolSetup } from '@app/db/rulesets';
import { LiveFactionSearch } from '@app/pickers/LiveFactionSearch';
import { toolPageHead } from '@app/routes/_app/tools/toolHead';
import { GF9_BOOKS } from '@app/routes/gf9Books';
import { FactionTokenFace } from '@app/widgets/faction-token/FactionTokenFace';
import type { FactionToken as SearchedFaction } from '@app/widgets/faction-token/FactionTokenFace';
import { ToolGuide } from '@app/widgets/tool-guide/ToolGuide';
import { TrackerPopover } from '@app/widgets/treachery-tracker/TrackerSurface';
import { Token } from '@game/assets/faction/token/Token';

import styles from './route.module.css';
import { readServerTime } from './serverTime';
import {
  cityOf,
  knownCities,
  lockTimeText,
  phoneTimeZone,
  shownZone,
  TURNS,
  usePredictionLocket,
} from './usePredictionLocket';
import type { City, LocketFaction, LocketState, LockedPrediction } from './usePredictionLocket';

/*
 * The prediction locket at /tools/prediction-locket: a standalone page with no app chrome, public and the same HTML for every visitor.
 * Pick a faction and a turn, and lock it. The phone keeps the prediction; Dune Zone only gives the time it was locked, so the table
 * can trust that time at the reveal (Norbert, 2026-11-09).
 */
export const Route = createFileRoute('/_tool/tools/prediction-locket')({
  ssr: true,
  head: ({ match }) => toolPageHead('prediction-locket', { description: PREDICTION_LOCKET_LEDE, match }),
  component: PredictionLocketPage,
});

const GUIDE = {
  title: 'How to lock a Bene Gesserit prediction',
  instructions:
    'Choose the faction you think will win and the turn you expect it to happen. Set your city and tap Lock prediction. Your phone keeps the pick private and Dune Zone supplies the time.',
  example:
    'Predict an Atreides win on turn 6. Hold the peek button to check your choice in private. When the game ends, tap Reveal to show the table your pick and the time you locked it.',
  links: [
    { label: 'Practice setup and predictions', link: { to: '/tutorial/$chapter', params: { chapter: 'setup' } } },
    {
      label: 'Bene Gesserit abilities',
      link: { to: '/factions/$factionId', params: { factionId: 'bene-gesserit-1-gf9' } },
    },
    { label: 'GF9 core rules', link: GF9_BOOKS.core },
    { label: 'All table tools', link: { to: '/tools' } },
  ],
} as const;

/* The Ruleset whose first six factions, in its own order, are offered before any search. */
const BASE_RULESET = 'gf9';
const BASE_FACTIONS = 6;

const PREDICTION_LOCKET_LEDE =
  'Keep your Bene Gesserit prediction on your phone. Pick the winner and turn, then show your table when you locked it using the Dune Zone clock.';

function PredictionLocketPage() {
  return (
    <PageLayout height="fullscreen">
      <PageLayout.Header>
        <PageTitle title="Prediction locket" lede={PREDICTION_LOCKET_LEDE} />
      </PageLayout.Header>
      <PageLayout.Content width="viewport">
        <ClientOnly fallback={<ToolGuide guide={GUIDE} fullscreen />}>
          <PredictionLocketTool starting={StartingFactions} search={FactionSearchLive} lockTime={readServerTime} />
        </ClientOnly>
      </PageLayout.Content>
    </PageLayout>
  );
}

/* The base six: the first factions of the base Ruleset, in its own order; undefined while they load. */
function useStartingFactions(): readonly LocketFaction[] | undefined {
  const setup = useTrackerToolSetup({ preferredSlug: BASE_RULESET, baseSlug: BASE_RULESET, seats: BASE_FACTIONS });
  return setup?.seats.map((faction) => ({
    id: faction._id,
    name: faction.name,
    emblem: faction.emblem,
    background: faction.background,
  }));
}

function StartingFactions({
  children,
}: Readonly<{ children: (factions: readonly LocketFaction[] | undefined) => ReactNode }>) {
  return children(useStartingFactions());
}

/* Every faction on Dune Zone, searched by name; the one picked is ticked. */
const FactionSearchLive: FactionSearch = ({ picked, onPick }) => (
  <LiveFactionSearch seated={picked ? [picked] : []} onPick={onPick} />
);

type StartingFactionsReader = ComponentType<
  Readonly<{ children: (factions: readonly LocketFaction[] | undefined) => ReactNode }>
>;
type FactionSearch = ComponentType<Readonly<{ picked: string | null; onPick: (faction: SearchedFaction) => void }>>;

type ToolProps = Readonly<{
  starting: StartingFactionsReader;
  search: FactionSearch;
  /** Asks the server for the time now; the lock waits for it, and never uses the phone's own clock. */
  lockTime: () => Promise<number>;
}>;

/*
 * How long Lock waits for Dune Zone's time. A phone without signal would otherwise wait for good, as the client keeps the request
 * and sends it on reconnecting, and a time stamped minutes later is not the moment the player tapped Lock.
 */
const LOCK_TIMEOUT_MS = 10_000;

function withinTime<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timed out')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    );
  });
}

function PredictionLocketTool({ starting, search, lockTime }: ToolProps) {
  const locket = usePredictionLocket();
  const locked = locket.state.locked;
  return (
    <TouchSurface>
      <div className={styles.tool}>
        <header className={styles.header}>
          <span className={styles.title}>Prediction locket</span>
          {locked ? <ThrowAway revealed={locked.revealed} onClear={locket.clear} /> : null}
        </header>
        {locked ? (
          <LockedView locked={locked} kept={locket.kept} onReveal={locket.reveal} onNew={locket.clear} />
        ) : (
          <PickingView locket={locket} starting={starting} search={search} lockTime={lockTime} />
        )}
      </div>
    </TouchSurface>
  );
}

function ThrowAway({ revealed, onClear }: Readonly<{ revealed: boolean; onClear: () => void }>) {
  return (
    <IconAction
      label={revealed ? 'New prediction' : 'Throw this prediction away'}
      emphasis="quiet"
      icon={<RotateCcw size={20} />}
      onClick={() => {
        if (revealed || globalThis.confirm('Throw this locked prediction away?')) {
          onClear();
        }
      }}
    />
  );
}

/* Asks Dune Zone for the time and locks the prediction handed in, as it stood when Lock was tapped. */
function useLocking(lockTime: () => Promise<number>, lock: (prediction: Omit<LockedPrediction, 'revealed'>) => void) {
  const [locking, setLocking] = useState(false);
  const [failed, setFailed] = useState(false);
  /* Once the picking view is gone, say because another tab locked first, a late answer is dropped. */
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  /* Promise handlers rather than try/finally, which the React compiler cannot lower. */
  const start = (prediction: Omit<LockedPrediction, 'revealed' | 'lockedAt'>) => {
    setLocking(true);
    setFailed(false);
    return withinTime(lockTime(), LOCK_TIMEOUT_MS).then(
      (lockedAt) => {
        if (mounted.current) {
          lock({ ...prediction, lockedAt });
        }
        setLocking(false);
      },
      () => {
        setFailed(true);
        setLocking(false);
      }
    );
  };
  return { locking, failed, start };
}

function lockBlocker(state: LocketState): string | undefined {
  if (!state.faction) {
    return 'Pick a faction first.';
  }
  return state.turn ? undefined : 'Pick a turn first.';
}

/* The picks, held still while the time is on its way, and Lock under the thumb. */
function PickingView({
  locket,
  starting,
  search,
  lockTime,
}: Readonly<{ locket: ReturnType<typeof usePredictionLocket> } & ToolProps>) {
  const { state, pickFaction, pickTurn, pickTimeZone, lock } = locket;
  const timeZone = state.timeZone ?? phoneTimeZone();
  const { locking, failed, start } = useLocking(lockTime, lock);
  const size = useTouchActionSize();
  const onLock = () => {
    /* Busy, the action ignores a second press, so only the picks need checking. */
    if (state.faction && state.turn) {
      void start({ faction: state.faction, turn: state.turn, timeZone });
    }
  };
  return (
    <>
      <main className={styles.body} inert={locking}>
        <PickFaction starting={starting} search={search} picked={state.faction} onPick={pickFaction} />
        <PickTurn turn={state.turn} onPick={pickTurn} />
        <PickCity timeZone={timeZone} onPick={pickTimeZone} />
        <ToolGuide guide={GUIDE} />
      </main>
      <footer className={styles.dock}>
        {failed ? (
          <FormError title="Not locked">
            Dune Zone could not be reached for the time, so nothing was locked. Try again.
          </FormError>
        ) : null}
        <LabeledAction
          icon={<Lock size={18} />}
          emphasis="strong"
          size={size}
          busy={locking}
          disabledReason={lockBlocker(state)}
          onClick={onLock}
        >
          Lock prediction
        </LabeledAction>
      </footer>
    </>
  );
}

function FactionFace({ faction }: Readonly<{ faction: LocketFaction }>) {
  return faction.emblem ? (
    <span className={styles.token}>
      <Token background={faction.background as never} emblem={faction.emblem as never} />
    </span>
  ) : (
    <FactionTokenFace token={{ id: faction.id, name: faction.name, src: faction.src }} size={56} aria-hidden />
  );
}

/* The base six, the faction found by search if it is not one of them, and a search for any other. */
function PickFaction({
  starting: Starting,
  search: Search_,
  picked,
  onPick,
}: Readonly<{
  starting: StartingFactionsReader;
  search: FactionSearch;
  picked: LocketFaction | null;
  onPick: (faction: LocketFaction) => void;
}>) {
  const [searching, setSearching] = useState(false);
  return (
    <section className={styles.section} aria-labelledby="locket-faction">
      <h2 id="locket-faction" className={styles.label}>
        Who wins
      </h2>
      <Starting>
        {(factions) => {
          const choices = [
            ...(factions ?? []),
            ...(picked && !factions?.some((faction) => faction.id === picked.id) ? [picked] : []),
          ];
          return (
            <>
              {factions ? null : <Pending>Loading the factions…</Pending>}
              <div className={styles.factions}>
                {choices.map((faction) => (
                  <button
                    key={faction.id}
                    type="button"
                    className={styles.choice}
                    aria-pressed={faction.id === picked?.id}
                    onClick={() => onPick(faction)}
                  >
                    <FactionFace faction={faction} />
                    <span className={styles.choiceName}>{faction.name}</span>
                  </button>
                ))}
                <TrackerPopover opened={searching} onChange={setSearching}>
                  <TrackerPopover.Target>
                    <button type="button" className={styles.choice} onClick={() => setSearching(true)}>
                      <span className={styles.searchMark}>
                        <Search size={24} />
                      </span>
                      <span className={styles.choiceName}>Another faction</span>
                    </button>
                  </TrackerPopover.Target>
                  <TrackerPopover.Dropdown>
                    {searching ? (
                      <Search_
                        picked={picked?.id ?? null}
                        onPick={(faction) => {
                          onPick({ id: faction.id, name: faction.name, src: faction.src ?? null });
                          setSearching(false);
                        }}
                      />
                    ) : null}
                  </TrackerPopover.Dropdown>
                </TrackerPopover>
              </div>
            </>
          );
        }}
      </Starting>
    </section>
  );
}

function PickTurn({ turn, onPick }: Readonly<{ turn: number | null; onPick: (turn: number) => void }>) {
  return (
    <section className={styles.section} aria-labelledby="locket-turn">
      <h2 id="locket-turn" className={styles.label}>
        On turn
      </h2>
      <div className={styles.turns}>
        {Array.from({ length: TURNS }, (_, index) => index + 1).map((candidate) => (
          <button
            key={candidate}
            type="button"
            className={styles.turn}
            aria-pressed={candidate === turn}
            aria-label={`Turn ${candidate}`}
            onClick={() => onPick(candidate)}
          >
            {candidate}
          </button>
        ))}
      </div>
      <div className={styles.stepper}>
        <IconAction
          label="Earlier turn"
          size="xl"
          icon={<Minus size={22} />}
          disabledReason={!turn || turn <= 1 ? 'Turn 1 is the first.' : undefined}
          onClick={() => turn && onPick(turn - 1)}
        />
        <span className={styles.stepperTurn} aria-live="polite">
          {turn ? `Turn ${turn}` : 'No turn yet'}
        </span>
        <IconAction label="Later turn" size="xl" icon={<Plus size={22} />} onClick={() => onPick((turn ?? 0) + 1)} />
      </div>
    </section>
  );
}

/* The prediction locked: hidden, with when it was locked, until the reveal; a hold peeks at it for its owner alone. */
function LockedView({
  locked,
  kept,
  onReveal,
  onNew,
}: Readonly<{ locked: LockedPrediction; kept: boolean; onReveal: () => void; onNew: () => void }>) {
  const [peeking, setPeeking] = useState(false);
  /* One zone for the time and its caption, so a fallback to UTC is called UTC. */
  const zone = shownZone(locked.timeZone);
  const size = useTouchActionSize();
  const shown = locked.revealed || peeking;
  return (
    <>
      <main className={styles.lockedBody}>
        <div className={styles.locket} data-open={shown ? 'true' : 'false'} aria-live="polite">
          {shown ? (
            <>
              <span className={styles.bigToken}>
                <FactionFace faction={locked.faction} />
              </span>
              <span className={styles.prediction}>{locked.faction.name}</span>
              <span className={styles.predictionTurn}>Turn {locked.turn}</span>
            </>
          ) : (
            <>
              <span className={styles.lockMark}>
                <Lock size={64} strokeWidth={1.5} />
              </span>
              <span className={styles.prediction}>Prediction locked</span>
            </>
          )}
        </div>
        <div className={styles.stamp}>
          <span className={styles.stampLabel}>Locked</span>
          <span className={styles.stampTime}>{lockTimeText(locked.lockedAt, zone)}</span>
          <span className={styles.stampCity}>{cityOf(zone).name} time, by Dune Zone’s clock</span>
        </div>
        {kept ? null : (
          <Notice tone="caution" title="Keep this page open">
            This browser does not let the prediction be saved, so closing or reloading the page loses it.
          </Notice>
        )}
      </main>
      <footer className={styles.dock}>
        {locked.revealed ? (
          <LabeledAction icon={<RotateCcw size={18} />} size={size} onClick={onNew}>
            New prediction
          </LabeledAction>
        ) : (
          <div className={styles.dockRow}>
            <button
              type="button"
              className={styles.peek}
              aria-pressed={peeking}
              onPointerDown={() => setPeeking(true)}
              onPointerUp={() => setPeeking(false)}
              onPointerLeave={() => setPeeking(false)}
              onPointerCancel={() => setPeeking(false)}
              onContextMenu={(event) => event.preventDefault()}
              onKeyDown={(event) => (event.key === ' ' || event.key === 'Enter' ? setPeeking(true) : undefined)}
              onKeyUp={() => setPeeking(false)}
              onBlur={() => setPeeking(false)}
            >
              <Eye size={18} />
              Hold to peek
            </button>
            <LabeledAction icon={<LockOpen size={18} />} emphasis="strong" size={size} onClick={onReveal}>
              Reveal
            </LabeledAction>
          </div>
        )}
      </footer>
    </>
  );
}

/*
 * The player's city, whose time the lock is shown in (Norbert, 2026-11-09): the table reads "20:14, Amsterdam time" and knows
 * whether that was before the game began. The phone's own zone is offered until a city is named.
 */
function PickCity({ timeZone, onPick }: Readonly<{ timeZone: string; onPick: (timeZone: string) => void }>) {
  const [open, setOpen] = useState(false);
  const city = cityOf(timeZone);
  return (
    <section className={styles.section} aria-labelledby="locket-city">
      <h2 id="locket-city" className={styles.label}>
        Your city
      </h2>
      <TrackerPopover opened={open} onChange={setOpen}>
        <TrackerPopover.Target>
          <button
            type="button"
            className={styles.city}
            onClick={() => setOpen(true)}
            aria-label={`Your city: ${city.name}`}
            aria-describedby="locket-city-why"
          >
            <MapPin size={20} />
            <span className={styles.cityWords}>
              <span className={styles.cityName}>{city.name}</span>
              <span className={styles.cityRegion}>{city.region}</span>
            </span>
            <ChevronRight size={20} />
          </button>
        </TrackerPopover.Target>
        <TrackerPopover.Dropdown>
          {open ? (
            <CitySearch
              timeZone={timeZone}
              onPick={(picked) => {
                onPick(picked);
                setOpen(false);
              }}
            />
          ) : null}
        </TrackerPopover.Dropdown>
      </TrackerPopover>
      <p id="locket-city-why" className={styles.why}>
        {CITY_WHY}
      </p>
    </section>
  );
}

const CITY_RESULTS = 40;

/* Why the city matters, and that it goes nowhere (Norbert, 2026-11-09). */
const CITY_WHY =
  'Pick any city in your own time zone. The lock time is shown in that city’s time, so it has to be right for the table to trust it. Your city never leaves this phone, and nothing is logged.';

function CitySearch({ timeZone, onPick }: Readonly<{ timeZone: string; onPick: (timeZone: string) => void }>) {
  const [query, setQuery] = useState('');
  const cities = useMemo(() => knownCities(), []);
  const needle = query.trim().toLowerCase();
  const found: readonly City[] = needle
    ? cities.filter((city) => city.name.toLowerCase().includes(needle) || city.region.toLowerCase().includes(needle))
    : cities;
  return (
    <div className={styles.citySearch}>
      <TextInput
        type="search"
        aria-label="Search cities"
        placeholder="Search cities"
        size="lg"
        leftSection={<Search size={16} />}
        value={query}
        autoComplete="off"
        data-1p-ignore
        data-lpignore="true"
        onChange={(event) => setQuery(event.currentTarget.value)}
      />
      <ScrollArea.Autosize mah="55dvh" type="auto" overscrollBehavior="contain">
        <ul className={styles.cityList} aria-label="Cities">
          {found.slice(0, CITY_RESULTS).map((city) => (
            <li key={city.timeZone}>
              <UnstyledButton
                className={styles.cityRow}
                aria-pressed={city.timeZone === timeZone}
                onClick={() => onPick(city.timeZone)}
              >
                <span className={styles.cityName}>{city.name}</span>
                <span className={styles.cityRegion}>{city.region}</span>
              </UnstyledButton>
            </li>
          ))}
        </ul>
        {found.length === 0 ? <p className={styles.cityNone}>No city by that name. Try a bigger city nearby.</p> : null}
      </ScrollArea.Autosize>
    </div>
  );
}
