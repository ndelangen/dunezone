import { VisuallyHidden } from '@mantine/core';
import { CanvasScale } from '@ui/layout/CanvasScale';
import { Surface } from '@ui/surface';
import { useEffect, useRef, useState } from 'react';
import type { ComponentType, ReactNode, RefObject } from 'react';

import { useMotionAllowed } from '@app/styles/motion';

import { useActiveStep } from '../playTable/useActiveStep';
import { useScriptsRun } from '../playTable/useScriptsRun';
import { BUILD_FLOW_SUMMARY, BuildFlow } from './BuildFlow';
import { count, COUNTS, lastBeat, place, SCENES } from './change';
import type { GateState } from './change';
import { Rail } from './ChangeRail';
import { Merged, Opened, Shipped } from './ChangeScenes';
import type { SceneProps } from './ChangeScenes';
import styles from './ChangeStory.module.css';
import { COMPONENT_STATES_SUMMARY, ComponentStates } from './ComponentStates';
import { LINT_SCAN_SUMMARY, LintScan } from './LintScan';
import { Mark } from './Mark';
import { REAL_GAMES_SUMMARY, RealGames } from './RealGames';
import { THREE_WIDTHS_SUMMARY, ThreeWidths } from './ThreeWidths';
import { UNIT_TESTS_SUMMARY, UnitTests } from './UnitTests';
import { VISUAL_REVIEW_SUMMARY, VisualReview } from './VisualReview';

/*
 * How a change gets made, told by following one real change while the reader scrolls: pull request #3168, the fix of December 23, 2026.
 * A console stays pinned and the text passes it in steps. The console has two parts: the rail of gates the change has to pass, with the change standing at the next one, and a stage where the check the current step is about does its work.
 * Every check is told the same way. The stage asks the check's question in plain words, the scene under it is the evidence, and the answer is a stamp: the gate's mark fills, and the change moves on to the next gate.
 * A step plays in beats once the reader reaches it. Scrolling on starts the next one; scrolling back plays a step again.
 * Once every check has passed the change merges, and then it ships: the last step ends with the change on the site.
 * Everything shown is read from the step and the beat alone (see `change.ts`), and every time is GitHub's.
 *
 * A reader who asked for stillness gets each step's last beat at once, with nothing moving.
 * The prerendered page and a browser without scripts get the same layout with the story at its end: every check passed and the change live, beside all of the text.
 * The console repeats what the steps say, so it is kept from assistive technology, and each step describes its own picture.
 */

export type ChangeStep = Readonly<{ title: string; body: ReactNode }>;

/** What each step's scene shows, for a reader who cannot see it. */
const PICTURES = [
  'Pull request #3168, Fix two Play crashes: older Safari, and canvases over the GPU limit. It opened at 02:05:53 UTC on December 23, 2026, with 3 commits that change 9 files, 144 lines added and 15 removed. Each file is listed with what it is for and the lines it adds and removes: three are the fix, two test it, three pin a library, and one is the entry for the What\u2019s new page. Its way runs from the fix branch through nine checks to main, and from main to dune.zone. Every check is waiting.',
  `${LINT_SCAN_SUMMARY} The lint job passed at 02:15:15.`,
  `${BUILD_FLOW_SUMMARY} The generate_and_build job passed at 02:16:29.`,
  `${UNIT_TESTS_SUMMARY} The test job passed at 02:25:04.`,
  `${COMPONENT_STATES_SUMMARY} A tenth tile counts the job\u2019s other ${count(COUNTS.componentStories - 9)} stories. The storybook (components) job passed at 02:18:10.`,
  `${THREE_WIDTHS_SUMMARY} Under them stands the rest of the job: ${count(COUNTS.pageStories)} page stories in ${COUNTS.pageStoryFiles} files, all passed. The storybook (pages) job passed at 02:24:54.`,
  `${REAL_GAMES_SUMMARY} It is one of the ${COUNTS.games} games the hosted_play job plays. That job passed at 02:23:04, the hosted_play_webgpu job, which plays one more game on a graphics card, at 02:36:06, and ci_ok at 02:36:14.`,
  `${VISUAL_REVIEW_SUMMARY} For pull request #3168 the review found both of its screens unchanged, and the visual_review job passed at 02:39:13.`,
  `Every job of the run has a tick, some with what they counted: ${count(COUNTS.unitTests)} tests, ${count(COUNTS.stories)} stories, ${COUNTS.endToEndTests} end-to-end tests, ${COUNTS.games} games and one more on a graphics card, and ${COUNTS.reviewedScreens} screens. On the way from the fix branch to main all nine checks are filled, and the branch joins main: merged at 09:47:32, after the pull request had been open for 7 hours and 41 minutes.`,
  'December 23 as a line from midnight to midnight. The daily release may leave between 01:00 and 12:00 UTC, and that day it had left at 02:52, before the merge at 09:47. Deploy production was started by hand at 09:47:50: release_gate passed at 09:48:14 and deploy ran from 09:48:22. The fix was live on dune.zone at 09:51:10, and the way from the fix branch through main to dune.zone is drawn whole.',
];

/** The canvas a scene is drawn on, in pixels, before it is scaled to the stage: one for a wide stage and one for a phone's. The stylesheet gives the film the same two shapes. */
const WIDE = { width: 640, height: 418 };
const NARROW = { width: 360, height: 240 };

/** Each step's scene, and how much larger than the others its wide canvas is: a scene made of the table's own panels needs their room. */
const VIEWS: readonly Readonly<{ View: ComponentType<SceneProps>; zoom: number }>[] = [
  { View: Opened, zoom: 1 },
  { View: LintScan, zoom: 1 },
  { View: BuildFlow, zoom: 1 },
  { View: UnitTests, zoom: 1 },
  { View: ComponentStates, zoom: 1 },
  { View: ThreeWidths, zoom: 1 },
  { View: RealGames, zoom: 1.15 },
  { View: VisualReview, zoom: 1 },
  { View: Merged, zoom: 1 },
  { View: Shipped, zoom: 1 },
];

const FINAL = SCENES.length - 1;

export function ChangeStory({ steps }: Readonly<{ steps: readonly ChangeStep[] }>) {
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const scripts = useScriptsRun();
  const motion = useMotionAllowed();
  const reader = useActiveStep(rootRef);
  const compact = useCompact(stageRef);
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
          <Rail at={place(active, beat)} />
          <Stage stageRef={stageRef} active={active} beat={beat} compact={compact} scripts={scripts} />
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
      return undefined;
    }
    const timer = window.setTimeout(() => {
      setState((now) => (now.step === step && now.beat === beat ? { step, beat: beat + 1 } : now));
    }, next.wait);
    return () => window.clearTimeout(timer);
  }, [playing, next, step, beat]);

  return beat;
}

/** The stage's width, in rem, below which it is a phone's: the same 34rem its stylesheet turns the head at. */
const NARROW_BELOW = 34;

/**
 * Whether the stage has a phone's room, so the scenes draw on the narrow canvas.
 * It goes by the stage and not the window: a short window leaves a wide page a small stage too.
 */
function useCompact(stageRef: RefObject<HTMLElement | null>) {
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || typeof ResizeObserver === 'undefined') {
      return undefined;
    }
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) {
        setCompact(entry.contentRect.width < NARROW_BELOW * rem);
      }
    });
    observer.observe(stage);
    return () => observer.disconnect();
  }, [stageRef]);
  return compact;
}

/** The beat a scene draws: the current one on the current step, the last one of a step already passed, and -1 for a step still ahead. */
function beatOf(index: number, active: number, beat: number) {
  if (index === active) {
    return beat;
  }
  return index < active ? lastBeat(index) : -1;
}

/** The verdict in the stage's head: the check's mark and a few words, stamped in green once the check has passed. */
function Verdict({ state, says }: Readonly<{ state: GateState; says: string }>) {
  return (
    <span className={styles.chip} data-state={state}>
      <Mark state={state} stamped /> {says}
    </span>
  );
}

/** What the stage's head says at a place in the story: the beat's own name and question where it has them, and the step's otherwise. */
function headAt(active: number, beat: number) {
  const scene = SCENES[active]!;
  const now = scene.beats[beat] ?? scene.beats[0]!;
  return { ...now, label: now.label ?? scene.label, asks: now.asks ?? scene.asks };
}

/**
 * The pinned picture.
 * Its head names the check at work, asks the check's question in plain words, stamps the verdict, and says what is happening;
 * under it lie the scenes, with the current one on top.
 */
function Stage({
  stageRef,
  active,
  beat,
  compact,
  scripts,
}: Readonly<{
  stageRef: RefObject<HTMLDivElement | null>;
  active: number;
  beat: number;
  compact: boolean;
  scripts: boolean;
}>) {
  const now = headAt(active, beat);
  return (
    <div className={styles.stage} ref={stageRef} data-state={now.state} data-compact={compact || undefined}>
      <div className={styles.head}>
        <span key={now.label} className={styles.name}>
          {now.label}
        </span>
        <Verdict key={now.says} state={now.state} says={now.says} />
        <span key={now.asks} className={styles.asks}>
          {now.asks}
        </span>
        <span key={now.caption} className={styles.says}>
          {now.caption}
        </span>
      </div>
      <Film active={active} beat={beat} compact={compact} scripts={scripts} />
    </div>
  );
}

/** The scenes, one on another in the stage's frame, with the current one showing. */
function Film({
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
  const canvas = compact ? NARROW : WIDE;

  return (
    <div className={styles.film}>
      {VIEWS.map(({ View, zoom }, index) => {
        const drawn = scripts ? index <= furthest + 1 : index === active;
        const scale = compact ? 1 : zoom;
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
