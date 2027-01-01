import { Checkbox, Group, MultiSelect, Stack, Switch, Textarea, TextInput } from '@mantine/core';
import {
  CHANNEL_ABOUT_MAX,
  CHANNEL_NAME_MAX,
  channelDetailsSchema,
  channelUrl,
  parseChannelLink,
} from '@shared/videos/channels';
import { VIDEO_LANGUAGES, guessVideoLanguage } from '@shared/videos/videos';
import type { VideoCategory } from '@shared/videos/videos';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { EmptyResults } from '@ui/block/EmptyResults';
import { FormError } from '@ui/block/FormError';
import { PageTitle } from '@ui/block/PageTitle';
import { Breadcrumb } from '@ui/content/Breadcrumb';
import { HelpMark } from '@ui/content/HelpMark';
import { Pending } from '@ui/content/Pending';
import { ControlBlock } from '@ui/control/ControlBlock';
import { HoldAction } from '@ui/control/HoldAction';
import { LabeledAction } from '@ui/control/LabeledAction';
import { PickerField } from '@ui/control/PickerField';
import { PageLayout } from '@ui/layout/PageLayout';
import { Surface } from '@ui/surface';
import { Link as LinkIcon, Save, Send } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';

import {
  lookUpChannel,
  useAddChannel,
  useRemoveChannel,
  useSaveChannel,
  useChannelForEditing,
} from '@db/videoChannels';
import type { Channel } from '@db/videoChannels';
import { videoRefusal } from '@db/videos';
import { useViewerIsAdmin, useViewerUserId } from '@app/db/viewerAccess';
import { PlayersPicker } from '@app/pickers/PlayersPicker';
import type { PickedTag } from '@app/pickers/tagPicks';
import { pageHead } from '@app/routes/pageTitle';
import { CATEGORIES } from '@app/widgets/video/videoWords';

import styles from './suggest.module.css';

/*
 * Adding someone to subscribe to, and, for an admin, correcting a listed channel: `channel` names the one to correct.
 * An added channel shows at once, marked until an admin has looked, as a posted video does.
 * Its address fills in its name and words where its own page gives them; everything can be changed before it is sent.
 */

export const Route = createFileRoute('/_app/videos/add-channel')({
  validateSearch: (search: Record<string, unknown>): { channel?: string } =>
    typeof search.channel === 'string' ? { channel: search.channel } : {},
  head: () => pageHead('Add a channel', { noindex: true }),
  component: AddChannelPage,
});

/* Everything about a channel that can be typed or picked; null is a field nobody has touched, which shows what its page says. */
type Draft = {
  name: string | null;
  about: string | null;
  makes: VideoCategory[];
  languages: string[] | null;
  person: readonly PickedTag[];
};
type Details = Omit<Draft, 'name' | 'about' | 'languages'> & { name: string; about: string; languages: string[] };
type Fields = { details: Details; set: (change: Partial<Draft>) => void };

/* What a channel's own page says: nothing asked yet, being read, or answered, perhaps with nothing. */
type Found = { name: string; about: string };
type Lookup = { state: 'idle' | 'looking' } | { state: 'answered'; found: Found | null };

/*
 * Reads a channel's page once its address reads as one and the person is signed in, since the lookup is theirs to spend.
 * It waits for the typing to rest, and keeps the answer with the address it answers, so a later one never shows an earlier one's name.
 */
function useChannelPage(address: string | null, signedIn: boolean): Lookup {
  const [answer, setAnswer] = useState<{ address: string; found: Found | null } | null>(null);
  const asked = signedIn ? address : null;
  useEffect(() => {
    if (asked === null) {
      return undefined;
    }
    let current = true;
    const rest = setTimeout(() => {
      void lookUpChannel(asked)
        .catch(() => null)
        .then((found) => (current ? setAnswer({ address: asked, found }) : undefined));
    }, 500);
    return () => {
      current = false;
      clearTimeout(rest);
    };
  }, [asked]);
  if (asked === null) {
    return address === null ? { state: 'idle' } : { state: 'answered', found: null };
  }
  return answer?.address === asked ? { state: 'answered', found: answer.found } : { state: 'looking' };
}

function NameAndAbout({ details, set }: Fields) {
  return (
    <>
      <ControlBlock
        title="Name"
        description="As it reads on the channel."
        input={(field) => (
          <TextInput
            {...field}
            maxLength={CHANNEL_NAME_MAX}
            value={details.name}
            onChange={(event) => set({ name: event.currentTarget.value })}
          />
        )}
      />
      <ControlBlock
        title="What the channel says about itself (optional)"
        input={(field) => (
          <Textarea
            {...field}
            maxLength={CHANNEL_ABOUT_MAX}
            autosize
            minRows={2}
            value={details.about}
            onChange={(event) => set({ about: event.currentTarget.value })}
          />
        )}
      />
    </>
  );
}

function MakesField({ details, set }: Fields) {
  const label = 'What does it make about Dune?';
  return (
    <ControlBlock
      title={label}
      description={'Pick all that fit.\nThe channel is listed under the first one you pick.'}
      input={
        <Checkbox.Group
          aria-label={label}
          value={details.makes}
          onChange={(next) => set({ makes: next as VideoCategory[] })}
        >
          <Stack gap="xs">
            {CATEGORIES.map((entry) => (
              <Checkbox
                key={entry.id}
                value={entry.id}
                color="selected"
                label={
                  <Group gap={6} wrap="nowrap">
                    {entry.label}
                    <HelpMark text={entry.about} />
                  </Group>
                }
              />
            ))}
          </Stack>
        </Checkbox.Group>
      }
    />
  );
}

function LanguagesField({ details, set }: Fields) {
  return (
    <ControlBlock
      title="Languages spoken"
      input={(field) => (
        <MultiSelect
          {...field}
          data={[...VIDEO_LANGUAGES]}
          value={details.languages}
          onChange={(languages) => set({ languages })}
          searchable
          nothingFoundMessage="No language matches."
        />
      )}
    />
  );
}

function PersonField({ details, set }: Fields) {
  const [person] = details.person;
  return (
    <PickerField
      title="On Dune Zone (optional)"
      description={
        'The profile of the person behind the channel, when they have one here.\nIt shows once an admin has reviewed the channel.'
      }
      chosen={person?.name ?? 'Choose a person'}
      chooseLabel="Choose the person behind the channel"
      clearLabel="Clear the person"
      loadingLabel="Loading people"
      onClear={person ? () => set({ person: [] }) : undefined}
      picker={() => <PlayersPicker single picked={details.person} onChange={(next) => set({ person: next })} />}
    />
  );
}

/* Every field but the address and what only an admin decides. */
function DetailFields(fields: Fields) {
  return (
    <>
      <NameAndAbout {...fields} />
      <MakesField {...fields} />
      <LanguagesField {...fields} />
      <PersonField {...fields} />
    </>
  );
}

const sent = ({ person, ...details }: Details) => ({ ...details, person: person[0]?.id ?? null });

const EMPTY_DRAFT: Draft = { name: null, about: null, makes: [], languages: null, person: [] };

/* The draft over what the channel's own page says: whatever nobody touched shows the page's words. */
function filledIn(draft: Draft, lookup: Lookup): Details {
  const found = lookup.state === 'answered' ? lookup.found : null;
  const name = draft.name ?? found?.name ?? '';
  const about = draft.about ?? found?.about ?? '';
  return { ...draft, name, about, languages: draft.languages ?? [guessVideoLanguage(`${name} ${about}`)] };
}

/* Why the channel cannot be added yet, or nothing when it can: the page's own reasons, then the shared rules the backend also checks. */
function blockedReason(signedIn: boolean, address: string | null, lookup: Lookup, details: Details) {
  const reasons: Array<[boolean, string]> = [
    [!signedIn, 'Sign in to add a channel'],
    [address === null, 'Paste the address of a channel first'],
    [lookup.state === 'looking', 'Reading the channel'],
  ];
  return reasons.find(([blocked]) => blocked)?.[1] ?? detailsReason(details);
}

const detailsReason = (details: Details) => channelDetailsSchema.safeParse(details).error?.issues[0]?.message;

function AddForm() {
  const navigate = useNavigate();
  const signedIn = useViewerUserId() != null;
  const add = useAddChannel();
  const [link, setLink] = useState('');
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [refusal, setRefusal] = useState<string | null>(null);

  const parsed = parseChannelLink(link);
  const address = parsed && channelUrl(parsed);
  const lookup = useChannelPage(address, signedIn);
  const details = filledIn(draft, lookup);
  const unreadable = link.trim() !== '' && parsed === null;

  const send = () => {
    setRefusal(null);
    add.mutate(
      { link, ...sent(details) },
      {
        onSuccess: ({ existed }) =>
          existed ? setRefusal('This channel is listed already.') : void navigate({ to: '/videos/channels' }),
        onError: (error) => setRefusal(videoRefusal(error)),
      }
    );
  };

  return (
    <FormPane label="Add a channel">
      <ControlBlock
        title="Address of the channel"
        description={'A YouTube or Twitch channel,\nnot one of its videos.'}
        warning={unreadable ? 'That is not a YouTube or Twitch channel.' : undefined}
        input={(field) => (
          <TextInput
            {...field}
            placeholder="https://www.youtube.com/@…"
            leftSection={<LinkIcon size={16} aria-hidden />}
            value={link}
            onChange={(event) => setLink(event.currentTarget.value)}
          />
        )}
      />
      {lookup.state === 'looking' ? <Pending>Reading the channel</Pending> : null}
      {lookup.state === 'answered' ? (
        <DetailFields details={details} set={(change) => setDraft({ ...draft, ...change })} />
      ) : null}
      {refusal ? <FormError title="The channel was not added">{refusal}</FormError> : null}
      <Group>
        <LabeledAction
          emphasis="strong"
          icon={<Send size={16} />}
          disabledReason={blockedReason(signedIn, address, lookup, details)}
          busy={add.isPending}
          onClick={send}
        >
          Add channel
        </LabeledAction>
      </Group>
    </FormPane>
  );
}

function FormPane({ label, children }: Readonly<{ label: string; children: ReactNode }>) {
  return (
    <Surface as="section" aria-label={label} padding="xl" className={styles.narrow}>
      <Stack gap="lg">{children}</Stack>
    </Surface>
  );
}

/* A listed channel's details as they stand, for an admin to change. */
const detailsOf = ({ name, about, makes, languages, person }: Channel): Details => ({
  name,
  about: about ?? '',
  makes: [...makes],
  languages: [...languages],
  person: person ? [person] : [],
});

function EditForm({ channel }: Readonly<{ channel: Channel }>) {
  const navigate = useNavigate();
  const save = useSaveChannel();
  const remove = useRemoveChannel();
  const [details, setDetails] = useState(() => detailsOf(channel));
  const [dedicated, setDedicated] = useState(channel.dedicated);
  const channelId = channel.id;
  const failed = save.error ?? remove.error;
  const done = { onSuccess: () => void navigate({ to: '/videos/channels' }) };
  return (
    <FormPane label="Edit channel">
      <DetailFields details={details} set={(change) => setDetails({ ...details, ...change } as Details)} />
      <ControlBlock
        inline
        title="Devoted to Dune"
        description={
          'Most of what it posts is about the board game.\nIt then shows as a profile at the top of the page.'
        }
        input={(field) => (
          <Switch
            {...field}
            color="selected"
            checked={dedicated}
            onChange={(event) => setDedicated(event.currentTarget.checked)}
          />
        )}
      />
      {failed ? <FormError title="The channel was not changed">{videoRefusal(failed)}</FormError> : null}
      <Group justify="space-between">
        <LabeledAction
          emphasis="strong"
          icon={<Save size={16} />}
          disabledReason={remove.isPending ? 'Removing the channel' : detailsReason(details)}
          busy={save.isPending}
          onClick={() => save.mutate({ channelId, dedicated, ...sent(details) }, done)}
        >
          Save channel
        </LabeledAction>
        <HoldAction
          label="Remove channel"
          verb="remove"
          pending={remove.isPending}
          disabledReason={save.isPending ? 'Saving the channel' : undefined}
          onConfirm={() => remove.mutate({ channelId }, done)}
        />
      </Group>
    </FormPane>
  );
}

/* The form on a listed channel, once the viewer is known to be an admin. */
function EditListed({ channelId }: Readonly<{ channelId: string }>) {
  const userId = useViewerUserId();
  const admin = useViewerIsAdmin();
  if (admin) {
    return <EditAsAdmin channelId={channelId} />;
  }
  return userId === undefined ? <LoadingChannel /> : <NoChannel title="Only admins change a listed channel" />;
}

function EditAsAdmin({ channelId }: Readonly<{ channelId: string }>) {
  const { data: channel } = useChannelForEditing(channelId);
  if (channel) {
    return <EditForm channel={channel} />;
  }
  return channel === undefined ? <LoadingChannel /> : <NoChannel title="This channel is not listed" />;
}

const LoadingChannel = () => (
  <Surface padding="xl">
    <Pending>Loading the channel</Pending>
  </Surface>
);

const NoChannel = ({ title }: Readonly<{ title: string }>) => (
  <Surface padding="xl">
    <EmptyResults title={title}>Everyone to subscribe to is on the page before this one.</EmptyResults>
  </Surface>
);

function AddChannelPage() {
  const { channel } = Route.useSearch();
  const editing = channel !== undefined;
  return (
    <PageLayout>
      <PageLayout.Header size="compact">
        <PageTitle
          title={editing ? 'Edit channel' : 'Add a channel'}
          breadcrumb={<Breadcrumb to="/videos/channels">People to subscribe to</Breadcrumb>}
          lede={
            editing
              ? 'What you save counts as reviewed.'
              : "Your own channel or someone else's. It shows on Dune Zone right away, and an admin will review it."
          }
        />
      </PageLayout.Header>
      <PageLayout.Content>{editing ? <EditListed channelId={channel} /> : <AddForm />}</PageLayout.Content>
    </PageLayout>
  );
}
