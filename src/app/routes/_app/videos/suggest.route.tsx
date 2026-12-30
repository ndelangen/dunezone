import { Checkbox, Group, NumberInput, Radio, Select, Stack, Text, Textarea, TextInput } from '@mantine/core';
import {
  VIDEO_FACTIONS,
  VIDEO_LANGUAGES,
  VIDEO_NOTE_MAX,
  VIDEO_RULESETS,
  VIDEO_TITLE_MAX,
  guessVideoLanguage,
  parseVideoLink,
} from '@shared/videos/videos';
import type { VideoCategory, VideoLink } from '@shared/videos/videos';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { Notice } from '@ui/block/Notice';
import { PageTitle } from '@ui/block/PageTitle';
import { Breadcrumb } from '@ui/content/Breadcrumb';
import { HelpMark } from '@ui/content/HelpMark';
import { Pending } from '@ui/content/Pending';
import { ControlBlock } from '@ui/control/ControlBlock';
import { LabeledAction } from '@ui/control/LabeledAction';
import { PageLayout } from '@ui/layout/PageLayout';
import { Surface } from '@ui/surface';
import { Link as LinkIcon, Send } from 'lucide-react';
import { useEffect, useState } from 'react';

import { lookUpYouTubeVideo, usePostVideo, videoRefusal } from '@db/videos';
import { useViewerUserId } from '@app/db/viewerAccess';
import { pageHead } from '@app/routes/pageTitle';

import styles from './suggest.module.css';
import { CATEGORIES } from './videos';

/*
 * Posting a video.
 * Anyone signed in posts a link and it shows at once, marked until an admin has looked (Norbert, 2026-12-30).
 * A YouTube link fills in its own title and channel; a Twitch recording, or a video YouTube will not describe, asks for both.
 */

export const Route = createFileRoute('/_app/videos/suggest')({
  head: () => pageHead('Post a video', { noindex: true }),
  component: SuggestPage,
});

type Found = Readonly<{ title: string; channel: string }>;
/* What is known about the pasted link: nothing yet, being looked up, found, or to be typed by hand. */
type Lookup = { state: 'idle' | 'looking' | 'manual' } | { state: 'found'; found: Found };

/*
 * Looks a YouTube link up once it reads as one.
 * The answer is kept with the id it answers, so a later link never shows an earlier one's title.
 */
function useLookup(link: VideoLink | null): Lookup {
  const [answer, setAnswer] = useState<{ sourceId: string; found: Found | null } | null>(null);
  const youtubeId = link?.source === 'youtube' ? link.sourceId : null;
  useEffect(() => {
    if (youtubeId === null) {
      return;
    }
    let current = true;
    void lookUpYouTubeVideo(youtubeId)
      .catch(() => null)
      .then((found) => {
        if (current) {
          setAnswer({ sourceId: youtubeId, found });
        }
      });
    return () => {
      current = false;
    };
  }, [youtubeId]);
  if (link === null) {
    return { state: 'idle' };
  }
  if (youtubeId === null) {
    return { state: 'manual' };
  }
  if (answer?.sourceId !== youtubeId) {
    return { state: 'looking' };
  }
  return answer.found ? { state: 'found', found: answer.found } : { state: 'manual' };
}

function SuggestPage() {
  const navigate = useNavigate();
  const signedIn = useViewerUserId() != null;
  const post = usePostVideo();
  const [link, setLink] = useState('');
  const [title, setTitle] = useState('');
  const [channel, setChannel] = useState('');
  const [category, setCategory] = useState<VideoCategory>('play');
  /* Null until the poster picks one: until then the language is guessed from the title and channel. */
  const [chosenLanguage, setLanguage] = useState<string | null>(null);
  const [recordedOn, setRecordedOn] = useState('');
  const [minutes, setMinutes] = useState<number | string>('');
  const [ruleset, setRuleset] = useState<string | null>(null);
  const [factions, setFactions] = useState<string[]>([]);
  const [summary, setSummary] = useState('');
  const [refusal, setRefusal] = useState<string | null>(null);

  const parsed = parseVideoLink(link);
  const lookup = useLookup(parsed);
  const named = lookup.state === 'found' ? lookup.found : { title: title.trim(), channel: channel.trim() };
  const language = chosenLanguage ?? guessVideoLanguage(`${named.title} ${named.channel}`);
  const unreadable = link.trim() !== '' && parsed === null;
  const blocked = (() => {
    if (!signedIn) {
      return 'Sign in to post a video';
    }
    if (parsed === null) {
      return 'Paste a YouTube or Twitch link first';
    }
    if (lookup.state === 'looking') {
      return 'Looking the video up';
    }
    return named.title === '' || named.channel === '' ? 'Give the video its title and channel' : undefined;
  })();

  const send = () => {
    setRefusal(null);
    post.mutate(
      {
        link,
        ...named,
        category,
        language,
        recordedOn: recordedOn === '' ? null : recordedOn,
        minutes: typeof minutes === 'number' ? minutes : null,
        rulesets: ruleset ? [ruleset] : [],
        factions,
        summary,
      },
      {
        onSuccess: ({ sourceId }) => void navigate({ to: '/videos/watch', search: { v: sourceId } }),
        onError: (error) => setRefusal(videoRefusal(error)),
      }
    );
  };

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
              description={'A YouTube video, or a Twitch recording\n(twitch.tv/videos/…).'}
              warning={unreadable ? 'That is not a YouTube video or a Twitch recording.' : undefined}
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
            {lookup.state === 'looking' ? <Pending>Looking the video up</Pending> : null}
            {lookup.state === 'found' ? (
              <Notice tone="positive" title={lookup.found.title}>
                {`By ${lookup.found.channel} on YouTube.`}
              </Notice>
            ) : null}
            {lookup.state === 'manual' ? (
              <div className={styles.pair}>
                <ControlBlock
                  title="Title"
                  description="As it reads at its source."
                  input={(field) => (
                    <TextInput
                      {...field}
                      maxLength={VIDEO_TITLE_MAX}
                      value={title}
                      onChange={(event) => setTitle(event.currentTarget.value)}
                    />
                  )}
                />
                <ControlBlock
                  title="Channel"
                  description="Who made the video."
                  input={(field) => (
                    <TextInput
                      {...field}
                      maxLength={VIDEO_TITLE_MAX}
                      value={channel}
                      onChange={(event) => setChannel(event.currentTarget.value)}
                    />
                  )}
                />
              </div>
            ) : null}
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
                description={'Guessed from the title.\nChange it if it is wrong; viewers can correct it later.'}
                input={(field) => (
                  <Select
                    {...field}
                    data={[...VIDEO_LANGUAGES]}
                    value={language}
                    onChange={setLanguage}
                    allowDeselect={false}
                  />
                )}
              />
              <ControlBlock
                title="Recorded on (optional)"
                description="The day it was recorded or published."
                input={(field) => (
                  <TextInput
                    {...field}
                    type="date"
                    value={recordedOn}
                    onChange={(event) => setRecordedOn(event.currentTarget.value)}
                  />
                )}
              />
            </div>
            <div className={styles.pair}>
              <ControlBlock
                title="Length in minutes (optional)"
                input={(field) => (
                  <NumberInput
                    {...field}
                    min={1}
                    max={24 * 60 - 1}
                    allowDecimal={false}
                    value={minutes}
                    onChange={setMinutes}
                  />
                )}
              />
              <ControlBlock
                title="Ruleset (optional)"
                description={'The rules the video teaches,\nor the table plays by.'}
                input={(field) => (
                  <Select
                    {...field}
                    placeholder="Not sure"
                    data={[...VIDEO_RULESETS]}
                    value={ruleset}
                    onChange={setRuleset}
                    clearable
                  />
                )}
              />
            </div>
            <ControlBlock
              title="Factions (optional)"
              description={'The factions the video is about,\nor the ones at its table.'}
              input={
                <Checkbox.Group aria-label="Factions" value={factions} onChange={setFactions}>
                  <Group gap="md">
                    {VIDEO_FACTIONS.map((name) => (
                      <Checkbox key={name} value={name} label={name} color="selected" />
                    ))}
                  </Group>
                </Checkbox.Group>
              }
            />
            <ControlBlock
              title="What is it about? (optional)"
              description="One or two sentences, shown with the video."
              input={(field) => (
                <Textarea
                  {...field}
                  maxLength={VIDEO_NOTE_MAX}
                  autosize
                  minRows={2}
                  value={summary}
                  onChange={(event) => setSummary(event.currentTarget.value)}
                />
              )}
            />
            {refusal ? <Notice tone="caution">{refusal}</Notice> : null}
            <Group>
              <LabeledAction
                emphasis="strong"
                icon={<Send size={16} />}
                disabledReason={blocked}
                busy={post.isPending}
                onClick={send}
              >
                Post video
              </LabeledAction>
              <Text size="sm" c="dimmed">
                Others can add to these details later.
              </Text>
            </Group>
          </Stack>
        </Surface>
      </PageLayout.Content>
    </PageLayout>
  );
}
