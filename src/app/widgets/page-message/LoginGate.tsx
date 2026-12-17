import { Stack, Text } from '@mantine/core';
import { signInReturnFrom } from '@shared/authDestination';
import { Link, useLocation } from '@tanstack/react-router';
import { LabeledAction } from '@ui/control/LabeledAction';
import { LogIn } from 'lucide-react';

export interface LoginGateProps {
  /** What signing in would let the reader do, as the tail of "Log in to ...": "create a faction", "start a group", "view migration activity". */
  action: string;
}

/**
 * Tells a signed-out reader that signing in is what stands between them and this page.
 *
 * The load state that is nobody's fault: the page works, the data is fine, and the reader is not the audience yet.
 * Caller hands the verb phrase, since only the page knows what it is for;
 * this owns the sentence around it and the one destination, which is allowed to be hardcoded here for the same reason `ProfileLink`'s is, that the destination is the component's name.
 *
 * The link carries the page the reader is on, so signing in brings them back to it;
 * reading the route is why this is a widget rather than a kit block.
 *
 * The sentence says what signing in is for and the boxed action under it goes there, since a worded link inside a sentence is the unframed button the app does not use (Norbert, 2026-11-07).
 *
 * It exists because nine routes wrote this sentence and three of them spelled the link as a themed anchor while six left it as the browser's default blue one, so the same offer looked like two different things depending on where you met it.
 */
export function LoginGate({ action }: LoginGateProps) {
  return (
    <Stack gap="sm" align="flex-start">
      <Text>Log in to {action}.</Text>
      <LoginAction />
    </Stack>
  );
}

/** The gate's boxed Log in action alone, for a place whose own words already say what signing in is for; it brings the reader back here. */
export function LoginAction({ emphasis }: Readonly<{ emphasis?: 'strong' }>) {
  const here = useLocation({ select: (location) => location.href });
  return (
    <LabeledAction
      icon={<LogIn size={16} />}
      emphasis={emphasis}
      renderRoot={(rootProps) => <Link {...rootProps} to="/auth/login" search={signInReturnFrom(here)} />}
    >
      Log in
    </LabeledAction>
  );
}
