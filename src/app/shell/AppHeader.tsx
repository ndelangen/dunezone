import type { ReactNode, RefObject } from 'react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

/* File imports give the build hashed URLs while preserving the legacy /video/ paths for older bundles. */
import bandPoster from '../../../public/video/band-poster.jpg?url';
import bandVideo from '../../../public/video/band.mp4?url';
import { useMotionAllowed } from '../styles/motion';
import styles from './AppHeader.module.css';
import { useBandMotion } from './bandMotion';
import { SiteNavigation } from './SiteNavigation';

/*
 * The band video's first frame at 48px, inlined so the band paints before any network response.
 * Regenerate alongside the video:
 * ffmpeg -i public/video/band.mp4 -vframes 1 -vf scale=48:-2 -q:v 8 frame.jpg && base64 frame.jpg
 */
const bandPlaceholder =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAgAAHAAbAAD//gAQTGF2YzYwLjMxLjEwMgD/2wBDAAgQEBMQExYWFhYWFhoYGhsbGxoaGhobGxsdHR0iIiIdHR0bGx0dICAiIiUmJSMjIiMmJigoKDAwLi44ODpFRVP/xABwAAEBAQEBAAAAAAAAAAAAAAAGBQMEAQEAAwEBAQAAAAAAAAAAAAAAAAECAwUEEAABAwIEBAUFAQEAAAAAAAABAgARIQMxQVESgRORImGxBEPRwaHw4RQykhEBAAMBAAAAAAAAAAAAAAAAAAERIRL/wAARCAAcADADASIAAhEAAxEA/9oADAMBAAIRAxEAPwDgtiEKSVKANMAQBMxFKPgNggROOYKqdYodGt2Jp2xl+TL3FkHLq+V09wMFG0QhWGMnLjFR5Osj1V1ASB3ITJggGI1kGmjS/wAtuCNohjbtoWrkW1GRhGERIIJ1zB4OrsKFu7zVA7koTukCsdACI1lr7wNxKZEkYHwgYRQgsNbA3hagTSYEVGtQRwahaoShaNyUABUTITXSZ+HMhBs3d07xCcRCiK/V0CQr3FcSTHQhlkrIe3MU85aksE+4f+iA8E2dtOyPCJ83C5q9X7zV6taFw2VYiPt8vNR9Qj/FsUz3/px+arV5b1lU7lUyydaT/9k=';

export interface AppHeaderProps {
  /** The route's content. Its `PageLayout` claims the same top row and sets the band's height. */
  children: ReactNode;
}

/**
 * The artwork band above every page, and the two-row frame it shares with the route's content.
 *
 * Chrome rather than a kit component, and the frame is the reason: `AppRoot` renders whatever the router hands it, so it cannot pass the band's height down, and `PageLayout` cannot report upward.
 * The two meet in CSS instead: the page joins this grid through `display: contents`, takes the `hero` row to overlay the band's lower edge, and declares which height it wants through `data-page-layout-*`, which the rules here read back.
 * Keeping the band and the frame in one file keeps both halves of that contract in one place;
 * the band element then stays mounted across navigations, so a height change animates instead of cutting.
 *
 * The artwork itself is a three-layer stack: an inlined blurred frame that costs no request, the sharp poster photograph over it, and the looping video fading in on top once it actually plays.
 * The video only mounts client-side after `prefers-reduced-motion` says motion is welcome, so reduced-motion visitors get the poster and never download the loop.
 * It also waits for the band to approach the viewport before loading the loop.
 * Once playing, the same video stays mounted and pauses outside the viewport or in a hidden tab, retaining its frame and buffer.
 * The `motion` cookie, `AppFooter`'s switch, overrides that OS hint for this site alone, live in both directions.
 */
export function AppHeader({ children }: AppHeaderProps) {
  const bandRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoReady, setVideoReady] = useState(false);
  const motionOk = useMotionAllowed();
  const bandShown = useShown(bandRef);
  const mountVideo = useVideoRequested(bandRef, motionOk, bandShown);
  const frameRef = useRef<HTMLDivElement>(null);
  const mediaRef = useRef<HTMLDivElement>(null);
  useFrameLeft(frameRef);
  useBandMotion(frameRef, bandRef, mediaRef, motionOk);

  if (!motionOk && videoReady) {
    setVideoReady(false);
  }

  // The video may already be playing (or fully buffered) before this render attaches `onPlaying`.
  useEffect(() => {
    if (!mountVideo) {
      return;
    }
    const video = videoRef.current;
    if (video) {
      setVideoReady((ready) => ready || (!video.paused && video.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA));
    }
  }, [mountVideo]);

  useEffect(() => {
    const video = videoRef.current;
    const band = bandRef.current;
    if (!mountVideo || !video || !band) {
      return undefined;
    }
    const bounds = band.getBoundingClientRect();
    let intersects = bounds.width > 0 && bounds.height > 0 && bounds.bottom > 0 && bounds.top < window.innerHeight;
    const refresh = () => {
      if (!bandShown || !intersects || document.visibilityState === 'hidden') {
        video.pause();
      } else if (video.paused) {
        /* A browser may refuse autoplay; the existing poster remains available. */
        void video.play().catch(() => {});
      }
    };
    const observer =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(([entry]) => {
            intersects = entry.isIntersecting;
            refresh();
          });
    observer?.observe(band);
    document.addEventListener('visibilitychange', refresh);
    refresh();
    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', refresh);
      video.pause();
    };
  }, [mountVideo, bandShown]);

  return (
    <div ref={frameRef} className={styles.frame} data-app-frame>
      {/* Artwork and site navigation, not the banner: the page's own header is that landmark (see PageLayout). */}
      <div ref={bandRef} className={styles.band} data-app-band>
        <div ref={mediaRef} className={styles.bandMedia}>
          <img alt="" aria-hidden className={styles.bandPlaceholder} src={bandPlaceholder} />
          {/* The page's largest paint: React's server render preloads it ahead of the stylesheets, at this priority. */}
          <img alt="" aria-hidden className={styles.bandPoster} src={bandPoster} fetchPriority="high" />
          {mountVideo && (
            <video
              ref={videoRef}
              className={styles.bandVideo}
              data-ready={videoReady || undefined}
              onPlaying={() => setVideoReady(true)}
              src={bandVideo}
              autoPlay
              muted
              loop
              playsInline
              aria-hidden
              tabIndex={-1}
            />
          )}
        </div>
        <SiteNavigation />
      </div>
      {children}
    </div>
  );
}

/* Keep a requested video mounted even when it leaves before its first playing event. */
function useVideoRequested(ref: RefObject<HTMLElement | null>, motionOk: boolean, shown: boolean) {
  const [requested, setRequested] = useState(false);
  if (!motionOk && requested) {
    setRequested(false);
  } else if (motionOk && shown && !requested && typeof IntersectionObserver === 'undefined') {
    setRequested(true);
  }
  useEffect(() => {
    const element = ref.current;
    if (!motionOk || !shown || requested || !element) {
      return undefined;
    }
    if (typeof IntersectionObserver === 'undefined') {
      return undefined;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setRequested(true);
        }
      },
      { rootMargin: '200px' }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [motionOk, ref, requested, shown]);
  return motionOk && requested;
}

/* Publishes the frame's distance from the window's left edge as `--app-frame-left`, for the immersive band to bleed back to the edge. */
function useFrameLeft(frameRef: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || typeof ResizeObserver === 'undefined') {
      return undefined;
    }
    let published = '';
    const measure = () => {
      const left = `${frame.getBoundingClientRect().left + window.scrollX}px`;
      if (left !== published) {
        published = left;
        frame.style.setProperty('--app-frame-left', left);
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(document.documentElement);
    observer.observe(frame);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [frameRef]);
}

/* Whether the element has a box: `display: none` reports an empty one, and showing it again reports its size. */
function useShown(ref: RefObject<HTMLElement | null>): boolean {
  const [shown, setShown] = useState(false);
  const noObserver = useSyncExternalStore(
    noSubscription,
    () => typeof ResizeObserver === 'undefined',
    () => false
  );
  useEffect(() => {
    const element = ref.current;
    if (!element) {
      return undefined;
    }
    if (typeof ResizeObserver === 'undefined') {
      return undefined;
    }
    const observer = new ResizeObserver(([entry]) => {
      setShown(entry.contentRect.width > 0 && entry.contentRect.height > 0);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return shown || noObserver;
}

const noSubscription = () => () => undefined;
