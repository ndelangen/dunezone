import { Group, Stack } from '@mantine/core';
import { HelpMark } from '@ui/content/HelpMark';
import { LabeledAction } from '@ui/control/LabeledAction';
import { Layers, Shuffle, Undo2 } from 'lucide-react';

/** One traitor deck action: what runs it, and why it cannot run right now, if it cannot. */
export type TraitorDeckAction = Readonly<{ run: () => void; disabledReason?: string }>;

export type TraitorDeckActionsProps = Readonly<{
  /** Gathers the traitor cards lying on the table, leaving hands alone. */
  gather?: TraitorDeckAction | null;
  /** Returns every traitor card to one shuffled deck, hands included. */
  collect: TraitorDeckAction;
  /** Shuffles the traitor deck and deals four to each player. */
  deal: TraitorDeckAction;
}>;

export const COLLECT_HELP = "Returns every traitor card to the deck, including from players' hands.";
export const DEAL_HELP = 'Shuffles the traitor deck and deals 4 traitor cards to each player.';

function Row({
  label,
  icon,
  help,
  action,
}: Readonly<{ label: string; icon: React.ReactNode; help?: string; action: TraitorDeckAction }>) {
  return (
    <Group gap="xs" wrap="nowrap">
      <LabeledAction icon={icon} size="xs" disabledReason={action.disabledReason} onClick={action.run}>
        {label}
      </LabeledAction>
      {help && <HelpMark text={help} />}
    </Group>
  );
}

/**
 * The traitor deck's table-wide actions: force collect every traitor card back into one deck, even out of hands, and a normal deal of four to each player.
 * Observers never see these: whoever renders them leaves them out for anyone who only watches.
 */
export function TraitorDeckActions({ gather, collect, deal }: TraitorDeckActionsProps) {
  return (
    <Stack gap="xs" align="flex-start">
      {gather && <Row label="Gather tabletop traitors" icon={<Layers size={16} />} action={gather} />}
      <Row label="Force collect traitor cards" icon={<Undo2 size={16} />} help={COLLECT_HELP} action={collect} />
      <Row label="Shuffle and deal traitors" icon={<Shuffle size={16} />} help={DEAL_HELP} action={deal} />
    </Stack>
  );
}
