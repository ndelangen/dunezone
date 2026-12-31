import { testingPreview } from '@sb/preview';
import { expect, within } from 'storybook/test';

import { feedbackPath, playerFeedback } from './adminFeedback.stories.fixture';
import { expectRefused, withoutAdmins } from './adminPages.stories.fixture';
import { pageStoryMeta } from './storybookConfig';

const meta = testingPreview.meta({ title: 'Admin/Player feedback', ...pageStoryMeta });

export const NewestFirst = meta.story({
  args: { path: feedbackPath },
  parameters: playerFeedback,
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const deletes = await page.findAllByRole('button', { name: /Delete feedback/ }, { timeout: 30_000 });
    await expect(deletes).toHaveLength(3);
    const [idea, praise] = [page.getByText('An idea'), page.getByText('Something I like')];
    await expect(idea.compareDocumentPosition(praise) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  },
});

export const MemberRefused = meta.story({
  args: { path: feedbackPath },
  parameters: withoutAdmins,
  play: async ({ canvasElement }) =>
    expectRefused(canvasElement, 'Admin access required', { role: 'button', name: 'Delete feedback' }),
});
