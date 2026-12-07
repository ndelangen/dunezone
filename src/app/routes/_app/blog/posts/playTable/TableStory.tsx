import { VisuallyHidden } from '@mantine/core';
import { resolveAsset } from '@shared/media/resolveAsset';
import { Section } from '@ui/block/Section';
import { PublishedImage } from '@ui/content/PublishedImage';
import { Surface } from '@ui/surface';
import clsx from 'clsx';
import { Fragment, useRef, useState, useSyncExternalStore } from 'react';
import type { CSSProperties, ReactNode } from 'react';

import { useMotionAllowed } from '@app/styles/motion';

import { Figure, FigureRow } from '../../postContent';
import { cameraTransform, FAR, NEAR } from './camera';
import type { Region } from './camera';
import styles from './TableStory.module.css';
import { useActiveStep } from './useActiveStep';

/*
 * The history of the play table as one picture that keeps changing while the reader scrolls.
 * A stage stays pinned and the text passes it in steps; each step brings its screenshot onto the stage and moves the camera to the part of the table that step is about, and a rail under the stage follows the dates.
 *
 * That is the layout wherever scripts run. A reader who asked for stillness keeps it, but the pictures only cross-fade: no camera moves, drift, wipe or iris.
 * The prerendered page and a browser without scripts get the same story as plain text with each picture under the step that introduces it, so nothing depends on the stage.
 */

/** Height over width of every screenshot in the story: they must share it, because they share one stage and one camera. */
const FRAME = 900 / 1440;

/** How a picture comes onto the stage: faded in, wiped in from the left, or opened from the middle of the table. */
type Entrance = 'fade' | 'wipe' | 'iris';

export type Shot = Readonly<{
  imageKey: string;
  alt: string;
  caption: string;
  entrance?: Entrance;
}>;

export type StoryStep = Readonly<{
  shot: Shot;
  /** The part of the frame the camera closes in on; without one it shows the whole table. */
  view?: Region;
  /** The parts of the frame this step is about, each outlined on the stage. At most three. */
  rings?: readonly Region[];
  /** Where the rail's marker stands, in days since the first screenshot. */
  day: number;
  /** What the rail calls that moment. */
  stamp: string;
  /** The line under the picture while this step is up, when the shot's own caption would not fit it; `null` for none. */
  caption?: string | null;
  /** The pictures the plain layout shows under this step's text: none for a step that looks again at a picture already shown. */
  stills?: readonly Shot[];
  body: ReactNode;
}>;

export type StoryChapter = Readonly<{
  /** The chapter's heading; the opening needs none. */
  title?: string;
  steps: readonly StoryStep[];
}>;

type Props = Readonly<{
  chapters: readonly StoryChapter[];
  /** The days the rail marks, in days since the first screenshot; the last one is the end of the rail. */
  marks: readonly number[];
  /** The months named under the rail, each at the day it begins. */
  months: readonly Readonly<{ day: number; name: string }>[];
}>;

const noSubscription = () => () => {};

/** True once the page runs in a browser, false while it is rendered ahead of time. */
function useScriptsRun() {
  return useSyncExternalStore(
    noSubscription,
    () => true,
    () => false
  );
}

export function TableStory(props: Props) {
  const motion = useMotionAllowed();
  return useScriptsRun() ? <Scrolling {...props} motion={motion} /> : <Stacked chapters={props.chapters} />;
}

function Chapter({ title, children }: Readonly<{ title?: string; children: ReactNode }>) {
  return title ? <Section title={title}>{children}</Section> : children;
}

function Stills({ shots }: Readonly<{ shots: readonly Shot[] }>) {
  const figures = shots.map((shot) => ({ ...shot, aspect: FRAME }));
  if (figures.length > 1) {
    return <FigureRow figures={figures} />;
  }
  return figures.map((figure) => <Figure key={figure.imageKey} {...figure} />);
}

/** The story as a post is usually written: each step's text, then the picture it introduces. */
function Stacked({ chapters }: Pick<Props, 'chapters'>) {
  return chapters.map((chapter, index) => (
    <Chapter key={chapter.title ?? index} title={chapter.title}>
      {chapter.steps.map((step, at) => (
        <Fragment key={at}>
          {step.body}
          <Stills shots={step.stills ?? []} />
        </Fragment>
      ))}
    </Chapter>
  ));
}

/** A custom property a stylesheet reads, written inline. */
function vars(values: Record<`--${string}`, string | number>) {
  return values as CSSProperties;
}

const RING_SLOTS = [0, 1, 2] as const;

function Scrolling({ chapters, marks, months, motion }: Props & Readonly<{ motion: boolean }>) {
  const rootRef = useRef<HTMLDivElement>(null);
  const steps = chapters.flatMap((chapter) => chapter.steps);
  const reader = useActiveStep(rootRef);
  const active = Math.min(reader.active, steps.length - 1);
  const current = steps[active]!;

  return (
    <div
      className={styles.story}
      ref={rootRef}
      data-still={motion ? undefined : true}
      data-in-view={reader.inView || undefined}
    >
      <div className={styles.layout}>
        {/* The stage repeats what the steps say, so it is kept from assistive technology and each step describes its own picture. */}
        <div className={styles.console} aria-hidden>
          <Stage steps={steps} current={current} motion={motion} />
          <Rail current={current} marks={marks} months={months} />
        </div>
        <Steps chapters={chapters} active={active} />
      </div>
    </div>
  );
}

/** The pinned picture: every screenshot stacked in register under one camera, with the current one on top. */
function Stage({
  steps,
  current,
  motion,
}: Readonly<{ steps: readonly StoryStep[]; current: StoryStep; motion: boolean }>) {
  /* Without motion the camera keeps the whole table in view, and the outlines alone point at what changed. */
  const view = motion ? current.view : undefined;
  const shots = [...new Set(steps.map((step) => step.shot))];
  /*
   * A picture is fetched once the reader is a picture away from it, and stays from then on:
   * the page opens with two of them, and the next one is already there when its step arrives.
   */
  const showing = shots.indexOf(current.shot);
  const [furthest, setFurthest] = useState(showing);
  if (showing > furthest) {
    setFurthest(showing);
  }

  return (
    <div className={styles.stage}>
      <div
        className={styles.film}
        style={vars({
          '--cam': cameraTransform(view, FAR),
          '--cam-near': cameraTransform(view, NEAR),
        })}
      >
        <div className={styles.drift}>
          {shots.map((shot, index) => (
            <div
              key={shot.imageKey}
              className={clsx(styles.layer, styles[shot.entrance ?? 'fade'])}
              data-on={shot === current.shot || undefined}
            >
              {index <= furthest + 1 ? (
                <PublishedImage src={resolveAsset(shot.imageKey, 'large')} name={shot.alt} aspect={FRAME} full />
              ) : null}
            </div>
          ))}
          <span className={styles.seam} data-run={current.shot.entrance === 'wipe' || undefined} />
          {RING_SLOTS.map((slot) => (
            <Ring key={slot} region={current.rings?.[slot]} />
          ))}
        </div>
      </div>
      <div className={styles.grain} />
      <div className={styles.vignette} />
    </div>
  );
}

/** Under the stage: the date, the line it stands on, and the picture's caption. */
function Rail({ current, marks, months }: Readonly<{ current: StoryStep }> & Pick<Props, 'marks' | 'months'>) {
  const span = marks.at(-1) ?? 1;
  const caption = current.caption === undefined ? current.shot.caption : current.caption;
  return (
    <div className={styles.rail}>
      <span key={current.stamp} className={styles.stamp}>
        {current.stamp}
      </span>
      <div className={styles.track} style={vars({ '--at': current.day / span })}>
        <span className={styles.fill} />
        {marks.map((day) => (
          <span
            key={day}
            className={styles.mark}
            data-passed={day <= current.day || undefined}
            style={vars({ '--mark': day / span })}
          />
        ))}
        <span className={styles.marker} />
        {months.map((month) => (
          <span key={month.name} className={styles.month} style={vars({ '--mark': month.day / span })}>
            {month.name}
          </span>
        ))}
      </div>
      <p key={caption} className={styles.caption}>
        {caption}
      </p>
    </div>
  );
}

/** The text that passes the stage, one card per step, numbered through the chapters in reading order. */
function Steps({ chapters, active }: Readonly<{ chapters: readonly StoryChapter[]; active: number }>) {
  const firstStepOf = chapters.map((_, index) =>
    chapters.slice(0, index).reduce((count, chapter) => count + chapter.steps.length, 0)
  );
  return (
    <div className={styles.steps}>
      {chapters.map((chapter, index) => (
        <Chapter key={chapter.title ?? index} title={chapter.title}>
          {chapter.steps.map((step, at) => {
            const number = firstStepOf[index]! + at;
            return (
              <div key={number} className={styles.step} data-step={number} data-active={number === active || undefined}>
                <Surface padding="md" className={styles.card}>
                  {step.body}
                  {step.stills?.map((shot) => (
                    <VisuallyHidden key={shot.imageKey}>Picture: {shot.alt}</VisuallyHidden>
                  ))}
                </Surface>
              </div>
            );
          })}
        </Chapter>
      ))}
    </div>
  );
}

/**
 * One outline on the stage: it glides to the region it is given, and given none it opens back out to the whole frame while it fades.
 * Without motion it changes place at once, and fades out where it stood.
 */
function Ring({ region }: Readonly<{ region: Region | undefined }>) {
  return (
    <span
      className={styles.ring}
      data-on={region ? true : undefined}
      style={
        region
          ? vars({
              '--ring-x': region.x,
              '--ring-y': region.y,
              '--ring-w': region.w,
              '--ring-h': region.h,
            })
          : undefined
      }
    />
  );
}
