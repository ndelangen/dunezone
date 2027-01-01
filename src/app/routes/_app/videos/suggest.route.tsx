import { Group, NumberInput, Radio, Select, Stack, Text, Textarea, TextInput } from '@mantine/core';
import { videoPageSearch } from '@shared/videos/videoPages';
import {
  PLAYERS_CATEGORY,
  VIDEO_LANGUAGES,
  VIDEO_NOTE_MAX,
  VIDEO_TITLE_MAX,
  guessVideoLanguage,
  parseVideoLink,
  videoPostSchema,
} from '@shared/videos/videos';
import type { VideoCategory, VideoLink } from '@shared/videos/videos';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { FormError } from '@ui/block/FormError';
import { Notice } from '@ui/block/Notice';
import { PageTitle } from '@ui/block/PageTitle';
import { Breadcrumb } from '@ui/content/Breadcrumb';
import { HelpMark } from '@ui/content/HelpMark';
import { Pending } from '@ui/content/Pending';
import { ControlBlock } from '@ui/control/ControlBlock';
import { LabeledAction } from '@ui/control/LabeledAction';
import { PickerField } from '@ui/control/PickerField';
import { PageLayout } from '@ui/layout/PageLayout';
import { Surface } from '@ui/surface';
import { Link as LinkIcon, Send } from 'lucide-react';
import { useEffect, useReducer, useState } from 'react';

import { lookUpYouTubeVideo, usePostVideo, videoRefusal } from '@db/videos';
import { useViewerUserId } from '@app/db/viewerAccess';
import { FactionsPicker } from '@app/pickers/FactionsPicker';
import { PlayersPicker } from '@app/pickers/PlayersPicker';
import { RulesetsPicker } from '@app/pickers/RulesetsPicker';
import type { PickedTag } from '@app/pickers/tagPicks';
import { pageHead } from '@app/routes/pageTitle';
import { CATEGORIES } from '@app/widgets/video/videoWords';

import styles from './suggest.module.css';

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

type Answer = { sourceId: string; found: Found | null } | null;

/* What an answer says about a YouTube id: still looking while it answers another id, else found or to be typed. */
function answered(answer: Answer, youtubeId: string): Lookup {
  if (answer?.sourceId !== youtubeId) {
    return { state: 'looking' };
  }
  return answer.found ? { state: 'found', found: answer.found } : { state: 'manual' };
}

/* The YouTube id to look up: none for another source, and none for a signed-out visitor, who types the fields in. */
function lookupId(link: VideoLink | null, signedIn: boolean): string | null {
  return signedIn && link?.source === 'youtube' ? link.sourceId : null;
}

/*
 * Looks a YouTube link up once it reads as one and the poster is signed in, since the lookup is theirs to spend.
 * The answer is kept with the id it answers, so a later link never shows an earlier one's title.
 */
function useLookup(link: VideoLink | null, signedIn: boolean): Lookup {
  const [answer, setAnswer] = useState<Answer>(null);
  const youtubeId = lookupId(link, signedIn);
  useEffect(() => {
    if (youtubeId === null) {
      return undefined;
    }
    let current = true;
    const keep = (found: Found | null) => (current ? setAnswer({ sourceId: youtubeId, found }) : undefined);
    void lookUpYouTubeVideo(youtubeId)
      .catch(() => null)
      .then(keep);
    return () => {
      current = false;
    };
  }, [youtubeId]);
  if (youtubeId !== null) {
    return answered(answer, youtubeId);
  }
  return { state: link === null ? 'idle' : 'manual' };
}

/* Everything the poster types or picks. */
type Draft = {
  link: string;
  title: string;
  channel: string;
  category: VideoCategory;
  /* Null until the poster picks one: until then the language is guessed from the title and channel. */
  language: string | null;
  recordedOn: string;
  minutes: number | string;
  rulesets: readonly PickedTag[];
  factions: readonly PickedTag[];
  players: readonly PickedTag[];
  summary: string;
};

const EMPTY_DRAFT: Draft = {
  link: '',
  title: '',
  channel: '',
  category: 'play',
  language: null,
  recordedOn: '',
  minutes: '',
  rulesets: [],
  factions: [],
  players: [],
  summary: '',
};

/* The form's state: the draft, and why the last try to post it was refused. */
type Posting = { draft: Draft; refusal: string | null };
type PostingEvent = { type: 'edited'; change: Partial<Draft> } | { type: 'sent' } | { type: 'refused'; why: string };

/* An edit or a new try forgets the last refusal: it was about the draft as it stood then. */
function posting(state: Posting, event: PostingEvent): Posting {
  switch (event.type) {
    case 'edited':
      return { draft: { ...state.draft, ...event.change }, refusal: null };
    case 'sent':
      return { ...state, refusal: null };
    case 'refused':
      return { ...state, refusal: event.why };
  }
  throw new Error('Unreachable');
}

type DraftFields = { draft: Draft; set: (change: Partial<Draft>) => void };

/* Why the post button is off, or nothing when the video can be posted: the page's own reasons, then the shared rules the backend also checks. */
function blockedReason(signedIn: boolean, linked: boolean, lookup: Lookup, args: ReturnType<typeof postArgs>) {
  const reasons: Array<[boolean, string]> = [
    [!signedIn, 'Sign in to post a video'],
    [!linked, 'Paste a YouTube or Twitch link first'],
    [lookup.state === 'looking', 'Looking the video up'],
  ];
  const own = reasons.find(([blocked]) => blocked)?.[1];
  return own ?? videoPostSchema.safeParse(args).error?.issues[0]?.message;
}

/* The draft as the server takes it. */
function postArgs(draft: Draft, named: Found, language: string) {
  return {
    link: draft.link,
    ...named,
    category: draft.category,
    language,
    recordedOn: draft.recordedOn === '' ? null : draft.recordedOn,
    minutes: draft.minutes === '' ? null : Number(draft.minutes),
    rulesets: draft.rulesets.map(({ id }) => id),
    factions: draft.factions.map(({ id }) => id),
    players: draft.category === PLAYERS_CATEGORY ? draft.players.map(({ id }) => id) : [],
    summary: draft.summary,
  };
}

/* The title and channel, typed by hand when the source could not be asked. */
function NameFields({ draft, set }: DraftFields) {
  return (
    <div className={styles.pair}>
      <ControlBlock
        title="Title"
        description="As it reads at its source."
        input={(field) => (
          <TextInput
            {...field}
            maxLength={VIDEO_TITLE_MAX}
            value={draft.title}
            onChange={(event) => set({ title: event.currentTarget.value })}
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
            value={draft.channel}
            onChange={(event) => set({ channel: event.currentTarget.value })}
          />
        )}
      />
    </div>
  );
}

/* What the lookup of the pasted link came to. */
function LookupResult({ lookup, draft, set }: DraftFields & { lookup: Lookup }) {
  switch (lookup.state) {
    case 'looking':
      return <Pending>Looking the video up</Pending>;
    case 'found':
      return <Notice tone="positive" title={lookup.found.title}>{`By ${lookup.found.channel} on YouTube.`}</Notice>;
    case 'manual':
      return <NameFields draft={draft} set={set} />;
    default:
      return null;
  }
}

function LinkField({ draft, set, unreadable }: DraftFields & { unreadable: boolean }) {
  return (
    <ControlBlock
      title="Link to the video"
      description={'A YouTube video, or a Twitch recording\n(twitch.tv/videos/…).'}
      warning={unreadable ? 'That is not a YouTube video or a Twitch recording.' : undefined}
      input={(field) => (
        <TextInput
          {...field}
          placeholder="https://www.youtube.com/watch?v=…"
          leftSection={<LinkIcon size={16} aria-hidden />}
          value={draft.link}
          onChange={(event) => set({ link: event.currentTarget.value })}
        />
      )}
    />
  );
}

function KindField({ draft, set }: DraftFields) {
  return (
    <ControlBlock
      title="What kind of video is it?"
      input={
        <Radio.Group
          aria-label="What kind of video is it?"
          value={draft.category}
          onChange={(next) => set({ category: next as VideoCategory })}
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
  );
}

function LanguageAndDate({ draft, set, language }: DraftFields & { language: string }) {
  return (
    <div className={styles.pair}>
      <ControlBlock
        title="Language spoken"
        description={'Guessed from the title.\nChange it if it is wrong; viewers can correct it later.'}
        input={(field) => (
          <Select
            {...field}
            data={[...VIDEO_LANGUAGES]}
            value={language}
            onChange={(next) => set({ language: next })}
            searchable
            nothingFoundMessage="No language matches."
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
            value={draft.recordedOn}
            onChange={(event) => set({ recordedOn: event.currentTarget.value })}
          />
        )}
      />
    </div>
  );
}

function LengthField({ draft, set }: DraftFields) {
  return (
    <ControlBlock
      title="Length in minutes (optional)"
      input={(field) => (
        <NumberInput
          {...field}
          min={1}
          max={24 * 60 - 1}
          allowDecimal={false}
          value={draft.minutes}
          onChange={(next) => set({ minutes: next })}
        />
      )}
    />
  );
}

/* What a picker field of several tags says and clears: the names picked so far, or an invitation. */
const pickedField = (picked: readonly PickedTag[], invitation: string, clear: () => void) => ({
  chosen: picked.length === 0 ? invitation : picked.map(({ name }) => name).join(', '),
  onClear: picked.length === 0 ? undefined : clear,
});

function TagFields({ draft, set }: DraftFields) {
  return (
    <div className={styles.pair}>
      <PickerField
        title="Rulesets (optional)"
        description={'The rules the video teaches,\nor the table plays by.'}
        chooseLabel="Choose Rulesets"
        clearLabel="Clear Rulesets"
        loadingLabel="Loading Rulesets"
        {...pickedField(draft.rulesets, 'Choose Rulesets', () => set({ rulesets: [] }))}
        picker={() => <RulesetsPicker picked={draft.rulesets} onChange={(rulesets) => set({ rulesets })} />}
      />
      <PickerField
        title="Factions (optional)"
        description={'The factions the video is about,\nor the ones at its table.'}
        chooseLabel="Choose factions"
        clearLabel="Clear factions"
        loadingLabel="Loading factions"
        {...pickedField(draft.factions, 'Choose factions', () => set({ factions: [] }))}
        picker={() => <FactionsPicker picked={draft.factions} onChange={(factions) => set({ factions })} />}
      />
    </div>
  );
}

/* Asked only for a game being played. */
function PlayersField({ draft, set }: DraftFields) {
  return (
    <PickerField
      title="Players (optional)"
      description={
        'The people at the table who have a Dune Zone profile.\nThe video shows on their profile once an admin has reviewed it.'
      }
      chooseLabel="Choose players"
      clearLabel="Clear players"
      loadingLabel="Loading players"
      {...pickedField(draft.players, 'Choose players', () => set({ players: [] }))}
      picker={() => <PlayersPicker picked={draft.players} onChange={(players) => set({ players })} />}
    />
  );
}

function SummaryField({ draft, set }: DraftFields) {
  return (
    <ControlBlock
      title="What is it about? (optional)"
      description="One or two sentences, shown with the video."
      input={(field) => (
        <Textarea
          {...field}
          maxLength={VIDEO_NOTE_MAX}
          autosize
          minRows={2}
          value={draft.summary}
          onChange={(event) => set({ summary: event.currentTarget.value })}
        />
      )}
    />
  );
}

function SuggestPage() {
  const navigate = useNavigate();
  const signedIn = useViewerUserId() != null;
  const post = usePostVideo();
  const [{ draft, refusal }, tell] = useReducer(posting, { draft: EMPTY_DRAFT, refusal: null });
  const set = (change: Partial<Draft>) => tell({ type: 'edited', change });

  const parsed = parseVideoLink(draft.link);
  const lookup = useLookup(parsed, signedIn);
  const named = lookup.state === 'found' ? lookup.found : { title: draft.title.trim(), channel: draft.channel.trim() };
  const language = draft.language ?? guessVideoLanguage(`${named.title} ${named.channel}`);

  const args = postArgs(draft, named, language);

  const send = () => {
    tell({ type: 'sent' });
    post.mutate(args, {
      onSuccess: ({ sourceId }) => void navigate({ to: '/videos/watch', search: videoPageSearch(sourceId) }),
      onError: (error) => tell({ type: 'refused', why: videoRefusal(error) }),
    });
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
            <LinkField draft={draft} set={set} unreadable={draft.link.trim() !== '' && parsed === null} />
            <LookupResult lookup={lookup} draft={draft} set={set} />
            <KindField draft={draft} set={set} />
            <LanguageAndDate draft={draft} set={set} language={language} />
            <LengthField draft={draft} set={set} />
            <TagFields draft={draft} set={set} />
            {draft.category === PLAYERS_CATEGORY ? <PlayersField draft={draft} set={set} /> : null}
            <SummaryField draft={draft} set={set} />
            {refusal ? <FormError title="The video was not posted">{refusal}</FormError> : null}
            <Group>
              <LabeledAction
                emphasis="strong"
                icon={<Send size={16} />}
                disabledReason={blockedReason(signedIn, parsed !== null, lookup, args)}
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
