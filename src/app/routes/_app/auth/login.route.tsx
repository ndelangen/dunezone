import { useAuthActions } from '@convex-dev/auth/react';
import { Stack, Text, TextInput, Tooltip, VisuallyHidden } from '@mantine/core';
/* oxlint-disable-next-line no-restricted-imports -- Every button on this page wears the sign-in layout (provider marks, the full-width Go to Dune Zone), and the e2e setup finds the local one by its test id. */
import { Button } from '@mantine/core';
import { signInReturnFrom } from '@shared/authDestination';
import type { SignInReturn } from '@shared/authDestination';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { FormError } from '@ui/block/FormError';
import { PageTitle } from '@ui/block/PageTitle';
import { StatusBadge } from '@ui/content/StatusBadge';
import { ControlBlock } from '@ui/control/ControlBlock';
import { PageLayout } from '@ui/layout/PageLayout';
import { ArrowRight, History } from 'lucide-react';
import { useEffect, useReducer, useState } from 'react';
import type { SVGProps } from 'react';
import { FaSteam } from 'react-icons/fa6';
import { SiDiscord } from 'react-icons/si';

import {
  authProviderNames,
  noteSignInStarted,
  settleStartedSignIn,
  useLastSignInMethod,
  useConnectedSignInMethods,
  useProviderSignIn,
  useSignInProviders,
} from '@db/accounts';
import type { AuthProvider } from '@db/accounts';
import { forgetStoredPlayTables, storedOAuthVerifierKey } from '@db/playTables';
import { useCurrentProfile } from '@db/profiles';
import { pageHead } from '@app/routes/pageTitle';

import styles from './login.module.css';
import { isSignInFailure, signInFailures } from './signInFailure';
import type { SignInFailure } from './signInFailure';

export const Route = createFileRoute('/_app/auth/login')({
  head: () => pageHead('Sign in'),
  /* A link from another page names it as `redirect`, and signing in returns there; anything off-site is dropped. */
  validateSearch: (
    search: Record<string, unknown>
  ): SignInReturn & { failed?: SignInFailure; reauthenticate?: true } => ({
    ...signInReturnFrom(search.redirect),
    ...(isSignInFailure(search.failed) ? { failed: search.failed } : {}),
    ...(search.reauthenticate === true ? { reauthenticate: true } : {}),
  }),
  component: LoginPage,
});

/** Google's mark has to keep its own four brand colours, so it cannot be a themed icon. */
function GoogleColoredMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden focusable={false} {...props}>
      <title>Google</title>
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

type SignInState = { busy: AuthProvider | 'password' | null; error: string | null; email: string; password: string };
type SignInEvent =
  | { kind: 'started'; provider: AuthProvider | 'password' }
  | { kind: 'failed'; message: string }
  | { kind: 'settled' }
  | { kind: 'emailChanged'; value: string }
  | { kind: 'passwordChanged'; value: string };

function reduceSignIn(state: SignInState, event: SignInEvent): SignInState {
  switch (event.kind) {
    case 'started':
      return { ...state, busy: event.provider, error: null };
    case 'failed':
      return { ...state, error: event.message };
    case 'settled':
      return { ...state, busy: null };
    case 'emailChanged':
      return { ...state, email: event.value };
    case 'passwordChanged':
      return { ...state, password: event.value };
  }
  throw new Error('Unreachable');
}

/* Whether this build signs in with the local password form, which replaces the provider buttons. */
function usesLocalAuth() {
  return import.meta.env.VITE_E2E_LOCAL_AUTH === 'true';
}

function SignInPanel({
  providers,
  returnTo,
  failed,
  reauthenticate,
}: {
  providers: ReturnType<typeof useSignInProviders>;
  returnTo: string;
  failed: SignInFailure | undefined;
  reauthenticate: boolean;
}) {
  const { signIn, signOut } = useAuthActions();
  const providerSignIn = useProviderSignIn();
  const navigate = useNavigate();
  const [state, dispatch] = useReducer(reduceSignIn, { busy: null, error: null, email: '', password: '' });
  const lastUsed = useLastSignInMethod();
  const localAuthEnabled = usesLocalAuth();
  /* Immediate sign-in has stored the new credentials; reloading discards the old profile and cached game admission. */
  const finishRecovery = (signingIn: boolean) => {
    if (reauthenticate && signingIn) {
      void navigate({ href: returnTo, replace: true, reloadDocument: true });
    }
  };
  /* Back from the provider without signing in: the abandoned verifier must not report a failed sign-in on the next load. */
  const settleAfterReturn = () => {
    try {
      localStorage.removeItem(storedOAuthVerifierKey());
    } catch {
      /* Storage that cannot be read holds no verifier. */
    }
    settleStartedSignIn(false);
    dispatch({ kind: 'settled' });
  };
  const socialLogin = async (provider: AuthProvider) => {
    dispatch({ kind: 'started', provider });
    noteSignInStarted(provider);
    try {
      /* Opening a recovery URL leaves the session alone until the player chooses a sign-in method. */
      if (reauthenticate) {
        forgetStoredPlayTables();
        await signOut();
      }
      const { redirect, signingIn } = await providerSignIn(provider, { redirectTo: returnTo });
      /* The browser is already leaving for the provider, and a second click would replace this sign-in's verifier.
         The buttons come back only if the back button restores this page from the browser's cache. */
      if (redirect) {
        window.addEventListener('pageshow', settleAfterReturn, { once: true });
        return;
      }
      finishRecovery(signingIn);
    } catch (error) {
      dispatch({ kind: 'failed', message: error instanceof Error ? error.message : 'Sign-in could not start.' });
    }
    settleStartedSignIn(false);
    dispatch({ kind: 'settled' });
  };
  const localLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    dispatch({ kind: 'started', provider: 'password' });
    const email = state.email.trim().toLowerCase();
    if (!email || !state.password) {
      dispatch({ kind: 'failed', message: 'Email and password are required.' });
      dispatch({ kind: 'settled' });
      return;
    }
    try {
      if (reauthenticate) {
        forgetStoredPlayTables();
        await signOut();
      }
      const result = await signIn('password', { flow: 'signIn', email, password: state.password }).catch(() =>
        signIn('password', { flow: 'signUp', email, password: state.password })
      );
      finishRecovery(result.signingIn);
    } catch (error) {
      dispatch({ kind: 'failed', message: error instanceof Error ? error.message : 'Sign-in could not start.' });
    }
    dispatch({ kind: 'settled' });
  };
  return (
    <Stack gap="sm" className={styles.actions}>
      {state.error ? (
        <FormError title="Sign-in could not start">{state.error}</FormError>
      ) : (
        failed && (
          <FormError title={failed === 'banned' ? 'You have been banned' : 'You are not signed in'}>
            {signInFailures[failed]}
          </FormError>
        )
      )}
      {localAuthEnabled ? (
        <Stack component="form" gap="sm" onSubmit={(event) => void localLogin(event)}>
          <ControlBlock
            title="Email"
            input={(fieldProps) => (
              <TextInput
                {...fieldProps}
                type="email"
                autoComplete="username"
                value={state.email}
                onChange={(event) => dispatch({ kind: 'emailChanged', value: event.currentTarget.value })}
                disabled={state.busy !== null}
              />
            )}
          />
          <ControlBlock
            title="Password"
            input={(fieldProps) => (
              <TextInput
                {...fieldProps}
                type="password"
                autoComplete="current-password"
                value={state.password}
                onChange={(event) => dispatch({ kind: 'passwordChanged', value: event.currentTarget.value })}
                disabled={state.busy !== null}
              />
            )}
          />
          <Button
            type="submit"
            data-testid="local-auth-submit"
            loading={state.busy === 'password'}
            disabled={state.busy !== null}
          >
            Continue with local auth
          </Button>
        </Stack>
      ) : providers ? (
        providers.map((method) => (
          <Button
            key={method.provider}
            className={styles.provider}
            data-provider={method.provider}
            size="xl"
            fullWidth
            justify="space-between"
            leftSection={
              <span className={styles.providerMark}>
                <ProviderMark provider={method.provider} />
                {lastUsed === method.provider && (
                  <Tooltip label="Last used" withArrow>
                    <span className={styles.lastUsed}>
                      <History size={10} aria-hidden />
                    </span>
                  </Tooltip>
                )}
              </span>
            }
            rightSection={
              method.available ? <ArrowRight size={18} aria-hidden /> : <span aria-hidden>Unavailable</span>
            }
            loading={state.busy === method.provider}
            disabled={state.busy !== null || !method.available}
            onClick={() => void socialLogin(method.provider)}
          >
            Continue with {authProviderNames[method.provider]}
            {lastUsed === method.provider && <VisuallyHidden> Last used</VisuallyHidden>}
          </Button>
        ))
      ) : (
        <StatusBadge tone="progress" live>
          Loading sign-in methods
        </StatusBadge>
      )}
      {!reauthenticate && (
        <Text size="sm" className={styles.fine}>
          No password to remember. Your first sign-in creates your account.
        </Text>
      )}
    </Stack>
  );
}

function ProviderMark({ provider }: Readonly<{ provider: AuthProvider }>) {
  switch (provider) {
    case 'google':
      return <GoogleColoredMark width={22} height={22} />;
    case 'discord':
      return <SiDiscord size={22} aria-hidden />;
    case 'steam':
      return <FaSteam size={22} aria-hidden />;
  }
}

/*
 * Signing in again must land in the same account, and only a method already connected to it does:
 * any other one signs in to a separate account, the way a first sign-in creates one.
 * The connected methods are kept from while the reader was still signed in, since picking one signs out first.
 */
function useReauthenticationProviders(reauthenticate: boolean) {
  const providers = useSignInProviders(!usesLocalAuth());
  const connectedNow = useConnectedSignInMethods();
  const [connected, setConnected] = useState<AuthProvider[] | null>(null);
  if (reauthenticate && connected === null && connectedNow?.length) {
    setConnected(connectedNow);
  }
  if (!reauthenticate || !providers || !connected) {
    return providers;
  }
  return providers.filter((method) => connected.includes(method.provider));
}

function LoginPage() {
  const profile = useCurrentProfile();
  const { redirect: returnTo, failed, reauthenticate = false } = Route.useSearch();
  const providers = useReauthenticationProviders(reauthenticate);
  const navigate = useNavigate();
  const signedIn = Boolean(profile.data);
  /* The password form signs in without leaving the page, and a reader who is already signed in has nothing to do here either, so both go back to the page they came from. */
  useEffect(() => {
    if (signedIn && returnTo && !failed && !reauthenticate) {
      void navigate({ href: returnTo, replace: true });
    }
  }, [signedIn, returnTo, failed, reauthenticate, navigate]);
  return (
    <PageLayout>
      <PageLayout.Header size="immersive">
        {profile.data && !reauthenticate ? (
          <>
            <PageTitle eyebrow="Welcome back" title="You're signed in" />
            <Text className={styles.lead}>Good to see you again, {profile.data.username ?? 'Player'}.</Text>
            <div className={styles.actions}>
              <Button
                component={Link}
                to="/"
                size="xl"
                fullWidth
                justify="space-between"
                className={styles.provider}
                rightSection={<ArrowRight size={18} aria-hidden />}
              >
                Go to Dune Zone
              </Button>
            </div>
          </>
        ) : (
          <>
            <PageTitle
              eyebrow="The spice must flow"
              title={reauthenticate ? 'Sign in again' : 'Enter the deep desert'}
            />
            <Text className={styles.lead}>
              {reauthenticate
                ? 'Sign in once more, with a method already connected to your profile, to carry on where you were.'
                : 'Build factions, write your own rulesets and play Dune with friends.'}
            </Text>
            <SignInPanel
              providers={providers}
              returnTo={returnTo ?? '/'}
              failed={failed}
              reauthenticate={reauthenticate}
            />
          </>
        )}
      </PageLayout.Header>
    </PageLayout>
  );
}
