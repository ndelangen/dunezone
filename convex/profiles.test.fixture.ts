import type { Doc } from './_generated/dataModel';

/** The delivery URL of the settled avatar below, which a profile save echoes back as its avatar image URL. */
export const storedProfileAvatarUrl = `https://dune.zone/user-images/${'a'.repeat(64)}.jpg`;

/* Profile saves in other domain suites echo a settled avatar instead of starting an unrelated image-storage job. */
export const storedProfileAvatar = {
  avatar: {
    url: storedProfileAvatarUrl,
    source_url: 'https://images.example/avatar.png',
    width: 320,
    height: 320,
  },
} satisfies Pick<Doc<'profiles'>, 'avatar'>;
