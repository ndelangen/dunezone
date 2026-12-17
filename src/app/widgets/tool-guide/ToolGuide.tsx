import { Anchor, Box, Group, Stack, Text, VisuallyHidden } from '@mantine/core';
import { Link } from '@tanstack/react-router';
import type { LinkProps } from '@tanstack/react-router';
import { Section } from '@ui/block/Section';
import { ExternalLink } from 'lucide-react';

type Guide = Readonly<{
  title: string;
  instructions: string;
  example: string;
  links: readonly { label: string; link: LinkProps }[];
}>;

/**
 * The same guide fills the screen before the browser starts and sits below the setup controls afterwards.
 * A new tab keeps the player's game in place, so there's no point preloading its destination here.
 */
export function ToolGuide({ guide, fullscreen = false }: Readonly<{ guide: Guide; fullscreen?: boolean }>) {
  const section = (
    <Stack maw="38rem" w="100%" mx="auto" py="md">
      <Section title={guide.title} eyebrow={fullscreen ? 'Dune Zone tools' : undefined}>
        <Text>{guide.instructions}</Text>
        <Section title="Example">
          <Text>{guide.example}</Text>
        </Section>
        <Group gap="md">
          {guide.links.map(({ label, link }) => (
            <Anchor
              key={label}
              underline="always"
              renderRoot={(props) => <Link {...props} {...link} target="_blank" rel="noopener" preload={false} />}
            >
              {label} <ExternalLink size={14} aria-hidden />
              <VisuallyHidden component="span"> Opens in a new tab</VisuallyHidden>
            </Anchor>
          ))}
        </Group>
        <noscript>Enable JavaScript to use the controls.</noscript>
      </Section>
    </Stack>
  );

  /* The fullscreen page locks document scrolling, so even a short landscape phone needs its own scroll area. */
  return fullscreen ? (
    <Box h="100%" p="lg" style={{ overflowY: 'auto' }}>
      {section}
    </Box>
  ) : (
    section
  );
}
