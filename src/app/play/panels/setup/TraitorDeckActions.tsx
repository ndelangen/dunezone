import { Group, Stack } from '@mantine/core';
import { HelpMark } from '@ui/content/HelpMark';
import { HoldAction } from '@ui/control/HoldAction';
import { LabeledAction } from '@ui/control/LabeledAction';
import { Layers, Shuffle, Undo2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

/** One traitor deck action: what runs it, and why it cannot run right now, if it cannot. */
type TraitorDeckAction = Readonly<{ run: () => void; disabledReason?: string }>;

export type TraitorDeckActionsProps = Readonly<{
  /** Gathers the traitor cards lying on the table, leaving hands alone. */
  gather?: TraitorDeckAction | null;
  /** Returns every traitor card to one shuffled deck, hands included; null where the table does not take it. */
  collect: TraitorDeckAction | null;
  /** Shuffles the traitor deck and deals four to each player; null where the table does not take it. */
  deal: TraitorDeckAction | null;
}>;

const COLLECT_HELP = "Returns every traitor card to the deck, including from players' hands.";
const DEAL_HELP = 'Shuffles the traitor deck and deals 4 traitor cards to each player.';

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
 * The traitor deck's table-wide actions: force collect every traitor card back into one deck, even out of hands, with a five-second hold, and a normal deal of four to each player.
 * Observers never see these: whoever renders them leaves them out for anyone who only watches.
 */
export function TraitorDeckActions({ gather, collect, deal }: TraitorDeckActionsProps) {
  /* A finished hold latches its button busy until it remounts, and the command reports no progress here, so each confirmed collect mounts a fresh one for the next. */
  const [holds, setHolds] = useState(0);
  /* The fresh button takes the focus back when the confirmed one had it, so a keyboard user stays on the action. */
  const collectRow = useRef<HTMLDivElement>(null);
  const refocus = useRef(false);
  useEffect(() => {
    if (refocus.current) {
      refocus.current = false;
      collectRow.current?.querySelector('button')?.focus();
    }
  }, [holds]);
  return (
    <Stack gap="xs" align="flex-start">
      {gather && <Row label="Gather tabletop traitors" icon={<Layers size={16} />} action={gather} />}
      {/* It takes cards out of players' hands, so it is held for five seconds rather than clicked; it wears the neutral tile of the buttons beside it, not the hold's red (Norbert, 2026-12-09). */}
      {collect && (
        <Group ref={collectRow} gap="xs" wrap="nowrap">
          <HoldAction
            key={holds}
            shape="labeled"
            intent="neutral"
            icon={<Undo2 size={16} />}
            verb="collect"
            label="Force collect traitor cards"
            hint="Hold to collect every traitor card"
            disabledReason={collect.disabledReason}
            onConfirm={() => {
              refocus.current = collectRow.current?.contains(document.activeElement) ?? false;
              collect.run();
              setHolds((count) => count + 1);
            }}
          />
          <HelpMark text={COLLECT_HELP} />
        </Group>
      )}
      {deal && <Row label="Shuffle and deal traitors" icon={<Shuffle size={16} />} help={DEAL_HELP} action={deal} />}
    </Stack>
  );
}
