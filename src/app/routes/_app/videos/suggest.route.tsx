import { Checkbox, Group, Radio, Select, Stack, Text, Textarea, TextInput } from '@mantine/core';
import { createFileRoute, Link } from '@tanstack/react-router';
import { Notice } from '@ui/block/Notice';
import { PageTitle } from '@ui/block/PageTitle';
import { Breadcrumb } from '@ui/content/Breadcrumb';
import { formatStableDate } from '@ui/content/dates';
import { Eyebrow } from '@ui/content/Eyebrow';
import { HelpMark } from '@ui/content/HelpMark';
import { ControlBlock } from '@ui/control/ControlBlock';
import { LabeledAction } from '@ui/control/LabeledAction';
import { PageLayout } from '@ui/layout/PageLayout';
import { Surface } from '@ui/surface';
import { ArrowRight, Link as LinkIcon, Send } from 'lucide-react';
import { useState } from 'react';

import styles from './suggest.module.css';
import { VideoRow } from './videoParts';
import { CATEGORIES, videoBySlug } from './videos';
import type { VideoCategory } from './videos';

/*
 * PROTOTYPE (design round two, 2026-12-30): posting a video.
 * Anyone signed in posts a link and it shows at once, marked until an admin has looked (Norbert, 2026-12-30).
 * The language and the recording date are read from the source and can be corrected here; nothing is sent anywhere.
 * The link field starts filled with a real video so the design shows what a pasted link turns into.
 */

export const Route = createFileRoute('/_app/videos/suggest')({
  component: SuggestPage,
});

const PASTED = videoBySlug('IF-YAIOuNUk');
const PASTED_LINK = `https://www.youtube.com/watch?v=${PASTED.slug}`;
const LANGUAGES = ['English', 'German', 'French', 'Spanish', 'Italian', 'Polish', 'Dutch', 'Another language'];

function SuggestPage() {
  const [link, setLink] = useState(PASTED_LINK);
  const [category, setCategory] = useState<VideoCategory>('play');
  const [language, setLanguage] = useState(PASTED.language);
  const [posted, setPosted] = useState(false);
  return (
    <PageLayout>
      <PageLayout.Header size="compact">
        <PageTitle
          title="Post a video"
          breadcrumb={<Breadcrumb to="/videos">Videos</Breadcrumb>}
          lede="Your own video or someone else's. It shows on Dune Zone right away, and an admin will review it."
        />
      </PageLayout.Header>
      <PageLayout.Content>
        <Surface as="section" aria-label="Post a video" padding="xl" className={styles.narrow}>
          <Stack gap="lg">
            <ControlBlock
              title="Link to the video"
              description="A YouTube or Twitch address."
              input={(field) => (
                <TextInput
                  {...field}
                  placeholder="https://www.youtube.com/watch?v=…"
                  leftSection={<LinkIcon size={16} aria-hidden />}
                  value={link}
                  onChange={(event) => setLink(event.currentTarget.value)}
                />
              )}
            />
            {link.trim() === '' ? null : (
              <Stack gap="xs">
                <Eyebrow tone="accent">We found this video</Eyebrow>
                <VideoRow video={PASTED} plain summary={false} mark={false} />
              </Stack>
            )}
            <ControlBlock
              title="What kind of video is it?"
              input={
                <Radio.Group
                  aria-label="What kind of video is it?"
                  value={category}
                  onChange={(next) => setCategory(next as VideoCategory)}
                >
                  <Stack gap="xs">
                    {CATEGORIES.map((entry) => (
                      <Radio
                        key={entry.id}
                        value={entry.id}
                        color="selected"
                        label={
                          <Group gap={6} wrap="nowrap">
                            {entry.one}
                            <HelpMark text={entry.about} />
                          </Group>
                        }
                      />
                    ))}
                  </Stack>
                </Radio.Group>
              }
            />
            <div className={styles.pair}>
              <ControlBlock
                title="Language spoken"
                description={'Detected from the video.\nChange it if it is wrong.'}
                input={(field) => (
                  <Select
                    {...field}
                    data={LANGUAGES}
                    value={language}
                    onChange={(value) => setLanguage(value ?? PASTED.language)}
                    allowDeselect={false}
                  />
                )}
              />
              <ControlBlock
                title="Recorded on"
                description={'Taken from the video.\nChange it if it was recorded earlier.'}
                input={(field) => <TextInput {...field} defaultValue={formatStableDate(PASTED.recorded)} />}
              />
            </div>
            <ControlBlock
              title="Ruleset (optional)"
              description={'The rules the video teaches,\nor the table plays by.'}
              input={(field) => (
                <Select
                  {...field}
                  placeholder="Not sure"
                  data={['GF9', 'Dreamrules', 'KISS', 'Another Ruleset']}
                  clearable
                />
              )}
            />
            <ControlBlock
              title="Factions (optional)"
              description={'The factions the video is about,\nor the ones at its table.'}
              input={
                <Checkbox.Group aria-label="Factions">
                  <Group gap="md">
                    {['Atreides', 'Harkonnen', 'Emperor', 'Spacing Guild', 'Fremen', 'Bene Gesserit'].map((name) => (
                      <Checkbox key={name} value={name} label={name} color="selected" />
                    ))}
                  </Group>
                </Checkbox.Group>
              }
            />
            <ControlBlock
              title="Anything the admins should know? (optional)"
              input={(field) => (
                <Textarea
                  {...field}
                  placeholder="Why it belongs here, or where the good part starts."
                  autosize
                  minRows={2}
                />
              )}
            />
            {posted ? (
              <Notice
                tone="positive"
                title="Posted"
                action={
                  <LabeledAction
                    icon={<ArrowRight size={16} />}
                    renderRoot={(props) => <Link {...props} to="/videos/watch" search={{ v: PASTED.slug }} />}
                  >
                    See it
                  </LabeledAction>
                }
              >
                It shows on Dune Zone now. An admin will review it.
              </Notice>
            ) : (
              <Group>
                <LabeledAction emphasis="strong" icon={<Send size={16} />} onClick={() => setPosted(true)}>
                  Post video
                </LabeledAction>
                <Text size="sm" c="dimmed">
                  Others can add to these details later.
                </Text>
              </Group>
            )}
          </Stack>
        </Surface>
      </PageLayout.Content>
    </PageLayout>
  );
}
