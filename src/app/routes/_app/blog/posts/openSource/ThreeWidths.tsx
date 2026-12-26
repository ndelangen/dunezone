import { ThemeIcon } from '@mantine/core';
import { CanvasScale } from '@ui/layout/CanvasScale';
import clsx from 'clsx';
import { useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { createPortal } from 'react-dom';

import { TOOL_GROUPS, TOOLS } from '@app/routes/_app/tools/tools';
import type { CatalogueRow } from '@app/widgets/tutorial-catalogue/TutorialCatalogue';
import { TutorialCatalogue } from '@app/widgets/tutorial-catalogue/TutorialCatalogue';

import bandPoster from '../../../../../../../public/video/band-poster.jpg?url';
import { count, COUNTS } from './change';
import type { SceneProps } from './ChangeScenes';
import { Mark } from './Mark';
import styles from './ThreeWidths.module.css';

/*
 * The scene for the layout checks: the Tools page, drawn three times, in windows 390, 768 and 1100 pixels wide.
 * The windows open one after another, a beat apart. Under each lies the width it is measured against, from edge to edge, and each gets a tick once its page is seen to end at the window's edge.
 * Those are the phone, tablet and laptop windows the page stories open (`appMobile`, `appTablet` and `appLaptop` in `.storybook/preview.tsx`), and they stand on three sides of the ladder's steps at 30rem, 48rem and 62rem.
 * Each window is a frame document of that size with the site's own stylesheets, and the page's own component is drawn into it, as the faction sheet's page preview is. It is not a screenshot.
 * So every rule answers as it would in a window that wide: the page's container queries, and the window's own, such as the spacing scale and the title's size.
 * The windows are drawn at their real size and scaled down, and the three share one scale.
 * A page inside the post itself could not do this: its header would resize the artwork band of the post's own page, which looks for one anywhere below it.
 * The shell around the page is this figure's own: the gutter and the artwork band, with the sizes `AppRoot` and `AppHeader` give a window that wide. The navigation bar is left out.
 * When the job has passed, a last line counts the page stories it ran.
 */

/** The page's rows, built as the Tools route builds them. */
const ROWS: readonly CatalogueRow[] = TOOL_GROUPS.map((group) => ({
  part: group,
  tiles: TOOLS.filter((tool) => tool.group === group).map((tool) => ({
    slug: tool.slug,
    title: tool.title,
    goal: tool.goal,
    art: tool.art,
    placeholder: (
      <ThemeIcon size={88} radius="50%" variant="light" color="dune">
        <tool.icon size={40} strokeWidth={1.5} />
      </ThemeIcon>
    ),
    built: tool.built === true,
    link: { to: '/tools/$tool', params: { tool: tool.slug } },
  })),
}));

type Screen = {
  id: 'phone' | 'tablet' | 'laptop';
  name: string;
  /** The window's size in pixels, as the page stories set it. */
  width: number;
  height: number;
};

const SCREENS: readonly Screen[] = [
  { id: 'phone', name: 'Phone', width: 390, height: 844 },
  { id: 'tablet', name: 'Tablet', width: 768, height: 1024 },
  { id: 'laptop', name: 'Laptop', width: 1100, height: 900 },
];

/** Gives a frame document the site's stylesheets and colour scheme, and takes its scrollbars away. */
function prepareWindow(inner: Document) {
  const base = inner.createElement('base');
  base.href = window.location.href;
  inner.head.append(base);
  for (const attribute of document.documentElement.attributes) {
    inner.documentElement.setAttribute(attribute.name, attribute.value);
  }
  /* The theme's variables are a style element in the body, so the whole document is read, not only its head. */
  for (const stylesheet of document.querySelectorAll('link[rel="stylesheet"], style')) {
    inner.head.append(stylesheet.cloneNode(true));
  }
  inner.documentElement.style.overflow = 'hidden';
  inner.documentElement.style.scrollbarGutter = 'auto';
  inner.body.style.margin = '0';
}

/** The words for the three windows, for a reader who cannot see the scene. */
export const THREE_WIDTHS_SUMMARY =
  'The Tools page in three windows side by side, at one scale, each with a tick. In the phone window, 390 pixels wide, the tools stand one to a row. In the tablet window, 768 pixels wide, they stand two to a row. In the laptop window, 1100 pixels wide, they stand five to a row. In each window the page ends at the window\u2019s edge.';

export function ThreeWidths({ beat, compact }: SceneProps) {
  return (
    <div
      className={styles.root}
      data-compact={compact || undefined}
      data-passed={beat >= SCREENS.length + 1 || undefined}
    >
      <div className={styles.head}>
        <span className={styles.title}>Tools</span>
        <span className={styles.facts}>tools.stories.tsx · one page, three windows</span>
      </div>
      <div className={styles.screens}>
        {SCREENS.map((screen, index) => (
          <ScreenView key={screen.id} screen={screen} shown={beat > index} />
        ))}
      </div>
      {/* The whole job, once it has passed: every page story it ran. */}
      <p className={styles.rest}>
        <Mark state="passed" /> all {count(COUNTS.pageStories)} page stories passed, in {COUNTS.pageStoryFiles} files
      </p>
    </div>
  );
}

/** One window: its name, a thin browser bar, the page at the window's real size scaled to the frame, the width it was measured against, and the verdict. */
function ScreenView({ screen, shown }: Readonly<{ screen: Screen; shown: boolean }>) {
  return (
    <div
      className={styles.screen}
      style={{ '--screen-width': screen.width } as CSSProperties}
      data-shown={shown || undefined}
    >
      <span className={styles.label}>{screen.name}</span>
      <div className={styles.window}>
        <div className={styles.bar}>
          <span className={styles.dot} />
          <span className={styles.dot} />
          <span className={styles.dot} />
        </div>
        <CanvasScale canvasWidth={screen.width} canvasHeight={screen.height}>
          <PageWindow screen={screen} />
        </CanvasScale>
      </div>
      <span className={styles.measure}>{screen.width}px</span>
      <span className={styles.verdict}>
        <Mark state={shown ? 'passed' : 'waiting'} /> fits
      </span>
    </div>
  );
}

/** The frame document and the Tools page drawn into it. The stage draws this scene only once the reader is a step away from it. */
function PageWindow({ screen }: Readonly<{ screen: Screen }>) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [body, setBody] = useState<HTMLElement | null>(null);
  return (
    <>
      <iframe
        ref={frameRef}
        className={styles.frame}
        srcDoc="<!doctype html><html><head></head><body></body></html>"
        title={`The Tools page in a ${screen.name.toLowerCase()} window`}
        tabIndex={-1}
        inert
        onLoad={() => {
          const inner = frameRef.current?.contentDocument;
          if (inner) {
            prepareWindow(inner);
            setBody(inner.body);
          }
        }}
      />
      {body
        ? createPortal(
            <div className={clsx(styles.shell, styles[screen.id])}>
              <div className={styles.page}>
                <div className={styles.band}>
                  <img className={styles.art} src={bandPoster} alt="" />
                </div>
                <TutorialCatalogue
                  title="Tools"
                  subtitle="Helpers for your Dune table"
                  lede="Small, free tools for a game of Dune at a real table. Made for your phone, no account needed, and they follow the Ruleset you play."
                  rows={ROWS}
                />
              </div>
            </div>,
            body
          )
        : null}
    </>
  );
}
