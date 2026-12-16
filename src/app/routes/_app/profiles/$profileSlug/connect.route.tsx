import { Group, Stack, Text } from '@mantine/core';
import { createFileRoute, Link } from '@tanstack/react-router';
import { FormError } from '@ui/block/FormError';
import { PageState } from '@ui/block/PageState';
import { PageTitle } from '@ui/block/PageTitle';
import { LabeledAction } from '@ui/control/LabeledAction';
import { PageLayout } from '@ui/layout/PageLayout';
import { Surface } from '@ui/surface';
import { ArrowRight, Merge } from 'lucide-react';
import { useReducer } from 'react';

import {
  authProviderNames,
  useAuthConnection,
  useConfirmAuthConnection,
  useHeldAuthConnection,
  useProviderSignIn,
} from '@db/accounts';
import type { useAuthConnection as AuthConnectionHook } from '@db/accounts';
import { pageHead } from '@app/routes/pageTitle';
import { PageMessage } from '@app/widgets/page-message/PageMessage';
import { RoutePending } from '@app/widgets/page-message/RoutePending';

export const Route = createFileRoute('/_app/profiles/$profileSlug/connect')({
  head: () => ({
    meta: [
      ...pageHead('Connect sign-in method', { noindex: true }).meta!,
      { name: 'referrer', content: 'no-referrer' },
    ],
  }),
  component: ConnectAccountPage,
});

function ConnectAccountPage() {
  const token = useHeldAuthConnection();
  if (token === undefined) {
    return <ConnectionPending />;
  }
  return <ConnectAccount token={token} />;
}

function ConnectionPending() {
  return (
    <RoutePending title="Connect sign-in method" loading="Checking the connection">
      The sign-in result is loading.
    </RoutePending>
  );
}

function ConnectAccount({ token }: { token: string }) {
  const connection = useAuthConnection(token);
  const confirm = useConfirmAuthConnection();
  const signIn = useProviderSignIn();
  const [state, dispatch] = useReducer(
    (state: { busy: boolean; error: string | null }, update: Partial<typeof state>) => ({ ...state, ...update }),
    { busy: false, error: null }
  );
  const accept = async () => {
    dispatch({ busy: true, error: null });
    try {
      await confirm({ token });
    } catch (error) {
      dispatch({ error: error instanceof Error ? error.message : 'The connection could not be completed.' });
    }
    dispatch({ busy: false });
  };
  if (connection === undefined) {
    return <ConnectionPending />;
  }
  if (!connection) {
    return (
      <PageMessage title="Connect sign-in method">
        <PageState kind="absent" title="Connection unavailable">
          This connection expired or the sign-in did not finish. Start again from your profile.
        </PageState>
      </PageMessage>
    );
  }
  const provider = authProviderNames[connection.provider];
  return (
    <PageLayout>
      <PageLayout.Header size="compact">
        <PageTitle title={`Connect ${provider}`} />
      </PageLayout.Header>
      <PageLayout.Content>
        <Surface padding="lg">
          <Stack>
            {state.error && <FormError title="Connection could not finish">{state.error}</FormError>}
            <ConnectionStatus
              connection={connection}
              provider={provider}
              busy={state.busy}
              onAccept={() => void accept()}
              onContinue={() =>
                void signIn(connection.provider, {
                  redirectTo: `/profiles/${encodeURIComponent(connection.targetSlug)}`,
                }).catch((error) => dispatch({ error: error.message }))
              }
            />
          </Stack>
        </Surface>
      </PageLayout.Content>
    </PageLayout>
  );
}

type AuthConnection = NonNullable<ReturnType<typeof AuthConnectionHook>>;

function ConnectionStatus({
  connection,
  provider,
  busy,
  onAccept,
  onContinue,
}: {
  connection: AuthConnection;
  provider: string;
  busy: boolean;
  onAccept: () => void;
  onContinue: () => void;
}) {
  switch (connection.state) {
    case 'review':
      return <ConnectionReview connection={connection} provider={provider} busy={busy} onAccept={onAccept} />;
    case 'running':
      return (
        <>
          <Text>Merging into {connection.targetName}…</Text>
          <Text size="sm" c="dimmed">
            You can leave this page. The merge will keep running.
          </Text>
        </>
      );
    case 'failed':
      return (
        <FormError title="Merge paused">
          {['An administrator can resume it from Accounts.', connection.error].filter(Boolean).join(' ')}
        </FormError>
      );
    case 'completed':
      return (
        <>
          <Text>
            {provider} is now connected to {connection.targetName}. Your content and access have been combined.
          </Text>
          <LabeledAction intent="positive" emphasis="strong" icon={<ArrowRight size={16} />} onClick={onContinue}>
            {`Continue with ${provider}`}
          </LabeledAction>
        </>
      );
  }
}

function ConnectionReview({
  connection,
  provider,
  busy,
  onAccept,
}: {
  connection: AuthConnection;
  provider: string;
  busy: boolean;
  onAccept: () => void;
}) {
  if (connection.sameAccount) {
    return (
      <>
        <Text>{provider} is already connected to this profile.</Text>
        <Link to="/profiles/$profileSlug" params={{ profileSlug: connection.targetSlug }}>
          Return to profile
        </Link>
      </>
    );
  }
  return (
    <>
      <Text>
        You signed in as <strong>{connection.sourceName}</strong>. Connect this account to{' '}
        <strong>{connection.targetName}</strong>?
      </Text>
      <Text>
        The kept profile stays at /profiles/{connection.targetSlug}. Its name and avatar stay the same. Both profiles’
        content, Group memberships, game access and sign-in methods will be combined.
      </Text>
      <Text size="sm">This merge cannot be undone. You will sign in once more when it finishes.</Text>
      <Group>
        <LabeledAction intent="positive" emphasis="strong" icon={<Merge size={16} />} busy={busy} onClick={onAccept}>
          Connect and merge profiles
        </LabeledAction>
        <Link to="/profiles">Cancel</Link>
      </Group>
    </>
  );
}
