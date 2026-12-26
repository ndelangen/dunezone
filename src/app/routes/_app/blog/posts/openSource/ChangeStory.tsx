import { VisuallyHidden } from '@mantine/core';
import { CanvasScale } from '@ui/layout/CanvasScale';
import { Surface } from '@ui/surface';
import { useEffect, useRef, useState } from 'react';
import type { ComponentType, ReactNode, RefObject } from 'react';

import { useMotionAllowed } from '@app/styles/motion';

import { useActiveStep } from '../playTable/useActiveStep';
import { useScriptsRun } from '../playTable/useScriptsRun';
import { GATES, gateAt, gateLabel, lastBeat, place, SCENES } from './change';
import type { Gate } from './change';
import { CodeRead, Merged, Opened, Shipped } from './ChangeScenes';
import type { SceneProps } from './ChangeScenes';
import styles from './ChangeStory.module.css';
import { COMPONENT_STATES_SUMMARY, ComponentStates } from './ComponentStates';
import { Mark } from './Mark';
import { REAL_GAMES_SUMMARY, RealGames } from './RealGames';
import { THREE_WIDTHS_SUMMARY, ThreeWidths } from './ThreeWidths';
import { VISUAL_REVIEW_SUMMARY, VisualReview } from './VisualReview';

/*
 * How a change gets made, told by following one real change while the reader scrolls: pull request #3168, the fix of December 23, 2026.
 * A console stays pinned and the text passes it in steps. The console has two parts: the list of checks the change has to pass, each waiting, running or passed, and a stage where the check the current step is about does its work.
 * A step plays in beats once the reader reaches it: a check starts, does its work on the stage, and passes, and its line in the list fills. Scrolling on moves to the next check; scrolling back plays a step again.
 * Everything shown is read from the step and the beat alone (see `change.ts`), and every time is GitHub's.
 *
 * A reader who asked for stillness gets each step's last beat at once, with nothing moving.
 * The prerendered page and a browser without scripts get the same layout with the story at its end: every check passed and the change live, beside all of the text.
 * The console repeats what the steps say, so it is kept from assistive technology, and each step describes its own picture.
 */

export type ChangeStep = Readonly<{ title: string; body: ReactNode }>;

/** What each step's scene shows, for a reader who cannot see it. */
const PICTURES = [
  'Pull request #3168, Fix two Play crashes: older Safari, and canvases over the GPU limit. It opened at 02:05:53 UTC on December 23, 2026, with 3 commits that change 9 files, 144 lines added and 15 removed. Every check is waiting.',
  'Three jobs on one time axis. lint ran from 02:13:20 to 02:15:15, the build and five more jobs ended by 02:20:06, and test ran from 02:13:22 to 02:25:04. All three passed.',
  COMPONENT_STATES_SUMMARY,
  `${THREE_WIDTHS_SUMMARY} The storybook job passed at 02:24:54.`,
  `${REAL_GAMES_SUMMARY} The hosted_play job passed at 02:23:04. The hosted_play_webgpu job was cancelled at 02:30:07, so ci_ok failed at 02:30:19. Run again, hosted_play_webgpu passed at 02:36:06 and ci_ok at 02:36:14.`,
  `${VISUAL_REVIEW_SUMMARY} For pull request #3168 the pictures were ready at 02:39:13.`,
  'Every job of the run has a tick, and so does ci_ok, the check a merge waits on. The fix branch joins main: merged at 09:47:32, after the pull request had been open for 7 hours and 41 minutes.',
  'December 23 as a line from midnight to midnight. The daily release may leave between 01:00 and 12:00 UTC, and that day it had left at 02:52, before the merge at 09:47. Deploy production was started by hand at 09:47:50: release_gate passed at 09:48:14 and deploy ran from 09:48:22. The fix was live on dune.zone at 09:51:10.',
];

/** The canvas a scene is drawn on, in pixels, before it is scaled to the stage: one for a wide stage and one for a phone's. */
const WIDE = { width: 640, height: 418 };
const NARROW = { width: 360, height: 320 };

/** Each step's scene, and how much larger than the others its canvas is: a scene made of the site's own panels needs their room. */
const VIEWS: readonly Readonly<{ View: ComponentType<SceneProps>; zoom: number; narrowZoom: number }>[] = [
  { View: Opened, zoom: 1, narrowZoom: 1 },
  { View: CodeRead, zoom: 1, narrowZoom: 1 },
  { View: ComponentStates, zoom: 1, narrowZoom: 1 },
  { View: ThreeWidths, zoom: 1, narrowZoom: 1 },
  { View: RealGames, zoom: 1.45, narrowZoom: 1 },
  { View: VisualReview, zoom: 1.2, narrowZoom: 1 },
  { View: Merged, zoom: 1, narrowZoom: 1 },
  { View: Shipped, zoom: 1, narrowZoom: 1 },
];

const FINAL = SCENES.length - 1;

export function ChangeStory({ steps }: Readonly<{ steps: readonly ChangeStep[] }>) {
  const rootRef = useRef<HTMLDivElement>(null);
  const scripts = useScriptsRun();
  const motion = useMotionAllowed();
  const reader = useActiveStep(rootRef);
  const compact = useCompact(rootRef);
  const active = scripts ? Math.min(reader.active, FINAL) : FINAL;
  const played = useBeat(active, reader.inView);
  const beat = scripts && motion ? played : lastBeat(active);

  return (
    <div
      className={styles.story}
      ref={rootRef}
      data-armed={scripts || undefined}
      data-still={motion ? undefined : true}
    >
      <div className={styles.layout}>
        <div className={styles.console} aria-hidden inert>
          <Gates at={place(active, beat)} />
          <Stage active={active} beat={beat} compact={compact} scripts={scripts} />
        </div>
        <Steps steps={steps} active={active} />
      </div>
    </div>
  );
}

/**
 * Which beat of the current step is up: 0 when the reader arrives at a step, then one more after each beat's wait, up to the step's last.
 * The beats only run while the story is on screen, so a step never plays unwatched.
 */
function useBeat(step: number, playing: boolean) {
  const [state, setState] = useState({ step, beat: 0 });
  if (state.step !== step) {
    setState({ step, beat: 0 });
  }
  const beat = state.step === step ? state.beat : 0;
  const next = SCENES[step]?.beats[beat + 1];

  useEffect(() => {
    if (!playing || !next) {
      return;
    }
    const timer = window.setTimeout(() => {
      setState((now) => (now.step === step && now.beat === beat ? { step, beat: beat + 1 } : now));
    }, next.wait);
    return () => window.clearTimeout(timer);
  }, [playing, next, step, beat]);

  return beat;
}

/** The story's own width below which the stage is a phone's: the same 48rem its stylesheet turns at. */
const NARROW_BELOW = 48;

/** Whether the story has a phone's room, so the scenes draw on the narrow canvas. */
function useCompact(rootRef: RefObject<HTMLElement | null>) {
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof ResizeObserver === 'undefined') {
      return;
    }
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) {
        setCompact(entry.contentRect.width < NARROW_BELOW * rem);
      }
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, [rootRef]);
  return compact;
}

/** The checks the change has to pass, each with its mark, and how many have passed. */
function Gates({ at }: Readonly<{ at: number }>) {
  const passed = GATES.filter((gate) => gateAt(gate, at).state === 'passed').length;
  return (
    <div className={styles.gates}>
      <div className={styles.gatesHead}>
        <span>checks</span>
        <span className={styles.tally}>
          {passed} of {GATES.length} passed
        </span>
      </div>
      <ol className={styles.gateList}>
        {GATES.map((gate) => (
          <GateRow key={gate.name} gate={gate} at={at} />
        ))}
      </ol>
      <span className={styles.gatesFoot}>December 23, 2026 · UTC</span>
    </div>
  );
}

function GateRow({ gate, at }: Readonly<{ gate: Gate; at: number }>) {
  const { state, says } = gateAt(gate, at);
  return (
    <li className={styles.gate} data-state={state}>
      <Mark state={state} />
      <span className={styles.gateName}>{gateLabel(gate)}</span>
      <span key={says} className={styles.gateSays}>
        {says}
      </span>
    </li>
  );
}

/** The beat a scene draws: the current one on the current step, the last one of a step already passed, and -1 for a step still ahead. */
function beatOf(index: number, active: number, beat: number) {
  if (index === active) {
    return beat;
  }
  return index < active ? lastBeat(index) : -1;
}

/** The pinned picture: a bar that names the check at work and says how it stands, over the scenes, with the current one on top. */
function Stage({
  active,
  beat,
  compact,
  scripts,
}: Readonly<{ active: number; beat: number; compact: boolean; scripts: boolean }>) {
  /*
   * A scene is drawn once the reader is a step away from it, and stays from then on, so its windows and wheels are there when its step arrives.
   * The prerendered page draws only the last one.
   */
  const [furthest, setFurthest] = useState(0);
  if (scripts && active > furthest) {
    setFurthest(active);
  }
  const scene = SCENES[active]!;
  const now = scene.beats[beat] ?? scene.beats[0]!;
  const canvas = compact ? NARROW : WIDE;

  return (
    <div className={styles.stage}>
      <div className={styles.bar}>
        <span className={styles.barLabel}>{scene.label}</span>
        <span key={now.says} className={styles.verdict} data-state={now.state}>
          <Mark state={now.state} /> {now.says}
        </span>
      </div>
      <div className={styles.film}>
        {VIEWS.map(({ View, zoom, narrowZoom }, index) => {
          const drawn = scripts ? index <= furthest + 1 : index === active;
          const scale = compact ? narrowZoom : zoom;
          return (
            <div key={index} className={styles.layer} data-on={index === active || undefined}>
              {drawn ? (
                <CanvasScale canvasWidth={canvas.width * scale} canvasHeight={canvas.height * scale}>
                  <View beat={beatOf(index, active, beat)} compact={compact} />
                </CanvasScale>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** The text that passes the console, one card per step. */
function Steps({ steps, active }: Readonly<{ steps: readonly ChangeStep[]; active: number }>) {
  return (
    <div className={styles.steps}>
      {steps.map((step, index) => (
        <div key={step.title} className={styles.step} data-step={index} data-active={index === active || undefined}>
          <Surface padding="md" className={styles.card}>
            <span className={styles.count}>
              {index + 1} of {steps.length}
            </span>
            <h3 className={styles.title}>{step.title}</h3>
            {step.body}
            <VisuallyHidden>Picture: {PICTURES[index]}</VisuallyHidden>
          </Surface>
        </div>
      ))}
    </div>
  );
}
