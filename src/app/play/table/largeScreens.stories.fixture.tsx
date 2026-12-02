import { Anchor, SimpleGrid, Stack, Text } from '@mantine/core';
import { CanvasScale } from '@ui/layout/CanvasScale';
import { useEffect, useRef, useState } from 'react';

/** A screen a preview stands for: its name and its window in CSS pixels. */
export type Screen = Readonly<{ name: string; width: number; height: number }>;

/* The monitors the interface has to grow for. */
export const SCREENS = {
  fullHd: { name: 'Full HD', width: 1920, height: 1080 },
  qhd: { name: 'QHD', width: 2560, height: 1440 },
  uhd: { name: '4K', width: 3840, height: 2160 },
} satisfies Record<string, Screen>;

/* Today's size first, then the ladders under review, each with the name the thread calls it by. */
const LADDERS = [
  { ladder: 'today', name: 'Today' },
  { ladder: 'a', name: 'A Gentle' },
  { ladder: 'b', name: 'B Keep proportion (the product)' },
  { ladder: 'c', name: 'C Two big steps' },
  { ladder: 'd', name: 'D Fine steps' },
] as const;

/** A story's own page at a ladder, with motion on as the table's stories pin it. */
function storyUrl(storyId: string, ladder: string) {
  return `iframe.html?id=${storyId}&viewMode=story&globals=motion:on;playUiLadder:${ladder}`;
}

/* The step the framed story is drawn at, read from its own document, so the caption says what the ladder did and not what a table here expects. */
function useFramedScale() {
  const frame = useRef<HTMLIFrameElement>(null);
  const [scale, setScale] = useState<string | null>(null);
  useEffect(() => {
    const read = () => {
      const root = frame.current?.contentDocument?.documentElement;
      /* The mark arrives with the story, after the frame's document has loaded. */
      if (root && 'playUi' in root.dataset) {
        setScale(getComputedStyle(root).getPropertyValue('--play-ui-step').trim() || null);
      }
    };
    const timer = window.setInterval(read, 500);
    return () => window.clearInterval(timer);
  }, []);
  return { frame, scale };
}

/**
 * Another story drawn at a screen's real window size and scaled down to the width it is given.
 * The framed story runs in a window of that size, so its media queries answer as they would on that screen, and what shows is how much of the screen the interface takes.
 * The preview takes no pointer;
 * the caption's link opens the same story in a tab of its own.
 */
function ScreenPreview({
  screen,
  storyId,
  ladder,
  name,
}: Readonly<{ screen: Screen; storyId: string; ladder: string; name: string }>) {
  const { frame, scale } = useFramedScale();
  const src = storyUrl(storyId, ladder);
  return (
    <Stack gap="xs">
      <Text size="lg" fw={700}>
        {name}: {scale ? `×${scale}` : 'loading'}
      </Text>
      <CanvasScale canvasWidth={screen.width} canvasHeight={screen.height} rounded>
        <iframe
          ref={frame}
          src={src}
          title={`${name} on ${screen.name}`}
          width={screen.width}
          height={screen.height}
          style={{ border: 0, display: 'block' }}
        />
      </CanvasScale>
      <Anchor href={src} target="_blank" rel="noreferrer" size="sm">
        Open on its own
      </Anchor>
    </Stack>
  );
}

/** One story on one screen, today and at each ladder, every preview at the same drawn width, so the difference between ladders is all that changes. */
export function LargeScreens({ storyId, screen }: Readonly<{ storyId: string; screen: Screen }>) {
  return (
    <Stack gap="md" p="lg">
      <Text size="sm" c="dimmed">
        {screen.name}, {screen.width} × {screen.height}
      </Text>
      <SimpleGrid cols={2} spacing="lg" verticalSpacing="xl">
        {LADDERS.map(({ ladder, name }) => (
          <ScreenPreview key={ladder} screen={screen} storyId={storyId} ladder={ladder} name={name} />
        ))}
      </SimpleGrid>
    </Stack>
  );
}
