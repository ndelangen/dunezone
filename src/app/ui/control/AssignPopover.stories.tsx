import preview from '@sb/preview';
import { Send } from 'lucide-react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { AssignOptions, AssignSeveral } from './AssignPopover';
import { onAssign } from './AssignPopover.stories.fixture';
import { assignPopoverMeta } from './AssignPopover.stories.fixture';
import { SearchList } from './SearchList';

const meta = preview.meta({ ...assignPopoverMeta });

export const Default = meta.story({
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const trigger = page.getByRole('button', { name: 'Assign group' });

    await userEvent.click(trigger);

    await expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await waitFor(() => expect(page.getByRole('searchbox', { name: 'Search groups' })).toBeVisible());
    /* The suggestions are already in the pane, which keeps it to one floating layer, and choosing one commits it. */
    await expect(page.getByRole('option', { name: /Spice Cartel/ })).toBeVisible();
    await userEvent.click(page.getByRole('option', { name: /Spice Cartel/ }));
    await waitFor(() => expect(onAssign).toHaveBeenCalledWith('group-2'));
  },
});

export const NothingToAssign = meta.story({
  args: { children: <AssignOptions options={[]} onAssign={fn()} /> },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.click(page.getByRole('button', { name: 'Assign group' }));
    await waitFor(() => expect(page.getByText('No groups are available yet.')).toBeVisible());
  },
});

/**
 * Still fetching the choices.
 * A pane whose contents fetch their own choices reaches this state on its own, because the read starts when the pane opens.
 */
export const Loading = meta.story({
  args: { children: <AssignOptions options={[]} loading onAssign={fn()} /> },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.click(page.getByRole('button', { name: 'Assign group' }));
    await waitFor(() => expect(page.getByText('Loading groups…')).toBeVisible());
  },
});

const HOUSES = ['House Atreides', 'House Harkonnen', 'House Corrino'];
const onSuggest = fn(async () => {
  throw new Error('That video is gone.');
});

/** Several picks sent together: they stay ticked until they are sent, and a refusal keeps the pane open with the picks still in it. */
export const PickSeveral = meta.story({
  args: {
    noun: 'faction',
    verb: 'suggest',
    title: 'Which factions are related?',
    triggerLabel: 'Suggest factions',
    children: (
      <AssignSeveral<string> icon={<Send size={16} />} limit={12} onAssign={onSuggest}>
        {(picked, onChange) => (
          <SearchList
            several
            searchLabel="Search factions"
            listLabel="Factions"
            query=""
            onQuery={fn()}
            empty="No faction matches."
            rows={HOUSES.map((name) => ({ id: name, name, state: picked.includes(name) ? 'picked' : undefined }))}
            onToggle={(id) => onChange(picked.includes(id) ? picked.filter((one) => one !== id) : [...picked, id])}
          />
        )}
      </AssignSeveral>
    ),
  },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.click(page.getByRole('button', { name: 'Suggest factions' }));
    await userEvent.click(await page.findByRole('option', { name: 'House Atreides' }));
    await userEvent.click(page.getByRole('option', { name: 'House Corrino' }));
    await userEvent.click(page.getByRole('button', { name: 'Suggest 2' }));
    await waitFor(() => expect(onSuggest).toHaveBeenCalledWith(['House Atreides', 'House Corrino']));
    await waitFor(() => expect(page.getByRole('alert')).toHaveTextContent('That video is gone.'));
    await expect(page.getByRole('option', { name: 'House Atreides' })).toHaveAttribute('aria-selected', 'true');
  },
});
