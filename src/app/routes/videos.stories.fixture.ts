import { expect, userEvent, waitFor, within } from 'storybook/test';

/**
 * Opens one of the pickers beside a video's details, as a viewer would.
 * The button only answers once the page knows the viewer is signed in, which is when it says it opens something.
 */
export async function openVideoPicker(canvasElement: HTMLElement, name: string) {
  const page = within(canvasElement.ownerDocument.body);
  await page.findByRole('button', { name }, { timeout: 30_000 });
  await waitFor(() => expect(page.getByRole('button', { name })).toHaveAttribute('aria-haspopup', 'dialog'), {
    timeout: 10_000,
  });
  await userEvent.click(page.getByRole('button', { name }));
  return page;
}
