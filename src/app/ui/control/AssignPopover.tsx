import { Alert, Popover, Stack, Text } from '@mantine/core';
import { IconAction } from '@ui/control/IconAction';
import type { IconActionProps } from '@ui/control/IconAction';
import { LabeledAction } from '@ui/control/LabeledAction';
import { SearchList } from '@ui/control/SearchList';
import type { SearchListRow } from '@ui/control/SearchList';
import { createContext, useContext, useId, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import styles from './AssignPopover.module.css';

interface AssignPopoverOption {
  value: string;
  /** How this choice reads, including any context the reader needs to tell two apart. */
  label: string;
  /** A small picture before the label: a cover, a token, an avatar. */
  figure?: ReactNode;
  /** How the choice stands, when it is there already or cannot be picked. */
  state?: SearchListRow['state'];
}

/**
 * What the pane owns and its content has to be told: the words every label derives from, whether the caller has the control disabled, and how to close after a commit.
 * Through context rather than props because the content is whatever the caller mounts, which may be a
 * Picker that fetches its own choices and knows none of this.
 */
type AssignPaneValue = {
  noun: string;
  verb: string;
  disabled: boolean;
  close: () => void;
};

const AssignPaneContext = createContext<AssignPaneValue | null>(null);

/** What the pane can tell its content. Exported so a Picker mounted inside names things the same way. */
export function useAssignPane(): AssignPaneValue {
  const pane = useContext(AssignPaneContext);
  if (!pane) {
    throw new Error('AssignOptions renders inside an AssignPopover, which owns the pane it names and closes.');
  }
  return pane;
}

export interface AssignPopoverProps {
  /**
   * What is being picked, singular and lowercase: `group`, `faction`.
   * Every label in the popover is derived from it, so a caller supplies one word instead of eight strings.
   */
  noun: string;
  /** What a pick does, lowercase: `assign`, `suggest`. The refusal and the action that sends several picks are worded from it. */
  verb?: string;
  disabled?: boolean;
  /** Why the trigger cannot be used right now, shown on it: "Sign in to help". */
  disabledReason?: string;
  /** How loudly the trigger renders: `quiet` beside a line of text, `standard` in a toolbar. */
  emphasis?: IconActionProps['emphasis'];
  /** The trigger's glyph. */
  icon: ReactNode;
  /** Names the dropdown, and stands at its top. Defaults to `Assign <noun>`. */
  title?: string;
  /**
   * The trigger's accessible name, when it differs from the dropdown's title.
   * The trigger says what the reader is about to do ("Add a faction you own");
   * the dropdown says where they now are.
   */
  triggerLabel?: string;
  size?: 'sm' | 'lg';
  /**
   * What fills the pane, mounted only while it is open and torn down when it closes.
   * Usually `AssignOptions` with choices the caller already holds;
   * a caller whose choices have to be fetched mounts a Picker here instead, whose read then lives no longer than the opening.
   */
  children: ReactNode;
}

export interface AssignOptionsProps {
  /** The choices, already labelled: how a thing reads is the caller's knowledge, not this one's. */
  options: AssignPopoverOption[];
  /**
   * Commits the pick.
   * Rejecting shows the error's message inside the popover and leaves it open so the reader can try another choice;
   * resolving closes it.
   * Anything the commit should ask first (a confirmation, a consequence the reader must accept) belongs here, in the caller: resolve `false` when the reader backs out, and the popover stays open.
   */
  onAssign: (value: string) => Promise<boolean | void>;
  /** True while the caller is still fetching the choices. */
  loading?: boolean;
  /** Overrides `Search <noun>s` on the field, where the product says it differently. */
  searchLabel?: string;
  /** Replaces `No <noun>s are available yet.` when the caller knows a better reason. */
  emptyMessage?: string;
}

/** One line standing in for the picker while there is nothing to pick, or nothing yet loaded. */
function AssignPopoverPlaceholder({ children }: { children: string }) {
  return (
    <Text size="sm" c="dimmed">
      {children}
    </Text>
  );
}

/**
 * The commit: whether one is in flight, and what went wrong.
 *
 * Separate from the rendering because it is the only imperative part: the latch, and the two ways a commit can end without closing (a rejection, or a caller that resolved `false` because the reader backed out).
 */
function useAssignCommit(what: string) {
  const { verb, close } = useAssignPane();
  const [error, setError] = useState<string | null>(null);
  const [isAssigning, setIsAssigning] = useState(false);

  const commit = async (run: () => Promise<boolean | void>) => {
    if (isAssigning) {
      return;
    }
    setIsAssigning(true);
    setError(null);
    try {
      const committed = await run();
      if (committed !== false) {
        close();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : `Could not ${verb} the ${what}. Try again.`);
    }
    setIsAssigning(false);
  };

  return { error, setError, isAssigning, commit };
}

/* A refused commit, said in the pane it came from, which stays open with the choice still in it; words on the pane, not a box in it. */
function AssignRefusal({ title, children }: { title: string; children: string | null }) {
  return children ? (
    <Alert color="red" variant="transparent" p={0} title={title} role="alert">
      {children}
    </Alert>
  ) : null;
}

/* The options a search leaves: those that start with the typed words, then those that only hold them. */
function matchingOptions(options: AssignPopoverOption[], search: string): AssignPopoverOption[] {
  const needle = search.trim().toLowerCase();
  const held = options.filter((option) => option.label.toLowerCase().includes(needle));
  const starts = (option: AssignPopoverOption) => option.label.toLowerCase().startsWith(needle);
  return needle ? [...held.filter(starts), ...held.filter((option) => !starts(option))] : options;
}

/**
 * The pane's contents for a caller that already holds the choices: the search, the inline suggestions, the in-flight latch, and the failure shown in place rather than swallowed.
 * Choosing one is the commit, because the pick is the whole reason the reader opened this (Norbert, 2026-08-21).
 *
 * Its own component rather than the popover's insides, so that a Picker fetching its own choices renders exactly this and the two directions cannot drift apart in their labels, their empty states, or whether a failure is announced at all, which is what happened to the two components `AssignPopover` replaced.
 */
export function AssignOptions({ options, onAssign, loading = false, searchLabel, emptyMessage }: AssignOptionsProps) {
  const { noun, verb, disabled } = useAssignPane();
  const { error, setError, isAssigning, commit } = useAssignCommit(noun);
  const [search, setSearch] = useState('');
  const available = useMemo(() => new Set(options.map((option) => option.value)), [options]);
  const assign = (value: string) => {
    if (available.has(value)) {
      void commit(() => onAssign(value));
    } else {
      setError(`That ${noun} is no longer available. Pick another.`);
    }
  };
  /* The field and the list are present from the first frame, including while the choices are still
     arriving. Mantine's focus trap runs once when the dropdown attaches and does not re-run: a pane
     that opens with nothing focusable in it leaves the caret on the dropdown itself, and the reader
     types into nothing when the field appears a moment later. */
  const isEmpty = !loading && options.length === 0;

  return (
    <Stack gap="xs">
      <AssignRefusal title={`Could not ${verb} this ${noun}`}>{error}</AssignRefusal>
      {isEmpty ? (
        <AssignPopoverPlaceholder>{emptyMessage ?? `No ${noun}s are available yet.`}</AssignPopoverPlaceholder>
      ) : (
        <SearchList
          searchLabel={searchLabel ?? `Search ${noun}s`}
          placeholder={`Type ${noun} name…`}
          listLabel={`Choices of ${noun}`}
          query={search}
          onQuery={setSearch}
          rows={matchingOptions(options, search).map(({ value, label, figure, state }) => ({
            id: value,
            name: label,
            figure,
            state,
            wraps: true,
          }))}
          status={loading ? 'loading' : 'done'}
          loading={`Loading ${noun}s…`}
          empty={`No matching ${noun}s`}
          disabled={disabled || isAssigning}
          onToggle={assign}
        />
      )}
    </Stack>
  );
}

export interface AssignSeveralProps<Picked> {
  /** The Picker, which shows the choice so far and hands back the whole new one. */
  children: (picked: readonly Picked[], onChange: (picked: Picked[]) => void) => ReactNode;
  /** The glyph of the action that sends the choice. */
  icon: ReactNode;
  /** How many may go together. */
  limit: number;
  /** Commits every pick at once, under the same rules as `AssignOptions`' `onAssign`. */
  onAssign: (picked: readonly Picked[]) => Promise<boolean | void>;
}

/**
 * The pane's contents for picking several things and sending them together: the caller's Picker, and one action at the pane's foot.
 * The choice stays ticked in the list until it is sent, and a refused one stays in the pane beside the reason.
 */
export function AssignSeveral<Picked>({ children, icon, limit, onAssign }: AssignSeveralProps<Picked>) {
  const { noun, verb } = useAssignPane();
  const { error, isAssigning, commit } = useAssignCommit(`${noun}s`);
  const [picked, setPicked] = useState<readonly Picked[]>([]);
  const word = verb.charAt(0).toUpperCase() + verb.slice(1);
  const reasons: Array<[boolean, string]> = [
    [picked.length === 0, 'Pick at least one first'],
    [picked.length > limit, `Pick at most ${limit} at a time`],
  ];
  return (
    <Stack gap={0}>
      <AssignRefusal title={`Could not ${verb} these ${noun}s`}>{error}</AssignRefusal>
      {children(picked, setPicked)}
      <div className={styles.foot}>
        <LabeledAction
          icon={icon}
          busy={isAssigning}
          disabledReason={reasons.find(([blocked]) => blocked)?.[1]}
          onClick={() => void commit(() => onAssign(picked))}
        >
          {picked.length > 1 ? `${word} ${picked.length}` : word}
        </LabeledAction>
      </div>
    </Stack>
  );
}

/**
 * The pane a pick happens in, hung off an icon: the trigger, the dropdown that names itself for assistive tech, and nothing about the choices.
 *
 * It mounts its content only while open, which is what makes a Picker inside it lazy: the read starts when the reader signals intent and is torn down when they leave.
 * Callers who already hold their choices mount `AssignOptions`;
 * callers whose reader picks several before sending mount `AssignSeveral` around a Picker;
 * callers whose choices must be fetched mount a Picker, which renders `AssignOptions` in turn.
 *
 * It replaced two components that asked the same question from opposite ends (one picked a group for an asset, one picked an asset for a group) and had drifted apart in their labels, their empty states, and whether a failure was announced at all.
 * Every label defaults from `noun`, so the two directions cannot drift apart by accident;
 * a page overrides the words only where it means something different by them.
 */
export function AssignPopover({
  noun,
  verb = 'assign',
  disabled = false,
  disabledReason,
  emphasis = 'standard',
  icon,
  title,
  triggerLabel,
  size = 'lg',
  children,
}: AssignPopoverProps) {
  const [opened, setOpened] = useState(false);
  const labelId = useId();
  const paneTitle = title ?? `Assign ${noun}`;

  return (
    <Popover
      opened={opened}
      onChange={setOpened}
      position="bottom-start"
      width={340}
      shadow="md"
      withArrow
      /* Centred on the trigger rather than parked at the pane's corner. The pane is far wider than
         its icon trigger, so `shift` slides it to fit and the default side-anchored arrow is left
         pointing at empty background: measured 75px off the trigger at a 520px viewport, and it
         grows as the pane is pushed further. Centred, it tracks the trigger exactly whether the pane
         is shifted or not. */
      arrowPosition="center"
      trapFocus
      returnFocus
      /* Mantine locks the placement once it has measured a visible dropdown, and drops `flip` when it
         does. That is right for a pane whose size is settled on open, and wrong here: contents that
         fetch their own choices grow after opening, and a placement chosen for the short version puts
         the grown one off the bottom of the screen. */
      preventPositionChangeWhenVisible={false}
    >
      <Popover.Target>
        <IconAction
          label={triggerLabel ?? paneTitle}
          emphasis={emphasis}
          /* Neutral, not the primary colour: red on a toolbar means destructive and nothing else, and this sits beside a delete. */
          intent="neutral"
          size={size}
          disabled={disabled}
          disabledReason={disabledReason}
          onClick={() => setOpened((current) => !current)}
          icon={icon}
        />
      </Popover.Target>
      <Popover.Dropdown aria-labelledby={labelId}>
        {/* Remounted per opening, so a cancelled pick never reappears the next time, and a read inside
            lives exactly as long as the opening. Mantine's dropdown happens to do this too, but a
            Picker's read now depends on it, and that is worth one explicit line rather than an
            undocumented behaviour of a dependency. */}
        {opened ? (
          <AssignPaneContext.Provider value={{ noun, verb, disabled, close: () => setOpened(false) }}>
            <div className={styles.pane}>
              {/* Not a heading: a popover is not part of the page outline, and the level it would have to
                  claim depends on a caller this component cannot see. It names the dropdown through
                  `aria-labelledby` instead. The title is all the prose there is; the pick explains itself
                  by being pickable (Norbert, 2026-08-21). */}
              <Text id={labelId} fw={700}>
                {paneTitle}
              </Text>
              {children}
            </div>
          </AssignPaneContext.Provider>
        ) : null}
      </Popover.Dropdown>
    </Popover>
  );
}
