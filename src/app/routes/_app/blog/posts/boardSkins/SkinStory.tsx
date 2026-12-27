import { VisuallyHidden } from '@mantine/core';
import { resolveAsset } from '@shared/media/resolveAsset';
import { PublishedImage } from '@ui/content/PublishedImage';
import { Surface } from '@ui/surface';
import { Fragment, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { useMotionAllowed } from '@app/styles/motion';

import { Figure } from '../../postContent';
import { useActiveStep } from '../playTable/useActiveStep';
import { useScriptsRun } from '../playTable/useScriptsRun';
import styles from './SkinStory.module.css';

/*
 * One game table that changes its board skin while the reader scrolls.
 * A stage stays pinned and the text passes it in steps; each step fades its screenshot in over the one before, and a strip under the picture names the skin and counts the steps.
 * Every screenshot is the same table from the same camera, so only the board's look appears to change.
 *
 * That is the layout wherever scripts run. A reader who asked for stillness gets the same cross-fade and nothing that slides.
 * The prerendered page and a browser without scripts get each step's text with its picture under it, so nothing depends on the stage.
 */

/** Height over width of every screenshot: they must share it, because they lie on top of each other. */
const FRAME = 900 / 1440;

export type SkinStep = Readonly<{
  imageKey: string;
  /** What the skin is called, as the strip under the stage shows it. */
  name: string;
  /** Where the skin comes from, beside its name: built in, custom, or none at all. */
  kind: string;
  alt: string;
  body: ReactNode;
}>;

type Props = Readonly<{ steps: readonly SkinStep[] }>;

export function SkinStory({ steps }: Props) {
  const motion = useMotionAllowed();
  return useScriptsRun() ? <Scrolling steps={steps} motion={motion} /> : <Stacked steps={steps} />;
}

/** The story as a post is usually written: each step's text, then its picture. */
function Stacked({ steps }: Props) {
  return steps.map((step) => (
    <Fragment key={step.imageKey}>
      {step.body}
      <Figure imageKey={step.imageKey} alt={step.alt} aspect={FRAME} caption={step.name} />
    </Fragment>
  ));
}

function Scrolling({ steps, motion }: Props & Readonly<{ motion: boolean }>) {
  const rootRef = useRef<HTMLDivElement>(null);
  const reader = useActiveStep(rootRef);
  const active = Math.min(reader.active, steps.length - 1);

  return (
    <div className={styles.story} ref={rootRef} data-still={motion ? undefined : true}>
      <div className={styles.layout}>
        {/* The stage repeats what the steps say, so it is kept from assistive technology and each step describes its own picture. */}
        <div className={styles.console} aria-hidden>
          <div className={styles.frame}>
            <Stage steps={steps} active={active} />
            <Strip steps={steps} active={active} />
          </div>
        </div>
        <Steps steps={steps} active={active} />
      </div>
    </div>
  );
}

/** The steps whose pictures are worth having while the reader is on `active`: its own and the one on either side. */
function near(active: number) {
  return [active - 1, active, active + 1];
}

/** The pinned picture: every screenshot stacked in register, with the current one on top. */
function Stage({ steps, active }: Props & Readonly<{ active: number }>) {
  /*
   * A picture is fetched once the reader is a step away from it, and stays from then on:
   * the page opens with two of them, and the next one is already there when its step arrives.
   */
  const [fetched, setFetched] = useState<ReadonlySet<number>>(() => new Set(near(active)));
  if (near(active).some((index) => !fetched.has(index))) {
    setFetched(new Set([...fetched, ...near(active)]));
  }

  return (
    <div className={styles.stage}>
      {steps.map((step, index) => (
        <div key={step.imageKey} className={styles.layer} data-on={index === active || undefined}>
          {fetched.has(index) ? (
            <PublishedImage src={resolveAsset(step.imageKey, 'large')} name={step.alt} aspect={FRAME} full />
          ) : null}
        </div>
      ))}
    </div>
  );
}

/** Under the picture: the skin's name, where it comes from, and a tick for every skin in the story. */
function Strip({ steps, active }: Props & Readonly<{ active: number }>) {
  const current = steps[active]!;
  return (
    <div className={styles.strip}>
      <p key={current.imageKey} className={styles.label}>
        <span className={styles.name}>{current.name}</span>
        <span className={styles.kind}>{current.kind}</span>
      </p>
      <div className={styles.ticks}>
        {steps.map((step, index) => (
          <span key={step.imageKey} className={styles.tick} data-state={tickState(index, active)} />
        ))}
      </div>
    </div>
  );
}

function tickState(index: number, active: number) {
  if (index === active) {
    return 'current';
  }
  return index < active ? 'passed' : undefined;
}

/** The text that passes the stage, one card per step. */
function Steps({ steps, active }: Props & Readonly<{ active: number }>) {
  return (
    <div className={styles.steps}>
      {steps.map((step, index) => (
        <div key={step.imageKey} className={styles.step} data-step={index} data-active={index === active || undefined}>
          <Surface padding="md" className={styles.card}>
            <p className={styles.heading}>
              <span className={styles.name}>{step.name}</span>
              <span className={styles.kind}>{step.kind}</span>
            </p>
            {step.body}
            <VisuallyHidden>Picture: {step.alt}</VisuallyHidden>
          </Surface>
        </div>
      ))}
    </div>
  );
}
