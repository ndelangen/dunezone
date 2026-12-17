import { userA } from './accounts';
import { expect, test } from './coverage';

/* Own storage state because the last step signs out, which would invalidate a shared session. */
test.use({ storageState: '.playwright/user-a-avatar-menu.json' });

/**
 * The signed-in account slot: the avatar opens a menu whose items lead to the user's own profile routes, and Sign out returns the slot to Login.
 * This is the one navigation state Storybook cannot reach, since its Convex mocks are signed-out by design, so the contract lives here.
 */
test('the avatar menu offers the profile routes and signs out', async ({ page }) => {
  /*
   * Any page with the chrome carries the account slot; this one is light on purpose, so nothing on the page competes
   * with the menu's opening transition for a CI runner's frames. The test once opened the homepage, whose live 3D table
   * (since removed) starved the frames so badly that the transition stalled half-faded and the menu never counted as
   * shown (run 38782779915).
   */
  await page.goto('/privacy');
  const nav = page.getByRole('navigation', { name: 'Primary navigation' });
  /* The avatar is labelled with the username, while the routes it offers are keyed by the slug. */
  const avatar = nav.getByRole('button', { name: userA.username });
  await expect(avatar).toBeVisible();

  /*
    The dropdown is portalled, so it is addressed by its own `menu` role rather than through the nav. Role and
    accessible name are the whole contract here: an item's markup is the menu's business, and asserting that one
    happens to be an anchor and another a button is what made this test break on a change it should not have noticed.
  */
  const menu = page.getByRole('menu');
  const choose = async (name: string) => {
    await avatar.click();
    await expect(menu).toBeVisible();
    await menu.getByRole('menuitem', { name }).click();
  };

  /*
    Each route item is followed rather than read off an `href`: arriving is the promise, the attribute is one way of
    keeping it. The slug needs no regex escaping, since `slugify` emits only lowercase letters, digits and hyphens.
  */
  await choose('Edit profile');
  await expect(page).toHaveURL(new RegExp(`/profiles/${userA.slug}/edit/?$`));

  await choose('Your profile');
  await expect(page).toHaveURL(new RegExp(`/profiles/${userA.slug}/?$`));
  /* Dismissing the menu after a pick is Mantine's job, but the nav leans on it, since no item closes it by hand. */
  await expect(menu).not.toBeVisible();

  await choose('Sign out');
  await expect(nav.getByRole('link', { name: 'Login' })).toBeVisible();
  /*
   * Login alone does not say the session ended. The slot renders it whenever the profile is falsy, which is
   * equally true while the session is still resolving, so the assertion above passes on a transient state.
   * A reload re-resolves from storage: a sign-out that only cleared the client would put the avatar back here.
   */
  await page.reload();
  await expect(nav.getByRole('link', { name: 'Login' })).toBeVisible();
  await expect(nav.getByRole('button', { name: userA.username })).toHaveCount(0);
});
