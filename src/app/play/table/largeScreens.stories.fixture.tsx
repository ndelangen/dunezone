import { Anchor, SimpleGrid, Stack, Text } from '@mantine/core';
import { CanvasScale } from '@ui/layout/CanvasScale';
import { useEffect, useRef, useState } from 'react';

/** A screen a preview stands for: its name and its window in CSS pixels. */
type Screen = Readonly<{ name: string; width: number; height: number }>;

/* The laptop the interface was sized on, then the monitors it has to grow for. */
const SCREENS: readonly Screen[] = [
  { name: 'MacBook', width: 1512, height: 945 },
  { name: 'Full HD', width: 1920, height: 1080 },
  { name: 'QHD', width: 2560, height: 1440 },
  { name: '4K', width: 3840, height: 2160 },
];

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
        setScale(getComputedStyle(root).getPropertyValue('--play-ui-scale').trim() || null);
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
function ScreenPreview({ screen, storyId, ladder }: Readonly<{ screen: Screen; storyId: string; ladder: string }>) {
  const { frame, scale } = useFramedScale();
  const src = storyUrl(storyId, ladder);
  return (
    <Stack gap="xs">
      <CanvasScale canvasWidth={screen.width} canvasHeight={screen.height} rounded>
        <iframe
          ref={frame}
          src={src}
          title={`${screen.name}, ${screen.width} by ${screen.height}`}
          width={screen.width}
          height={screen.height}
          style={{ border: 0, display: 'block' }}
        />
      </CanvasScale>
      <Text size="sm">
        {screen.name}: {screen.width} × {screen.height}, {scale ? `step ${scale}` : 'loading'}.{' '}
        <Anchor href={src} target="_blank" rel="noreferrer" inherit>
          Open on its own
        </Anchor>
      </Text>
    </Stack>
  );
}

/** One story at one ladder on each screen, every preview at the same drawn width, so the Panel's share of each screen can be compared. */
export function LargeScreens({ storyId, ladder }: Readonly<{ storyId: string; ladder: string }>) {
  return (
    <SimpleGrid cols={2} spacing="lg" verticalSpacing="lg" p="lg">
      {SCREENS.map((screen) => (
        <ScreenPreview key={screen.name} screen={screen} storyId={storyId} ladder={ladder} />
      ))}
    </SimpleGrid>
  );
}
