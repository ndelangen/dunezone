/* oxlint-disable-next-line no-restricted-imports -- The review plane's heading sits in a row with its close action and replaces the page while open. */
import { Group, Stack, Text, Title } from '@mantine/core';
import { FactionRender } from '@shared/factions/schema';
import { Notice } from '@ui/block/Notice';
import { Eyebrow } from '@ui/content/Eyebrow';
import { IconAction } from '@ui/control/IconAction';
import { LabeledAction } from '@ui/control/LabeledAction';
import { CanvasScale } from '@ui/layout/CanvasScale';
import { ChevronDown, X } from 'lucide-react';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';

import type { Faction } from '@db/factions';
import { FactionSheetPagePreview, factionDraftForRenderer } from '@app/print/sheet/FactionSheetPagePreview';
import { hasSheetPage2 } from '@game/assets/faction/sheet/Sheet';
import { Shield } from '@game/assets/faction/shield/Shield';
import { shield as shieldSize } from '@game/data/sizes';

import styles from './FactionSheetReview.module.css';

/** The narrowest stage the review opens on, the 9rem editor strip beside the sheet spread's 36rem; below it the stylesheet hides the panel. */
const REVIEW_MIN_STAGE_REM = 45;

/** Reads the stage the way the stylesheet's container query does, in the root font size its `rem` resolves against. */
export function stageFitsReview(stage: HTMLElement | null): boolean {
  if (!stage) {
    return false;
  }
  const rootFontSize = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
  return stage.clientWidth >= REVIEW_MIN_STAGE_REM * rootFontSize;
}

/**
 * The shield at whatever width the review pane gives it.
 * The mount owns the width and names the picture;
 * `CanvasScale` owns the fit, which is why the shield's own size is read from `@game/data/sizes` here and written down nowhere else.
 */
function ScaledFactionShield({ faction }: { faction: Faction }) {
  const renderProps = FactionRender.shield.parse(factionDraftForRenderer(faction));

  return (
    <div className={styles.shieldMount} role="img" aria-label="Faction shield preview">
      <CanvasScale canvasWidth={shieldSize.width} canvasHeight={shieldSize.height} frameClassName={styles.shieldFrame}>
        <Shield {...renderProps} />
      </CanvasScale>
    </div>
  );
}

function ReviewProofDesk({ faction }: { faction: Faction }) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [showScrollCue, setShowScrollCue] = useState(false);

  const updateScrollCue = useCallback(() => {
    const scroller = scrollerRef.current;
    if (!scroller) {
      return;
    }
    const hasOverflow = scroller.scrollHeight > scroller.clientHeight + 2;
    const pageOne = scroller.querySelector('[data-review-sheet-page="1"]');
    const pageTwo = scroller.querySelector('[data-review-sheet-page="2"]');
    const pagesShareRow =
      pageOne instanceof HTMLElement &&
      pageTwo instanceof HTMLElement &&
      Math.abs(pageOne.offsetTop - pageTwo.offsetTop) < 2;
    const reachedPageTwo = pageTwo instanceof HTMLElement && scroller.scrollTop >= pageTwo.offsetTop - 48;
    setShowScrollCue(hasOverflow && !pagesShareRow && !reachedPageTwo);
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(updateScrollCue);
    if (typeof ResizeObserver === 'undefined') {
      return () => cancelAnimationFrame(frame);
    }
    const observer = new ResizeObserver(updateScrollCue);
    const scroller = scrollerRef.current;
    if (scroller) {
      observer.observe(scroller);
      if (scroller.firstElementChild) {
        observer.observe(scroller.firstElementChild);
      }
    }
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [updateScrollCue]);

  return (
    <div className={styles.proofDesk} data-faction-review-proof-desk>
      <Group justify="space-between" gap="md" wrap="nowrap" className={styles.proofDeskHeader}>
        <div>
          <Eyebrow tone="inverse">Folio proof</Eyebrow>
          <Text fw={700}>Faction sheet and shield</Text>
        </div>
        <Text size="xs" ta="right">
          A4 portrait
          <br />
          210 × 297 mm
        </Text>
      </Group>

      <div className={styles.sheetCanvasShell}>
        <div ref={scrollerRef} className={styles.sheetScroller} data-faction-review-scroller onScroll={updateScrollCue}>
          <div className={styles.reviewArtifacts}>
            <ScaledFactionShield faction={faction} />
            <div className={styles.sheetSpread} data-faction-review-sheet-spread>
              <div className={styles.sheetPage} data-review-sheet-page="1">
                <FactionSheetPagePreview faction={faction} pageNumber={1} />
              </div>
              {/* A faction with no karama rules, troops or leaders has no second page, and a tile for it
                  used to show the first page again under a "page 2" label. */}
              {hasSheetPage2(faction) ? (
                <div className={styles.sheetPage} data-review-sheet-page="2">
                  <FactionSheetPagePreview faction={faction} pageNumber={2} />
                </div>
              ) : null}
            </div>
          </div>
        </div>
        {/* The cue names page 2 by hand, so it must not appear for a faction that has none: with the
            tile gone there would be nothing below to scroll to. */}
        {showScrollCue && hasSheetPage2(faction) ? (
          <div className={styles.scrollCue} role="status">
            <Text size="xs" fw={700}>
              Scroll for page 2
            </Text>
            <ChevronDown size={16} aria-hidden />
          </div>
        ) : null}
      </div>

      <Group justify="space-between" gap="md" className={styles.proofDeskFooter}>
        <Text size="xs">Current editor state</Text>
        <Text size="xs">Natural size · original proportions</Text>
      </Group>
    </div>
  );
}

function ReviewHeading({
  closeButtonRef,
  onClose,
}: {
  closeButtonRef: React.RefObject<HTMLButtonElement | null>;
  onClose: () => void;
}) {
  return (
    <Stack gap="sm" className={styles.reviewHeading}>
      <Group justify="space-between" align="flex-start" wrap="wrap" gap="md">
        <Stack gap={4} align="flex-start" miw={0}>
          <Eyebrow tone="accent">Current unsaved draft</Eyebrow>
          <Title order={2}>Review faction artifacts</Title>
          <Text size="sm" c="dimmed">
            Editing is paused while the review plane is open.
          </Text>
        </Stack>
        <Group gap="xs" wrap="nowrap">
          <LabeledAction icon={<X size={16} />} onClick={onClose}>
            Return to editing
          </LabeledAction>
          <IconAction
            ref={closeButtonRef}
            label="Close faction sheet review"
            emphasis="standard"
            size="lg"
            onClick={onClose}
            icon={<X size={18} />}
          />
        </Group>
      </Group>
      <Notice tone="info" title="Share the faction URL, not a screenshot">
        Save this draft first, then share its canonical faction URL so everyone reaches the published version.
      </Notice>
    </Stack>
  );
}

export interface FactionSheetReviewHandle {
  open: (trigger?: HTMLElement | null) => void;
}

export const FactionSheetReview = forwardRef<
  FactionSheetReviewHandle,
  {
    faction: Faction;
    children: ReactNode;
  }
>(({ faction, children }, ref) => {
  const stageRef = useRef<HTMLElement>(null);
  const reviewTriggerRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const mountFrameRef = useRef<number | null>(null);
  const [editorPlaneWidth, setEditorPlaneWidth] = useState(0);
  const [reviewMounted, setReviewMounted] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);

  const closeReview = useCallback(() => {
    setReviewOpen(false);
    reviewTriggerRef.current?.focus({ preventScroll: true });
  }, []);

  const openReview = useCallback(
    (trigger?: HTMLElement | null) => {
      if (!stageFitsReview(stageRef.current)) {
        return;
      }
      reviewTriggerRef.current = trigger ?? null;
      setEditorPlaneWidth(stageRef.current?.clientWidth ?? 0);
      if (reviewMounted) {
        setReviewOpen(true);
        return;
      }
      setReviewMounted(true);
      mountFrameRef.current = requestAnimationFrame(() => {
        mountFrameRef.current = requestAnimationFrame(() => setReviewOpen(true));
      });
    },
    [reviewMounted]
  );

  useImperativeHandle(ref, () => ({ open: openReview }), [openReview]);

  useEffect(() => {
    if (!reviewOpen) {
      return undefined;
    }
    closeButtonRef.current?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeReview();
      }
    };
    // Capture phase: the tooltip of the button that opened the review is still open under the pointer, and Mantine's tooltip stops Escape on the document before a bubbling window listener sees it.
    window.addEventListener('keydown', onKeyDown, true);
    // A stage that narrows below the review's width closes the review as its close button does, so focus goes back to the trigger when the trigger can take it.
    const stage = stageRef.current;
    let observer: ResizeObserver | undefined;
    if (stage && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        if (!stageFitsReview(stage)) {
          closeReview();
        }
      });
      observer.observe(stage);
    }
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      observer?.disconnect();
    };
  }, [closeReview, reviewOpen]);

  useEffect(
    () => () => {
      if (mountFrameRef.current != null) {
        cancelAnimationFrame(mountFrameRef.current);
      }
    },
    []
  );

  const stageStyle = {
    '--editor-plane-width': `${editorPlaneWidth}px`,
  } as CSSProperties;

  return (
    <section
      ref={stageRef}
      className={styles.stage}
      style={stageStyle}
      data-faction-sheet-review
      data-review-open={reviewOpen || undefined}
    >
      <div className={styles.editorPlane} data-faction-review-editor-plane>
        <div
          className={styles.editorContent}
          aria-hidden={reviewOpen || undefined}
          inert={reviewOpen ? true : undefined}
        >
          {children}
        </div>
        {reviewOpen ? (
          <button
            type="button"
            className={styles.editorCloseTarget}
            aria-label="Close sheet review and return to editing"
            onClick={closeReview}
          />
        ) : null}
      </div>

      {reviewMounted ? (
        <aside
          className={styles.reviewPanel}
          data-faction-review-panel
          aria-hidden={!reviewOpen}
          inert={reviewOpen ? undefined : true}
        >
          <div className={styles.reviewViewport} data-faction-review-viewport>
            <ReviewHeading closeButtonRef={closeButtonRef} onClose={closeReview} />
            <ReviewProofDesk faction={faction} />
          </div>
        </aside>
      ) : null}
    </section>
  );
});
