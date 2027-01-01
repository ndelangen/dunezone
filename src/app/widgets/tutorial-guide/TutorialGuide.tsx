import { Group, Text, UnstyledButton, VisuallyHidden } from '@mantine/core';
import { Eyebrow } from '@ui/content/Eyebrow';
import { KeyedText } from '@ui/content/Kbd';
import { LabeledAction } from '@ui/control/LabeledAction';
import { DarkSchemeIsland, darkSchemeIslandAttributes } from '@ui/surface/DarkSchemeIsland';
import { ArrowLeft, Hourglass, RotateCcw } from 'lucide-react';
import { useEffectEvent, useId, useLayoutEffect, useReducer, useRef } from 'react';
import type { CSSProperties, MouseEvent, ReactNode } from 'react';
import type { Camera, Vector3Tuple } from 'three';

import { useMotionAllowed } from '@app/styles/motion';

import { ChapterComplete } from './ChapterComplete';
import { clearRoot, guideShapePath, keepInView, transposed } from './guideArrow';
import type { Target } from './guideArrow';
import { ReadAloud } from './ReadAloud';
import type { Box, TableLens } from './tableLens';
import styles from './TutorialGuide.module.css';

/*
 * A tutorial chapter beside the live Play table: a rail down the left lists the chapter's tasks and opens the one to do now,
 * an arrow grown from the rail shows where,
 * and the chapter moves on only once the player has done it. There is no Next button: the table itself is the answer,
 * and a task that only shows a part of the screen moves on when the player presses Enter.
 * The pointer follows a point on the table through the table's own camera every frame, or an element of the page.
 */

/** Where a task points: a point on the table, in the scene's coordinates, or an element of the page. */
type GuideAnchor =
  | Readonly<{ kind: 'table'; point: () => Vector3Tuple | null }>
  | Readonly<{ kind: 'page'; element: () => Element | null }>;

/** What the table looks like to a task as it checks whether the player has done it. */
export type GuideView = Readonly<{ camera: Camera | null; pieceAt?: TableLens['pieceAt'] | undefined }>;

export type GuideTask<Baseline = unknown> = Readonly<{
  id: string;
  /** The one thing to do, as an instruction. */
  task: string;
  /** Where to find it and what to do; blank lines separate paragraphs. */
  detail: string;
  /** Introduces the speaking toggle before the learner has chosen whether to use it. */
  introducesSpeakingMode?: boolean;
  /** Shows an hourglass while the other players answer. */
  waitingForPlayers?: boolean;
  anchor: GuideAnchor;
  /** What the task remembers as it starts, to compare against. */
  begin: (view: GuideView) => Baseline;
  /** Whether the player has done it yet; asked every frame. */
  done: (baseline: Baseline, view: GuideView) => boolean;
  /** Lets go of anything `begin` set up, as the task ends. */
  finish?: (baseline: Baseline) => void;
}>;

/* How long the tick shows on a finished task before the next one starts. */
const DONE_PAUSE_MS = 900;
/* The part of the window the guide leaves to the page, where what is out of view is pointed toward from its edge. */
function place(anchor: GuideAnchor, shown: Box, table: TableLens | null): Target | null {
  if (anchor.kind === 'page') {
    return onScreen(anchor.element(), shown);
  }
  const point = anchor.point();
  return table && point ? table.project(point, shown) : null;
}

/* The play table's open panels, which the arrow goes round rather than across. */
const openPanels = (): Box[] =>
  [...document.querySelectorAll('[data-panel]')]
    .map((panel) => panel.getBoundingClientRect())
    .filter((box) => box.width > 0 && box.height > 0);

/* The window right of the rail. */
const windowBox = (rail: DOMRect | undefined): Box => ({
  left: rail?.right ?? 0,
  top: 0,
  right: window.innerWidth,
  bottom: window.innerHeight,
});

function onScreen(element: Element | null, shown: Box): Target | null {
  const box = element?.getBoundingClientRect();
  if (!box || box.width <= 0) {
    return null;
  }
  return keepInView(
    {
      x: box.left + box.width / 2,
      y: box.top + box.height / 2,
      halfWidth: box.width / 2,
      halfHeight: box.height / 2,
    },
    shown
  );
}

/*
 * Redraws the rail's outline, with its arrow toward a spot when there is one.
 * The arrow leaves the rail partway between the task's number and the spot, so it reads as coming from the instruction.
 * The outline is worked out as if the rail lay along the top of the window, then turned onto its side: mirrored across the diagonal.
 */
function aim(
  paths: readonly (SVGPathElement | null)[],
  badge: DOMRect,
  rail: DOMRect,
  spot: Target | null,
  panels: readonly Box[] = []
) {
  const flip = (box: DOMRect) => new DOMRect(box.y, box.x, box.height, box.width);
  const along = spot && {
    x: spot.y,
    y: spot.x,
    halfWidth: spot.halfHeight,
    halfHeight: spot.halfWidth,
  };
  const edges = flip(rail);
  const mark = flip(badge);
  const margin = 60;
  const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
  const midway = (mark.left + mark.width / 2 + (along?.x ?? 0)) / 2;
  /* It runs out at least as steeply as it runs along the rail, so a target close beside the rail is not pointed at along its edge. */
  const drop = Math.max(0, (along?.y ?? 0) - edges.bottom);
  const steep = along ? clamp(midway, along.x - drop, along.x + drop) : midway;
  const preferred = clamp(steep, edges.left + margin, edges.right - margin);
  /* Open panels are turned onto their side with the rest, and the arrow leaves from wherever it can reach its spot without crossing one. */
  const obstacles = panels.map((box) => ({ left: box.top, top: box.left, right: box.bottom, bottom: box.right }));
  const root = {
    x: along ? clearRoot(edges, preferred, along, obstacles, margin) : preferred,
    y: edges.bottom,
  };
  const outline = transposed(guideShapePath(edges, root, along));
  /* The shape casts blurred shadows, so it is redrawn only when it changes, not every frame. */
  if (paths[0]?.getAttribute('d') === outline) {
    return;
  }
  for (const path of paths) {
    path?.setAttribute('d', outline);
  }
  /* Where the arrow points, for a test to find the part it shows. */
  paths[0]?.setAttribute('data-target', spot ? `${Math.round(spot.x)} ${Math.round(spot.y)}` : '');
}

/* How wide the rail is, set in the stylesheet so the page beside a lobby chapter can make room for it as well. */
const RAIL_WIDTH = 'var(--tutorial-rail-width)';

type GuideState = {
  current: number;
  run: number;
  doneKey: string | null;
  readyRun: number | null;
  expanded: string | null;
};
type GuideEvent =
  | { type: 'ready'; run: number }
  | { type: 'done'; key: string }
  | { type: 'advance' }
  | { type: 'reset' }
  | { type: 'read'; id: string };

function guideReducer(state: GuideState, event: GuideEvent): GuideState {
  switch (event.type) {
    case 'ready':
      return { ...state, readyRun: event.run };
    case 'done':
      return { ...state, doneKey: event.key };
    case 'advance':
      return { ...state, current: state.current + 1 };
    case 'reset':
      return { current: 0, run: state.run + 1, doneKey: null, readyRun: null, expanded: null };
    case 'read':
      return { ...state, expanded: state.expanded === event.id ? null : event.id };
  }
  throw new Error('Unreachable');
}

/**
 * The guide for one chapter, beside whatever page holds the table.
 * Callers own the tasks and what Reset puts back;
 * this owns the order, the checking, the rail and its arrow.
 */
export function TutorialGuide({
  number,
  title,
  tasks,
  firstTask = 0,
  learned,
  notes,
  onReset,
  chaptersLink,
  nextLink,
  table = null,
  children,
}: Readonly<{
  /** The chapter's place in the tutorial. */
  number: number;
  title: string;
  tasks: readonly GuideTask[];
  /** The task the guide opens at, counted from 0; Reset still starts from the first. */
  firstTask?: number;
  /** What the chapter taught, listed when it ends. */
  learned: readonly string[];
  /** The chapter and its references remain available without restarting the current task. */
  notes?: ReactNode;
  onReset: () => void;
  /** Renders the way back to the chapter list, as a router link on the page and a plain one in a story. */
  chaptersLink: (props: object) => ReactNode;
  /** Renders the way on to the next chapter, when that one is built. */
  nextLink?: ((props: object) => ReactNode) | undefined;
  /** How the guide sees the page's table, whose camera the first task waits for; a chapter on the lobby pages has none. */
  table?: TableLens | null;
  children: ReactNode;
}>) {
  const [{ current, run, doneKey, readyRun, expanded }, dispatch] = useReducer(guideReducer, {
    current: Math.min(firstTask, tasks.length - 1),
    run: 0,
    doneKey: null,
    readyRun: null,
    expanded: null,
  });
  const fill = useRef<SVGPathElement>(null);
  const edge = useRef<SVGPathElement>(null);
  const rail = useRef<HTMLElement>(null);
  const step = useRef<HTMLSpanElement>(null);
  const finishCurrent = useRef<(() => void) | null>(null);
  const task = tasks[current];
  const motion = useMotionAllowed();
  const kicker = `Chapter ${number}`;
  /* The loop below follows the task by its id, so a caller that builds its task list afresh on each render does not restart it. */
  const taskId = task?.id;
  const currentTask = useEffectEvent(() => tasks[current]);
  const inset = `${useId()}-inset`;
  const finished = doneKey === `${run}:${current}`;
  /* Which run has its table in place; until then the rail says it is setting up, so nothing the player does is lost. */
  const waiting = readyRun !== run;

  /*
   * Record the starting state before the new instruction paints.
   * Otherwise a quick U in Mentat recall can change the camera before the task reads its original angle.
   */
  useLayoutEffect(() => {
    let frame = 0;
    const task = currentTask();
    const draw = (spot: Target | null) => {
      const badge = step.current?.getBoundingClientRect();
      const box = rail.current?.getBoundingClientRect();
      /* With no number showing, as once the chapter is done, the arrow-less outline still needs a box to draw from. */
      if (box) {
        aim([fill.current, edge.current], badge ?? box, box, spot, spot ? openPanels() : []);
      }
    };
    /* Once the chapter is done the rail stays, without its arrow. */
    if (!task) {
      const still = () => {
        frame = requestAnimationFrame(still);
        draw(null);
      };
      frame = requestAnimationFrame(still);
      return () => cancelAnimationFrame(frame);
    }
    let baseline: unknown;
    let started = false;
    let doneAt: number | null = null;
    /*
     * As a run opens the camera may still be gliding into its view, so its first task starts counting from where it comes to rest,
     * and the rail shows the task only then. Later tasks start at once, so a move the player makes straight away counts.
     */
    const settled = current === 0 && table ? table.settling() : () => true;
    const start = (view: GuideView) => {
      if (table && (!view.camera || !settled(view.camera))) {
        return false;
      }
      baseline = task.begin(view);
      dispatch({ type: 'ready', run });
      return true;
    };
    const finish = () => {
      cancelAnimationFrame(frame);
      if (started) {
        started = false;
        task.finish?.(baseline as never);
      }
    };
    finishCurrent.current = finish;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const view = { camera: table?.camera() ?? null, pieceAt: table?.pieceAt };
      const spot =
        started && doneAt === null ? place(task.anchor, windowBox(rail.current?.getBoundingClientRect()), table) : null;
      draw(spot);
      /* With nothing on screen to point at, only a key can be the way in, so the keys in the task call for attention instead. */
      rail.current?.toggleAttribute('data-keys-only', started && doneAt === null && spot === null);
      if (!started) {
        started = start(view);
      }
      if (!started) {
        return;
      }
      if (doneAt === null && task.done(baseline as never, view)) {
        doneAt = performance.now();
        dispatch({ type: 'done', key: `${run}:${current}` });
      }
      if (doneAt !== null && performance.now() - doneAt > DONE_PAUSE_MS) {
        /* Finish while the menu can still receive clicks. React pauses events during layout cleanup. */
        finish();
        dispatch({ type: 'advance' });
      }
    };
    /* Arm page actions when the task mounts, before a fast click or key press can reach the next frame. */
    started = start({ camera: table?.camera() ?? null, pieceAt: table?.pieceAt });
    frame = requestAnimationFrame(tick);
    return () => {
      finishCurrent.current = null;
      finish();
    };
  }, [taskId, run, current, table]);

  /*
   * After a click the next Space or Enter belongs to the table again.
   * A keyboard press (detail 0) keeps its focus.
   */
  const releaseClickFocus = (event: MouseEvent<HTMLElement>) => {
    if (event.detail > 0) {
      event.currentTarget.blur();
    }
  };
  const reset = (event: MouseEvent<HTMLButtonElement>) => {
    releaseClickFocus(event);
    finishCurrent.current?.();
    onReset();
    dispatch({ type: 'reset' });
  };

  /*
   * A task in the rail, with its number on the arrow's side of the list. The one at hand is large and opens to say where;
   * done and coming tasks are one small line each, and the coming ones blur the further off they are, so the eye lands on the task at hand.
   * Each part is always there and only its look changes with the task's state, so a task can grow, shrink and tick over smoothly.
   */
  const railTask = (index: number) => {
    const item = tasks[index]!;
    const done = index < current || (index === current && finished);
    const completed = index < current;
    const open = (index === current && !waiting) || (completed && expanded === item.id);
    const detailId = `${inset}-detail-${item.id}`;
    return (
      <>
        <span ref={index === current ? step : undefined} className={styles.step}>
          <span className={styles.number}>{index + 1}</span>
          <svg className={styles.tick} viewBox="0 0 24 24" aria-hidden>
            <path d="M5 12.5 9.5 17 19 7" pathLength={1} />
          </svg>
        </span>
        {completed ? (
          <UnstyledButton
            className={styles.railTitle}
            aria-expanded={open}
            aria-controls={detailId}
            aria-label={`${item.task} (done)`}
            onClick={() => dispatch({ type: 'read', id: item.id })}
          >
            <KeyedText>{item.task}</KeyedText>
            <VisuallyHidden> (done)</VisuallyHidden>
          </UnstyledButton>
        ) : (
          <p className={styles.railTitle}>
            {index === current && waiting ? 'Setting the table…' : <KeyedText>{item.task}</KeyedText>}
            {done && <VisuallyHidden> (done)</VisuallyHidden>}
          </p>
        )}
        <div id={detailId} className={styles.railMore} aria-hidden={!open} data-expanded={open || undefined}>
          <div className={styles.railBody}>
            <div className={styles.railDetail}>
              {item.waitingForPlayers && open && !done && (
                <Hourglass className={styles.waitingHourglass} size={28} role="img" aria-label="Waiting for a player" />
              )}
              {item.detail.split('\n\n').map((paragraph) => (
                <p key={paragraph}>
                  <KeyedText>{paragraph}</KeyedText>
                </p>
              ))}
            </div>
          </div>
        </div>
      </>
    );
  };
  const chapterDone = (
    <div className={styles.railText}>
      <p className={styles.railTitle}>Chapter done</p>
      <p className={styles.railEnd}>Pick the next chapter, or reset to try again.</p>
    </div>
  );
  const frameStyle = {
    '--page-layout-fullscreen-left': RAIL_WIDTH,
    '--rail-width': RAIL_WIDTH,
  };

  return (
    <div className={styles.frame} style={frameStyle as CSSProperties}>
      <DarkSchemeIsland>
        <div className={styles.guide} {...darkSchemeIslandAttributes} data-motion={motion ? undefined : 'reduce'}>
          <svg className={styles.shape} aria-hidden>
            <defs>
              {/* A shadow cast inward from every edge of the outline, so the rail's depth follows it into the arrow. */}
              <filter id={inset} x="-5%" y="-5%" width="110%" height="110%">
                <feComponentTransfer in="SourceAlpha" result="outside">
                  <feFuncA type="table" tableValues="1 0" />
                </feComponentTransfer>
                <feGaussianBlur in="outside" stdDeviation="7" />
                <feOffset dy="2" result="spread" />
                <feFlood floodColor="#000" floodOpacity="0.75" />
                <feComposite in2="spread" operator="in" />
                <feComposite in2="SourceAlpha" operator="in" result="inset" />
                <feMerge>
                  <feMergeNode in="SourceGraphic" />
                  <feMergeNode in="inset" />
                </feMerge>
              </filter>
            </defs>
            <path ref={fill} className={styles.fill} data-tutorial-pointer filter={`url(#${inset})`} />
            <path ref={edge} className={styles.edge} />
          </svg>
          <header ref={rail} className={styles.rail} data-tutorial-free aria-label={`${kicker}: ${title}`}>
            <div className={styles.railHead}>
              <Eyebrow>{`${kicker} · ${Math.min(current + 1, tasks.length)} of ${tasks.length}`}</Eyebrow>
              <Group justify="space-between" wrap="nowrap" gap="xs">
                <Text fz="xl" fw={700}>
                  {title}
                </Text>
                <ReadAloud
                  text={!waiting ? (task?.detail ?? null) : null}
                  stepKey={`${run}:${taskId ?? 'complete'}`}
                  introduce={!waiting && !finished && task?.introducesSpeakingMode === true}
                />
              </Group>
              {notes && (
                <details className={styles.notes}>
                  <summary onClick={releaseClickFocus}>Chapter notes</summary>
                  {notes}
                </details>
              )}
              <div
                className={styles.progress}
                style={
                  {
                    '--progress': (current + (finished ? 1 : 0)) / tasks.length,
                  } as CSSProperties
                }
              />
            </div>
            <ol className={styles.railSteps} aria-live="polite">
              {tasks.map((item, index) => (
                <li
                  key={item.id}
                  className={styles.railStep}
                  data-state={index < current ? 'done' : index === current ? 'current' : 'next'}
                  data-ticked={index < current || (index === current && finished) || undefined}
                  style={{ '--ahead': Math.max(0, index - current) } as CSSProperties}
                >
                  {railTask(index)}
                </li>
              ))}
              {!task && (
                <li className={styles.railStep} data-state="current">
                  {chapterDone}
                </li>
              )}
            </ol>
            <Group gap="xs" wrap="nowrap" className={styles.railFoot}>
              <LabeledAction size="sm" icon={<RotateCcw size={14} />} onClick={reset}>
                Reset
              </LabeledAction>
              <LabeledAction size="sm" icon={<ArrowLeft size={14} />} renderRoot={chaptersLink}>
                Back to chapters
              </LabeledAction>
            </Group>
          </header>
        </div>
      </DarkSchemeIsland>
      {/* Under the end of a chapter the table holds still: nothing in it takes focus, clicks or keys. */}
      <div className={styles.table} data-tutorial-pages={table ? undefined : ''} inert={!task}>
        {children}
      </div>
      {!task && <ChapterComplete key={run} learned={learned} chaptersLink={chaptersLink} nextLink={nextLink} />}
    </div>
  );
}
