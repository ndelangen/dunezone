import { Checkbox, Group, Radio, Select, Stack, Text, Textarea, TextInput } from '@mantine/core';
import { createFileRoute } from '@tanstack/react-router';
import { PageTitle } from '@ui/block/PageTitle';
import { Breadcrumb } from '@ui/content/Breadcrumb';
import { Eyebrow } from '@ui/content/Eyebrow';
import { HelpMark } from '@ui/content/HelpMark';
import { LabeledAction } from '@ui/control/LabeledAction';
import { AsymmetricSplitLayout } from '@ui/layout/AsymmetricSplitLayout';
import { PageLayout } from '@ui/layout/PageLayout';
import { Surface } from '@ui/surface';
import { Card } from '@ui/surface/Card';
import { CircleCheck, Link as LinkIcon, Send } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';

import styles from './suggest.module.css';
import { VideoRow, VideoTile } from './videoParts';
import { CATEGORIES, videoBySlug } from './videos';
import type { Video, VideoCategory } from './videos';

/*
 * PROTOTYPE (design round, 2026-12-30): three designs of suggesting a video, picked with `?variant=`.
 * They assume the proposal that anyone signed in may suggest a video and it shows once an admin has approved it; nothing is sent anywhere.
 * The link field starts filled with a real video so the designs show what a pasted link turns into.
 */

const VARIANTS = ['link', 'details', 'preview'] as const;
type Variant = (typeof VARIANTS)[number];

export const Route = createFileRoute('/_app/videos/suggest')({
  validateSearch: (search: Record<string, unknown>): { variant?: Variant } => {
    const variant = VARIANTS.find((name) => name === search.variant);
    return variant ? { variant } : {};
  },
  component: SuggestPage,
});

const PASTED = videoBySlug('hiofWvad3vQ');
const PASTED_LINK = `https://www.youtube.com/watch?v=${PASTED.slug}`;

const LAYOUTS: Record<Variant, () => ReactNode> = {
  link: LinkOnly,
  details: WithDetails,
  preview: WithPreview,
};

function SuggestPage() {
  const { variant = 'link' } = Route.useSearch();
  const Layout = LAYOUTS[variant];
  return (
    <PageLayout>
      <PageLayout.Header size="compact">
        <PageTitle
          title="Suggest a video"
          breadcrumb={<Breadcrumb to="/videos">Videos</Breadcrumb>}
          lede="Your own video or someone else's. It shows on Dune Zone once we have looked at it."
        />
      </PageLayout.Header>
      <PageLayout.Content>
        <Layout />
      </PageLayout.Content>
    </PageLayout>
  );
}

function LinkField({ value, onChange }: Readonly<{ value: string; onChange: (value: string) => void }>) {
  return (
    <TextInput
      label="Link to the video"
      description="A YouTube or Twitch address."
      placeholder="https://www.youtube.com/watch?v=…"
      leftSection={<LinkIcon size={16} aria-hidden />}
      value={value}
      onChange={(event) => onChange(event.currentTarget.value)}
    />
  );
}

function CategoryChoice({
  value,
  onChange,
}: Readonly<{ value: VideoCategory; onChange: (value: VideoCategory) => void }>) {
  return (
    <Radio.Group label="What kind of video is it?" value={value} onChange={(next) => onChange(next as VideoCategory)}>
      <Stack gap="xs" pt="xs">
        {CATEGORIES.map((category) => (
          <Radio
            key={category.id}
            value={category.id}
            color="selected"
            label={
              <Group gap={6} wrap="nowrap">
                {category.one}
                <HelpMark text={category.about} />
              </Group>
            }
          />
        ))}
      </Stack>
    </Radio.Group>
  );
}

function SendButton({ sent, onSend }: Readonly<{ sent: boolean; onSend: () => void }>) {
  return sent ? (
    <Group gap="xs">
      <CircleCheck size={18} aria-hidden />
      <Text fw={700}>Thank you. We will take a look.</Text>
    </Group>
  ) : (
    <Group>
      <LabeledAction emphasis="strong" icon={<Send size={16} />} onClick={onSend}>
        Send suggestion
      </LabeledAction>
    </Group>
  );
}

/* What the pasted link turned out to be, so the reader can see it is the right video before sending. */
function Found({ video }: Readonly<{ video: Video }>) {
  return (
    <Stack gap="xs">
      <Eyebrow tone="accent">We found this video</Eyebrow>
      <VideoRow video={video} plain summary={false} mark={false} />
    </Stack>
  );
}

/**
 * A: Only the link.
 * One field. The video is looked up and shown, and sending it is all there is; the category and the rest are ours to fill in when we approve it.
 * The lowest effort for the person suggesting, the most work for the people approving.
 */
function LinkOnly() {
  const [link, setLink] = useState(PASTED_LINK);
  const [sent, setSent] = useState(false);
  return (
    <Surface as="section" aria-label="Suggest a video" padding="xl" className={styles.narrow}>
      <Stack gap="lg">
        <LinkField value={link} onChange={setLink} />
        {link.trim() === '' ? null : <Found video={PASTED} />}
        <SendButton sent={sent} onSend={() => setSent(true)} />
      </Stack>
    </Surface>
  );
}

/**
 * B: The link and what it is.
 * The link, then the category, and for those who know them the Ruleset, the factions and a note, all optional but the category.
 * The person suggesting does the sorting, so approving is one look.
 */
function WithDetails() {
  const [link, setLink] = useState(PASTED_LINK);
  const [category, setCategory] = useState<VideoCategory>('analysis');
  const [sent, setSent] = useState(false);
  return (
    <Surface as="section" aria-label="Suggest a video" padding="xl" className={styles.narrow}>
      <Stack gap="lg">
        <LinkField value={link} onChange={setLink} />
        {link.trim() === '' ? null : <Found video={PASTED} />}
        <CategoryChoice value={category} onChange={setCategory} />
        <Select
          label="Ruleset (optional)"
          description="The rules the video teaches or the table plays by."
          placeholder="Not sure"
          data={['GF9', 'Dreamrules', 'KISS', 'Another Ruleset']}
          clearable
        />
        {category === 'play' ? (
          <Checkbox.Group label="Factions at the table (optional)">
            <Group gap="md" pt="xs">
              {['Atreides', 'Harkonnen', 'Emperor', 'Spacing Guild', 'Fremen', 'Bene Gesserit'].map((name) => (
                <Checkbox key={name} value={name} label={name} color="selected" />
              ))}
            </Group>
          </Checkbox.Group>
        ) : null}
        <Textarea
          label="Anything we should know? (optional)"
          placeholder="Why it belongs here, or where the good part starts."
          autosize
          minRows={2}
        />
        <SendButton sent={sent} onSend={() => setSent(true)} />
      </Stack>
    </Surface>
  );
}

/**
 * C: The form beside its result.
 * The same short form on the left, and on the right the tile exactly as it will show on the videos page, changing as the form is filled in.
 * The person suggesting sees what they are adding to the site.
 */
function WithPreview() {
  const [link, setLink] = useState(PASTED_LINK);
  const [category, setCategory] = useState<VideoCategory>('analysis');
  const [sent, setSent] = useState(false);
  return (
    <AsymmetricSplitLayout>
      <AsymmetricSplitLayout.Wide>
        <Surface as="section" aria-label="Suggest a video" padding="xl">
          <Stack gap="lg">
            <LinkField value={link} onChange={setLink} />
            <CategoryChoice value={category} onChange={setCategory} />
            <Textarea
              label="Anything we should know? (optional)"
              placeholder="Why it belongs here, or where the good part starts."
              autosize
              minRows={2}
            />
            <SendButton sent={sent} onSend={() => setSent(true)} />
          </Stack>
        </Surface>
      </AsymmetricSplitLayout.Wide>
      <AsymmetricSplitLayout.Narrow>
        <Stack gap="lg">
          <Stack gap="xs">
            <Eyebrow tone="accent">How it will look</Eyebrow>
            {link.trim() === '' ? (
              <Text c="dimmed">Paste a link to see the video here.</Text>
            ) : (
              <VideoTile video={{ ...PASTED, category }} detail />
            )}
          </Stack>
          <Card title="What happens next" padding="md">
            <Text size="sm" c="dimmed" lh={1.5}>
              We look at every suggestion before it shows. Videos about the Dune board game, in any language, are
              welcome.
            </Text>
          </Card>
        </Stack>
      </AsymmetricSplitLayout.Narrow>
    </AsymmetricSplitLayout>
  );
}
